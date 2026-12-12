import { and, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import {
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  SEED_PROMO_CODES,
  SEED_REVIEWS,
} from '../data/catalog';
import { assertMemoryFallbackAllowed, getDb, isDatabaseConfigured } from '../db/index';
import {
  adminAlerts,
  categories,
  notificationSettings,
  orderItems,
  orders,
  orderTrackingEvents,
  products,
  productImages,
  productVariants,
  promoCodes,
  reviews,
  stockMovements,
  users,
  type UserRecord,
} from '../db/schema';
import { seedDatabase } from '../db/seed';
import {
  dispatchArkeselCodAlertSms,
  dispatchGmailCodAlertEmail,
  isArkeselSmsConfigured,
  isGmailSmtpConfigured,
  normalizeSmsRecipient,
} from './admin-alerts';
import {
  hashPassword,
  isAdminBootstrapPasscodeConfigured,
  verifyAdminBootstrapPasscode,
  verifyPassword,
  type UserRole,
} from './auth';
import type {
  AdminAlertDTO,
  AdminUserDTO,
  AlertDispatchStatus,
  CashierShiftSummaryDTO,
  CatalogCategory,
  CatalogProduct,
  CatalogVariant,
  MonthlyGrowthPointDTO,
  NotificationSettingsDTO,
  OrderDTO,
  OrderTrackingEventDTO,
  PromoCodeDTO,
  ReviewDTO,
  SalesAnalyticsDTO,
  ShiftSummaryDTO,
  StockMovementDTO,
  WeeklyGrowthPointDTO,
} from './types';
import type { PlannedImportRow } from './catalog-import';
import { logError } from './logger';
import { generateOrderNumber, slugify } from './utils';

interface MemoryUser {
  id: number;
  email: string;
  passwordHash: string;
  name: string;
  phone: string | null;
  role: UserRole;
  active: boolean;
  createdAt: string;
}

interface MemoryStore {
  users: MemoryUser[];
  categories: CatalogCategory[];
  products: CatalogProduct[];
  orders: OrderDTO[];
  promos: PromoCodeDTO[];
  reviews: ReviewDTO[];
  notificationSettings: {
    emailEnabled: boolean;
    smsEnabled: boolean;
    customEmails: string[];
    customPhones: string[];
    updatedAt: string;
  };
  adminAlerts: AdminAlertDTO[];
  nextIds: {
    user: number;
    category: number;
    product: number;
    variant: number;
    order: number;
    orderItem: number;
    trackingEvent: number;
    promo: number;
    review: number;
    alert: number;
  };
}

declare global {
  var _beautenMemoryStore: MemoryStore | undefined;
}

function createInitialMemoryStore(): MemoryStore {
  const catList: CatalogCategory[] = SEED_CATEGORIES.map((c, idx) => ({
    id: idx + 1,
    name: c.name,
    slug: c.slug,
    subtitle: c.subtitle,
    description: c.description,
    imageUrl: c.imageUrl,
  }));

  const catBySlug = new Map(catList.map((c) => [c.slug, c]));

  let variantSeq = 1;
  const prodList: CatalogProduct[] = SEED_PRODUCTS.map((p, idx) => {
    const productId = idx + 1;
    const cat = catBySlug.get(p.categorySlug);
    const variants: CatalogVariant[] = p.variants.map((v) => ({
      id: variantSeq++,
      productId,
      shadeName: v.shadeName,
      shadeHex: v.shadeHex,
      sizeLabel: v.sizeLabel,
      priceCents: v.priceCents,
      compareAtPriceCents: v.compareAtPriceCents,
      stock: v.stock,
      sku: v.sku,
      barcode: v.barcode,
      imageUrl: null,
    }));

    return {
      id: productId,
      name: p.name,
      slug: p.slug,
      brand: p.brand,
      categoryId: cat?.id ?? null,
      categoryName: cat?.name ?? 'Beauty & Cosmetics',
      categorySlug: p.categorySlug,
      collectionSlug: p.collectionSlug,
      genderTarget: p.genderTarget,
      tag: p.tag,
      badgeText: p.badgeText,
      description: p.description,
      ingredients: p.ingredients,
      rating: p.rating,
      reviewCount: p.reviewCount,
      featured: p.featured,
      trending: p.trending,
      bestSelling: p.bestSelling,
      active: true,
      draft: false,
      imageUrl: p.imageUrl,
      galleryUrls: p.galleryUrls,
      variants,
    };
  });

  const prodBySlug = new Map(prodList.map((p) => [p.slug, p]));
  const reviewList: ReviewDTO[] = SEED_REVIEWS.map((r, idx) => ({
    id: idx + 1,
    productId: prodBySlug.get(r.productSlug)?.id ?? 1,
    authorName: r.authorName,
    rating: r.rating,
    title: r.title,
    comment: r.comment,
    avatarUrl: r.avatarUrl,
    createdAt: r.createdAt,
  }));

  const promoList: PromoCodeDTO[] = SEED_PROMO_CODES.map((pr, idx) => ({
    id: idx + 1,
    code: pr.code,
    discountType: pr.discountType,
    discountValue: pr.discountValue,
    minSubtotalCents: pr.minSubtotalCents,
    active: pr.active,
  }));

  return {
    users: [],
    categories: catList,
    products: prodList,
    orders: [],
    promos: promoList,
    reviews: reviewList,
    notificationSettings: {
      emailEnabled: true,
      smsEnabled: true,
      customEmails: [],
      customPhones: [],
      updatedAt: new Date().toISOString(),
    },
    adminAlerts: [],
    nextIds: {
      user: 1,
      category: catList.length + 1,
      product: prodList.length + 1,
      variant: variantSeq,
      order: 1,
      orderItem: 1,
      trackingEvent: 1,
      promo: promoList.length + 1,
      review: reviewList.length + 1,
      alert: 1,
    },
  };
}

function getDefaultTrackingTitle(
  status: OrderDTO['status'],
  channel: OrderDTO['channel']
): string {
  switch (status) {
    case 'pending':
      return 'Order Placed';
    case 'paid':
      return 'Order Confirmed & Paid';
    case 'processing':
      return 'Preparing Your Order';
    case 'shipped':
      return 'Out for Delivery';
    case 'completed':
      return channel === 'pos' ? 'Completed at Boutique' : 'Delivered';
    case 'cancelled':
      return 'Order Cancelled';
  }
}

function buildFallbackTrackingEvent(order: {
  id: number;
  channel: OrderDTO['channel'];
  status: OrderDTO['status'];
  courierName?: string | null;
  courierPhone?: string | null;
  estimatedDelivery?: string | null;
  trackingNote?: string | null;
  trackingUpdatedAt?: string | null;
  createdAt: string;
}): OrderTrackingEventDTO {
  return {
    id: order.id * 1000 + 1,
    orderId: order.id,
    status: order.status,
    title: getDefaultTrackingTitle(order.status, order.channel),
    note: order.trackingNote ?? null,
    courierName: order.courierName ?? null,
    courierPhone: order.courierPhone ?? null,
    estimatedDelivery: order.estimatedDelivery ?? null,
    createdAt: order.trackingUpdatedAt ?? order.createdAt,
  };
}

function getMemoryStore(): MemoryStore {
  assertMemoryFallbackAllowed();
  if (!global._beautenMemoryStore) {
    global._beautenMemoryStore = createInitialMemoryStore();
  }
  return global._beautenMemoryStore;
}

declare global {
  var _beautenDbSeedPromise: Promise<void> | undefined;
}

/**
 * In production the schema is managed with `npm run db:migrate`, so requests don't
 * run DDL on every cold start. Set DB_AUTO_SETUP=true to bring back automatic
 * schema creation and seeding (handy for a brand-new database).
 */
function shouldAutoSetupDatabase(): boolean {
  const flag = process.env.DB_AUTO_SETUP?.trim().toLowerCase();
  if (flag === 'true') return true;
  if (flag === 'false') return false;
  return process.env.NODE_ENV !== 'production';
}

async function ensureSeededDb() {
  const db = getDb();
  if (!db) return null;
  if (!shouldAutoSetupDatabase()) return db;
  if (!global._beautenDbSeedPromise) {
    global._beautenDbSeedPromise = seedDatabase()
      .then(() => undefined)
      .catch((err) => {
        global._beautenDbSeedPromise = undefined;
        void logError('db.auto-setup', err);
      });
  }
  await global._beautenDbSeedPromise;
  return db;
}

type DbClient = NonNullable<ReturnType<typeof getDb>>;

/** Writes one line to the stock history. Pass the transaction so it commits with the stock change. */
async function recordStockMovement(
  client: Pick<DbClient, 'insert'>,
  m: {
    variantId: number | null;
    sku: string;
    productName: string;
    shadeName: string;
    delta: number;
    stockAfter: number;
    reason: StockMovementDTO['reason'];
    note?: string | null;
    userId?: number | null;
    userName?: string | null;
  }
): Promise<void> {
  if (m.delta === 0 && m.reason !== 'created') return;
  await client.insert(stockMovements).values({
    variantId: m.variantId,
    sku: m.sku,
    productName: m.productName,
    shadeName: m.shadeName,
    delta: m.delta,
    stockAfter: m.stockAfter,
    reason: m.reason,
    note: m.note ?? null,
    userId: m.userId && m.userId > 0 ? m.userId : null,
    userName: m.userName ?? null,
  });
}

export async function getCatalogData(options?: {
  includeInactive?: boolean;
}): Promise<{
  categories: CatalogCategory[];
  products: CatalogProduct[];
  dbConnected: boolean;
}> {
  const includeInactive = Boolean(options?.includeInactive);

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const catRows = await db.select().from(categories);
        const allProdRows = await db.select().from(products).orderBy(products.id);
        const prodRows = includeInactive ? allProdRows : allProdRows.filter((p) => p.active && !p.draft);
        const variantRows = await db.select().from(productVariants).orderBy(productVariants.id);

        const catMap = new Map(catRows.map((c) => [c.id, c]));
        const variantsByProduct = new Map<number, CatalogVariant[]>();
        for (const v of variantRows) {
          const arr = variantsByProduct.get(v.productId) ?? [];
          arr.push(v);
          variantsByProduct.set(v.productId, arr);
        }

        return {
          categories: catRows,
          products: prodRows.map((p) => {
            const cat = p.categoryId ? catMap.get(p.categoryId) : undefined;
            return {
              id: p.id,
              name: p.name,
              slug: p.slug,
              brand: p.brand,
              categoryId: p.categoryId,
              categoryName: cat?.name ?? 'Beauty & Cosmetics',
              categorySlug: cat?.slug ?? 'all',
              collectionSlug: 'glow-beyond-beauty',
              genderTarget: p.genderTarget,
              tag: p.tag,
              badgeText: p.badgeText,
              description: p.description,
              ingredients: p.ingredients,
              rating: p.rating,
              reviewCount: p.reviewCount,
              featured: p.featured,
              trending: p.trending,
              bestSelling: p.bestSelling,
              active: p.active,
              draft: p.draft,
              imageUrl: p.imageUrl,
              galleryUrls: Array.isArray(p.galleryUrls) ? p.galleryUrls : [p.imageUrl],
              variants: variantsByProduct.get(p.id) ?? [],
            };
          }),
          dbConnected: true,
        };
      }
    } catch (error) {
      console.error('Failed reading catalog from Supabase PostgreSQL:', error);
    }
  }

  const mem = getMemoryStore();
  return {
    categories: mem.categories,
    products: includeInactive ? mem.products : mem.products.filter((p) => p.active && !p.draft),
    dbConnected: false,
  };
}

export async function getProductBySlug(slug: string): Promise<{
  product: CatalogProduct | null;
  reviews: ReviewDTO[];
}> {
  const { products: allProducts } = await getCatalogData();
  const product = allProducts.find((p) => p.slug === slug) ?? null;
  if (!product) {
    return { product: null, reviews: [] };
  }

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const revRows = await db
          .select()
          .from(reviews)
          .where(eq(reviews.productId, product.id))
          .orderBy(desc(reviews.createdAt));
        return {
          product,
          reviews: revRows.map((r) => ({
            id: r.id,
            productId: r.productId,
            authorName: r.authorName,
            rating: r.rating,
            title: r.title,
            comment: r.comment,
            avatarUrl: r.avatarUrl,
            createdAt: r.createdAt.toISOString().slice(0, 10),
          })),
        };
      }
    } catch (err) {
      console.error('Failed reading reviews:', err);
    }
  }

  const mem = getMemoryStore();
  return {
    product,
    reviews: mem.reviews.filter((r) => r.productId === product.id),
  };
}

export async function addProductReview(input: {
  productId: number;
  authorName: string;
  authorEmail?: string;
  rating: number;
  title: string;
  comment: string;
}): Promise<ReviewDTO> {
  if (isDatabaseConfigured()) {
    const db = await ensureSeededDb();
    if (db) {
      const [inserted] = await db
        .insert(reviews)
        .values({
          productId: input.productId,
          authorName: input.authorName,
          authorEmail: input.authorEmail ?? null,
          rating: input.rating,
          title: input.title,
          comment: input.comment,
        })
        .returning();

      await db
        .update(products)
        .set({ reviewCount: sql`${products.reviewCount} + 1` })
        .where(eq(products.id, input.productId));

      return {
        id: inserted.id,
        productId: inserted.productId,
        authorName: inserted.authorName,
        rating: inserted.rating,
        title: inserted.title,
        comment: inserted.comment,
        avatarUrl: inserted.avatarUrl,
        createdAt: inserted.createdAt.toISOString().slice(0, 10),
      };
    }
  }

  const mem = getMemoryStore();
  const rev: ReviewDTO = {
    id: mem.nextIds.review++,
    productId: input.productId,
    authorName: input.authorName,
    rating: input.rating,
    title: input.title,
    comment: input.comment,
    avatarUrl: '/assets/imgs/inner/product-details/image-1.png',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  mem.reviews.unshift(rev);
  const prod = mem.products.find((p) => p.id === input.productId);
  if (prod) prod.reviewCount += 1;
  return rev;
}

export async function validatePromoCode(
  code: string,
  subtotalCents: number
): Promise<{ valid: boolean; discountCents: number; promo?: PromoCodeDTO; error?: string }> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { valid: false, discountCents: 0, error: 'Enter a promo code.' };

  let found: PromoCodeDTO | undefined;
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [row] = await db
          .select()
          .from(promoCodes)
          .where(eq(promoCodes.code, normalized))
          .limit(1);
        if (row) found = row;
      }
    } catch (err) {
      console.error('Promo lookup error:', err);
    }
  } else {
    found = getMemoryStore().promos.find((p) => p.code === normalized);
  }

  if (!found || !found.active) {
    return { valid: false, discountCents: 0, error: 'Invalid or expired promo code.' };
  }
  if (subtotalCents < found.minSubtotalCents) {
    return {
      valid: false,
      discountCents: 0,
      error: `Minimum subtotal of GH₵${(found.minSubtotalCents / 100).toFixed(2)} required.`,
    };
  }

  const discountCents =
    found.discountType === 'percentage'
      ? Math.round((subtotalCents * found.discountValue) / 100)
      : Math.min(subtotalCents, found.discountValue);

  return { valid: true, discountCents, promo: found };
}

export interface CheckoutLineInput {
  variantId: number;
  quantity: number;
  discountCents?: number;
}

export async function createOnlineOrder(input: {
  userId?: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  notes?: string;
  promoCode?: string;
  paymentMethod: 'card' | 'momo' | 'cash';
  confirmPaymentNow?: boolean;
  reserveStockNow?: boolean;
  items: CheckoutLineInput[];
}): Promise<{ success: boolean; order?: OrderDTO; error?: string }> {
  if (input.items.length === 0) {
    return { success: false, error: 'Your cart is empty.' };
  }

  const orderNumber = generateOrderNumber('online');
  const shouldReserveStock = Boolean(input.confirmPaymentNow || input.reserveStockNow);

  if (isDatabaseConfigured()) {
    const db = await ensureSeededDb();
    if (db) {
      try {
        const createdOrder = await db.transaction(async (tx) => {
          let subtotalCents = 0;
          const resolvedLines: Array<{
            variantId: number;
            productName: string;
            shadeName: string;
            sku: string;
            quantity: number;
            unitPriceCents: number;
            discountCents: number;
            lineTotalCents: number;
          }> = [];

          for (const line of input.items) {
            const [variantRow] = await tx
              .select({
                variant: productVariants,
                productName: products.name,
                productActive: products.active,
                productDraft: products.draft,
              })
              .from(productVariants)
              .innerJoin(products, eq(productVariants.productId, products.id))
              .where(eq(productVariants.id, line.variantId))
              .limit(1);

            if (!variantRow || !variantRow.productActive || variantRow.productDraft) {
              throw new Error('Selected product is no longer available.');
            }
            if (variantRow.variant.stock < line.quantity) {
              throw new Error(
                `Insufficient stock for ${variantRow.productName} (${variantRow.variant.shadeName}). Only ${variantRow.variant.stock} left.`
              );
            }

            if (shouldReserveStock) {
              const updated = await tx
                .update(productVariants)
                .set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
                .where(
                  and(
                    eq(productVariants.id, line.variantId),
                    gte(productVariants.stock, line.quantity)
                  )
                )
                .returning({ id: productVariants.id, stockAfter: productVariants.stock });

              if (updated.length === 0) {
                throw new Error(
                  `Insufficient stock for ${variantRow.productName} (${variantRow.variant.shadeName}).`
                );
              }
              await recordStockMovement(tx, {
                variantId: variantRow.variant.id,
                sku: variantRow.variant.sku,
                productName: variantRow.productName,
                shadeName: variantRow.variant.shadeName,
                delta: -line.quantity,
                stockAfter: updated[0].stockAfter,
                reason: 'sale',
                note: `Online order ${orderNumber}`,
              });
            }

            const lineTotal = variantRow.variant.priceCents * line.quantity;
            subtotalCents += lineTotal;
            resolvedLines.push({
              variantId: variantRow.variant.id,
              productName: variantRow.productName,
              shadeName: variantRow.variant.shadeName,
              sku: variantRow.variant.sku,
              quantity: line.quantity,
              unitPriceCents: variantRow.variant.priceCents,
              discountCents: 0,
              lineTotalCents: lineTotal,
            });
          }

          let discountCents = 0;
          let appliedPromo: string | null = null;
          if (input.promoCode) {
            const promoCheck = await validatePromoCode(input.promoCode, subtotalCents);
            if (promoCheck.valid) {
              discountCents = promoCheck.discountCents;
              appliedPromo = promoCheck.promo?.code ?? null;
            }
          }

          const shippingCents = subtotalCents >= 5000 ? 0 : 600;
          const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);
          const isPaid = Boolean(input.confirmPaymentNow);
          const reference = `PAY-${orderNumber}`;

          const [orderRow] = await tx
            .insert(orders)
            .values({
              orderNumber,
              userId: input.userId ?? null,
              cashierId: null,
              channel: 'online',
              status: isPaid ? 'paid' : 'pending',
              paymentMethod: input.paymentMethod,
              paymentStatus: isPaid ? 'paid' : 'pending',
              customerName: input.customerName,
              customerEmail: input.customerEmail,
              customerPhone: input.customerPhone,
              shippingAddress: input.shippingAddress,
              notes: input.notes ?? null,
              promoCode: appliedPromo,
              subtotalCents,
              discountCents,
              shippingCents,
              totalCents,
              amountTenderedCents: isPaid ? totalCents : 0,
              changeDueCents: 0,
              paymentReference: reference,
            })
            .returning();

          const insertedItems = await tx
            .insert(orderItems)
            .values(resolvedLines.map((l) => ({ ...l, orderId: orderRow.id })))
            .returning();

          const initialStatus: OrderDTO['status'] = isPaid ? 'paid' : 'pending';
          const initialNote = isPaid
            ? 'Payment confirmed. Your order is queued for packing.'
            : 'Cash on Delivery order placed and pending confirmation.';

          const [initialEvent] = await tx
            .insert(orderTrackingEvents)
            .values({
              orderId: orderRow.id,
              status: initialStatus,
              title: getDefaultTrackingTitle(initialStatus, 'online'),
              note: initialNote,
            })
            .returning();

          return {
            ...orderRow,
            cashierName: null,
            courierName: orderRow.courierName ?? null,
            courierPhone: orderRow.courierPhone ?? null,
            estimatedDelivery: orderRow.estimatedDelivery ?? null,
            trackingNote: initialNote,
            trackingUpdatedAt: orderRow.createdAt.toISOString(),
            trackingEvents: [
              {
                ...initialEvent,
                createdAt: initialEvent.createdAt.toISOString(),
              },
            ],
            createdAt: orderRow.createdAt.toISOString(),
            items: insertedItems,
          };
        });

        return { success: true, order: createdOrder };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Checkout failed.';
        return { success: false, error: message };
      }
    }
  }

  // In-memory transactional fallback
  const mem = getMemoryStore();
  let subtotalCents = 0;
  const variantUpdates: Array<{ variant: CatalogVariant; qty: number }> = [];
  const itemsDto: OrderDTO['items'] = [];

  for (const line of input.items) {
    let foundProduct: CatalogProduct | undefined;
    let foundVariant: CatalogVariant | undefined;
    for (const p of mem.products) {
      const v = p.variants.find((item) => item.id === line.variantId);
      if (v) {
        foundProduct = p;
        foundVariant = v;
        break;
      }
    }
    if (!foundProduct || !foundVariant || !foundProduct.active || foundProduct.draft) {
      return { success: false, error: 'Selected product is no longer available.' };
    }
    if (foundVariant.stock < line.quantity) {
      return {
        success: false,
        error: `Insufficient stock for ${foundProduct.name} (${foundVariant.shadeName}). Only ${foundVariant.stock} left.`,
      };
    }
    variantUpdates.push({ variant: foundVariant, qty: line.quantity });
    const lineTotal = foundVariant.priceCents * line.quantity;
    subtotalCents += lineTotal;
    itemsDto.push({
      id: mem.nextIds.orderItem++,
      variantId: foundVariant.id,
      productName: foundProduct.name,
      shadeName: foundVariant.shadeName,
      sku: foundVariant.sku,
      quantity: line.quantity,
      unitPriceCents: foundVariant.priceCents,
      discountCents: 0,
      lineTotalCents: lineTotal,
    });
  }

  let discountCents = 0;
  let appliedPromo: string | null = null;
  if (input.promoCode) {
    const promoCheck = await validatePromoCode(input.promoCode, subtotalCents);
    if (promoCheck.valid) {
      discountCents = promoCheck.discountCents;
      appliedPromo = promoCheck.promo?.code ?? null;
    }
  }

  if (shouldReserveStock) {
    for (const u of variantUpdates) {
      u.variant.stock -= u.qty;
    }
  }

  const shippingCents = subtotalCents >= 5000 ? 0 : 600;
  const totalCents = Math.max(0, subtotalCents - discountCents + shippingCents);
  const nowIso = new Date().toISOString();
  const isPaid = Boolean(input.confirmPaymentNow);
  const initialStatus: OrderDTO['status'] = isPaid ? 'paid' : 'pending';
  const initialNote = isPaid
    ? 'Payment confirmed. Your order is queued for packing.'
    : 'Cash on Delivery order placed and pending confirmation.';
  const orderId = mem.nextIds.order++;

  const order: OrderDTO = {
    id: orderId,
    orderNumber,
    userId: input.userId ?? null,
    cashierId: null,
    cashierName: null,
    channel: 'online',
    status: initialStatus,
    paymentMethod: input.paymentMethod,
    paymentStatus: isPaid ? 'paid' : 'pending',
    customerName: input.customerName,
    customerEmail: input.customerEmail,
    customerPhone: input.customerPhone,
    shippingAddress: input.shippingAddress,
    notes: input.notes ?? null,
    promoCode: appliedPromo,
    subtotalCents,
    discountCents,
    shippingCents,
    totalCents,
    amountTenderedCents: isPaid ? totalCents : 0,
    changeDueCents: 0,
    paymentReference: `PAY-${orderNumber}`,
    courierName: null,
    courierPhone: null,
    estimatedDelivery: null,
    trackingNote: initialNote,
    trackingUpdatedAt: nowIso,
    trackingEvents: [
      {
        id: mem.nextIds.trackingEvent++,
        orderId,
        status: initialStatus,
        title: getDefaultTrackingTitle(initialStatus, 'online'),
        note: initialNote,
        courierName: null,
        courierPhone: null,
        estimatedDelivery: null,
        createdAt: nowIso,
      },
    ],
    createdAt: nowIso,
    items: itemsDto,
  };
  mem.orders.unshift(order);
  return { success: true, order };
}

export async function confirmOnlineOrderPayment(
  paymentReference: string
): Promise<{ success: boolean; order?: OrderDTO; error?: string }> {
  if (isDatabaseConfigured()) {
    const db = await ensureSeededDb();
    if (db) {
      try {
        const result = await db.transaction(async (tx) => {
          const [orderRow] = await tx
            .select()
            .from(orders)
            .where(eq(orders.paymentReference, paymentReference))
            .limit(1);

          if (!orderRow) throw new Error('Order not found for reference.');
          if (orderRow.paymentMethod === 'cash') {
            throw new Error('Cash on Delivery orders cannot be confirmed via online payment webhook.');
          }
          if (orderRow.paymentStatus === 'paid') {
            const existingItems = await tx
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, orderRow.id));
            return {
              ...orderRow,
              cashierName: null,
              trackingUpdatedAt: orderRow.trackingUpdatedAt
                ? orderRow.trackingUpdatedAt.toISOString()
                : orderRow.createdAt.toISOString(),
              createdAt: orderRow.createdAt.toISOString(),
              items: existingItems,
            };
          }

          const lines = await tx
            .select()
            .from(orderItems)
            .where(eq(orderItems.orderId, orderRow.id));

          for (const item of lines) {
            if (!item.variantId) continue;
            const updated = await tx
              .update(productVariants)
              .set({ stock: sql`${productVariants.stock} - ${item.quantity}` })
              .where(
                and(
                  eq(productVariants.id, item.variantId),
                  gte(productVariants.stock, item.quantity)
                )
              )
              .returning({ id: productVariants.id, stockAfter: productVariants.stock });

            if (updated.length === 0) {
              throw new Error(`Insufficient stock for ${item.productName} (${item.shadeName}).`);
            }
            await recordStockMovement(tx, {
              variantId: item.variantId,
              sku: item.sku,
              productName: item.productName,
              shadeName: item.shadeName,
              delta: -item.quantity,
              stockAfter: updated[0].stockAfter,
              reason: 'sale',
              note: `Online order ${orderRow.orderNumber}`,
            });
          }

          const now = new Date();
          const [updatedOrder] = await tx
            .update(orders)
            .set({
              paymentStatus: 'paid',
              status: 'paid',
              amountTenderedCents: orderRow.totalCents,
              trackingUpdatedAt: now,
            })
            .where(eq(orders.id, orderRow.id))
            .returning();

          await tx.insert(orderTrackingEvents).values({
            orderId: orderRow.id,
            status: 'paid',
            title: getDefaultTrackingTitle('paid', orderRow.channel),
            note: 'Payment confirmed. Your order is queued for packing.',
            courierName: orderRow.courierName ?? null,
            courierPhone: orderRow.courierPhone ?? null,
            estimatedDelivery: orderRow.estimatedDelivery ?? null,
          });

          return {
            ...updatedOrder,
            cashierName: null,
            trackingUpdatedAt: updatedOrder.trackingUpdatedAt
              ? updatedOrder.trackingUpdatedAt.toISOString()
              : updatedOrder.createdAt.toISOString(),
            createdAt: updatedOrder.createdAt.toISOString(),
            items: lines,
          };
        });
        return { success: true, order: result };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Payment confirmation failed.',
        };
      }
    }
  }

  const mem = getMemoryStore();
  const order = mem.orders.find((o) => o.paymentReference === paymentReference);
  if (!order) return { success: false, error: 'Order reference not found.' };
  if (order.paymentMethod === 'cash') {
    return {
      success: false,
      error: 'Cash on Delivery orders cannot be confirmed via online payment webhook.',
    };
  }
  if (order.paymentStatus === 'paid') return { success: true, order };

  for (const item of order.items) {
    for (const p of mem.products) {
      const v = p.variants.find((variant) => variant.id === item.variantId);
      if (v) {
        if (v.stock < item.quantity) {
          return { success: false, error: `Insufficient stock for ${item.productName}.` };
        }
        v.stock -= item.quantity;
      }
    }
  }
  order.paymentStatus = 'paid';
  order.status = 'paid';
  order.amountTenderedCents = order.totalCents;
  return { success: true, order };
}

export async function createPosSale(input: {
  cashierId: number;
  cashierName: string;
  customerName: string;
  customerPhone?: string;
  paymentMethod: 'cash' | 'momo' | 'card' | 'split';
  amountTenderedCents: number;
  cartDiscountType: 'fixed' | 'percentage';
  cartDiscountValue: number;
  notes?: string;
  items: CheckoutLineInput[];
}): Promise<{ success: boolean; order?: OrderDTO; error?: string }> {
  if (input.items.length === 0) {
    return { success: false, error: 'POS cart is empty.' };
  }

  const orderNumber = generateOrderNumber('pos');

  if (isDatabaseConfigured()) {
    const db = await ensureSeededDb();
    if (db) {
      try {
        const createdOrder = await db.transaction(async (tx) => {
          let subtotalCents = 0;
          let itemDiscountSum = 0;
          const resolvedLines: Array<{
            variantId: number;
            productName: string;
            shadeName: string;
            sku: string;
            quantity: number;
            unitPriceCents: number;
            discountCents: number;
            lineTotalCents: number;
          }> = [];

          for (const line of input.items) {
            const [variantRow] = await tx
              .select({
                variant: productVariants,
                productName: products.name,
                productActive: products.active,
                productDraft: products.draft,
              })
              .from(productVariants)
              .innerJoin(products, eq(productVariants.productId, products.id))
              .where(eq(productVariants.id, line.variantId))
              .limit(1);

            if (!variantRow || !variantRow.productActive || variantRow.productDraft) {
              throw new Error('Selected product is disabled or unavailable.');
            }

            const updated = await tx
              .update(productVariants)
              .set({ stock: sql`${productVariants.stock} - ${line.quantity}` })
              .where(
                and(
                  eq(productVariants.id, line.variantId),
                  gte(productVariants.stock, line.quantity)
                )
              )
              .returning({ id: productVariants.id, stockAfter: productVariants.stock });

            if (updated.length === 0) {
              throw new Error(
                `Insufficient stock for ${variantRow.productName} (${variantRow.variant.shadeName}). Available: ${variantRow.variant.stock}.`
              );
            }
            await recordStockMovement(tx, {
              variantId: variantRow.variant.id,
              sku: variantRow.variant.sku,
              productName: variantRow.productName,
              shadeName: variantRow.variant.shadeName,
              delta: -line.quantity,
              stockAfter: updated[0].stockAfter,
              reason: 'sale',
              note: `POS sale ${orderNumber}`,
              userId: input.cashierId,
              userName: input.cashierName,
            });

            const gross = variantRow.variant.priceCents * line.quantity;
            const lineDiscount = Math.min(gross, Math.max(0, line.discountCents ?? 0));
            const lineTotal = gross - lineDiscount;
            subtotalCents += gross;
            itemDiscountSum += lineDiscount;

            resolvedLines.push({
              variantId: variantRow.variant.id,
              productName: variantRow.productName,
              shadeName: variantRow.variant.shadeName,
              sku: variantRow.variant.sku,
              quantity: line.quantity,
              unitPriceCents: variantRow.variant.priceCents,
              discountCents: lineDiscount,
              lineTotalCents: lineTotal,
            });
          }

          const afterItemDiscounts = Math.max(0, subtotalCents - itemDiscountSum);
          const cartDiscountCents =
            input.cartDiscountType === 'percentage'
              ? Math.round((afterItemDiscounts * Math.min(100, Math.max(0, input.cartDiscountValue))) / 100)
              : Math.min(afterItemDiscounts, Math.max(0, input.cartDiscountValue));

          const totalDiscountCents = itemDiscountSum + cartDiscountCents;
          const totalCents = Math.max(0, subtotalCents - totalDiscountCents);

          if (input.amountTenderedCents < totalCents) {
            throw new Error('Amount tendered is less than the total due.');
          }
          const changeDueCents = input.amountTenderedCents - totalCents;

          const [orderRow] = await tx
            .insert(orders)
            .values({
              orderNumber,
              userId: null,
              cashierId: input.cashierId > 0 ? input.cashierId : null,
              channel: 'pos',
              status: 'completed',
              paymentMethod: input.paymentMethod,
              paymentStatus: 'paid',
              customerName: input.customerName.trim() || 'Walk-in Customer',
              customerPhone: input.customerPhone?.trim() || null,
              notes: input.notes?.trim() || null,
              subtotalCents,
              discountCents: totalDiscountCents,
              shippingCents: 0,
              totalCents,
              amountTenderedCents: input.amountTenderedCents,
              changeDueCents,
              paymentReference: `POS-${orderNumber}`,
            })
            .returning();

          const insertedItems = await tx
            .insert(orderItems)
            .values(resolvedLines.map((l) => ({ ...l, orderId: orderRow.id })))
            .returning();

          const [posEvent] = await tx
            .insert(orderTrackingEvents)
            .values({
              orderId: orderRow.id,
              status: 'completed',
              title: getDefaultTrackingTitle('completed', 'pos'),
              note: 'Purchased in-store via BeauTen POS.',
            })
            .returning();

          return {
            ...orderRow,
            cashierName: input.cashierName,
            courierName: null,
            courierPhone: null,
            estimatedDelivery: null,
            trackingNote: 'Purchased in-store via BeauTen POS.',
            trackingUpdatedAt: orderRow.createdAt.toISOString(),
            trackingEvents: [
              {
                ...posEvent,
                createdAt: posEvent.createdAt.toISOString(),
              },
            ],
            createdAt: orderRow.createdAt.toISOString(),
            items: insertedItems,
          };
        });

        return { success: true, order: createdOrder };
      } catch (err) {
        return {
          success: false,
          error: err instanceof Error ? err.message : 'POS sale failed.',
        };
      }
    }
  }

  // In-memory atomic POS sale
  const mem = getMemoryStore();
  let subtotalCents = 0;
  let itemDiscountSum = 0;
  const variantUpdates: Array<{ variant: CatalogVariant; qty: number }> = [];
  const itemsDto: OrderDTO['items'] = [];

  for (const line of input.items) {
    let foundProduct: CatalogProduct | undefined;
    let foundVariant: CatalogVariant | undefined;
    for (const p of mem.products) {
      const v = p.variants.find((item) => item.id === line.variantId);
      if (v) {
        foundProduct = p;
        foundVariant = v;
        break;
      }
    }
    if (!foundProduct || !foundVariant || !foundProduct.active || foundProduct.draft) {
      return { success: false, error: 'Selected product is disabled or unavailable.' };
    }
    if (foundVariant.stock < line.quantity) {
      return {
        success: false,
        error: `Insufficient stock for ${foundProduct.name} (${foundVariant.shadeName}). Available: ${foundVariant.stock}.`,
      };
    }

    const gross = foundVariant.priceCents * line.quantity;
    const lineDiscount = Math.min(gross, Math.max(0, line.discountCents ?? 0));
    const lineTotal = gross - lineDiscount;
    subtotalCents += gross;
    itemDiscountSum += lineDiscount;

    variantUpdates.push({ variant: foundVariant, qty: line.quantity });
    itemsDto.push({
      id: mem.nextIds.orderItem++,
      variantId: foundVariant.id,
      productName: foundProduct.name,
      shadeName: foundVariant.shadeName,
      sku: foundVariant.sku,
      quantity: line.quantity,
      unitPriceCents: foundVariant.priceCents,
      discountCents: lineDiscount,
      lineTotalCents: lineTotal,
    });
  }

  const afterItemDiscounts = Math.max(0, subtotalCents - itemDiscountSum);
  const cartDiscountCents =
    input.cartDiscountType === 'percentage'
      ? Math.round((afterItemDiscounts * Math.min(100, Math.max(0, input.cartDiscountValue))) / 100)
      : Math.min(afterItemDiscounts, Math.max(0, input.cartDiscountValue));

  const totalDiscountCents = itemDiscountSum + cartDiscountCents;
  const totalCents = Math.max(0, subtotalCents - totalDiscountCents);

  if (input.amountTenderedCents < totalCents) {
    return { success: false, error: 'Amount tendered is less than the total due.' };
  }

  for (const u of variantUpdates) {
    u.variant.stock -= u.qty;
  }

  const nowIso = new Date().toISOString();
  const orderId = mem.nextIds.order++;
  const order: OrderDTO = {
    id: orderId,
    orderNumber,
    userId: null,
    cashierId: input.cashierId,
    cashierName: input.cashierName,
    channel: 'pos',
    status: 'completed',
    paymentMethod: input.paymentMethod,
    paymentStatus: 'paid',
    customerName: input.customerName.trim() || 'Walk-in Customer',
    customerEmail: null,
    customerPhone: input.customerPhone?.trim() || null,
    shippingAddress: null,
    notes: input.notes?.trim() || null,
    promoCode: null,
    subtotalCents,
    discountCents: totalDiscountCents,
    shippingCents: 0,
    totalCents,
    amountTenderedCents: input.amountTenderedCents,
    changeDueCents: input.amountTenderedCents - totalCents,
    paymentReference: `POS-${orderNumber}`,
    courierName: null,
    courierPhone: null,
    estimatedDelivery: null,
    trackingNote: 'Purchased in-store via BeauTen POS.',
    trackingUpdatedAt: nowIso,
    trackingEvents: [
      {
        id: mem.nextIds.trackingEvent++,
        orderId,
        status: 'completed',
        title: getDefaultTrackingTitle('completed', 'pos'),
        note: 'Purchased in-store via BeauTen POS.',
        courierName: null,
        courierPhone: null,
        estimatedDelivery: null,
        createdAt: nowIso,
      },
    ],
    createdAt: nowIso,
    items: itemsDto,
  };
  mem.orders.unshift(order);
  return { success: true, order };
}

export async function getOrdersList(filters?: {
  userId?: number;
  channel?: 'online' | 'pos';
  limit?: number;
}): Promise<OrderDTO[]> {
  const rowLimit = filters?.limit ?? 500;
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const orderRows = await db
          .select()
          .from(orders)
          .orderBy(desc(orders.createdAt))
          .limit(rowLimit);

        const filtered = orderRows.filter((o) => {
          if (filters?.userId && o.userId !== filters.userId) return false;
          if (filters?.channel && o.channel !== filters.channel) return false;
          return true;
        });

        if (filtered.length === 0) return [];

        const orderIds = filtered.map((o) => o.id);
        const cashierIds = Array.from(
          new Set(filtered.map((o) => o.cashierId).filter((id): id is number => id !== null))
        );

        const [allItems, cashierRows, allEvents] = await Promise.all([
          db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
          cashierIds.length > 0
            ? db
                .select({ id: users.id, name: users.name })
                .from(users)
                .where(inArray(users.id, cashierIds))
            : Promise.resolve([]),
          db
            .select()
            .from(orderTrackingEvents)
            .where(inArray(orderTrackingEvents.orderId, orderIds))
            .orderBy(desc(orderTrackingEvents.createdAt), desc(orderTrackingEvents.id)),
        ]);

        const itemsByOrder = new Map<number, OrderDTO['items']>();
        for (const item of allItems) {
          const list = itemsByOrder.get(item.orderId) ?? [];
          list.push(item);
          itemsByOrder.set(item.orderId, list);
        }

        const eventsByOrder = new Map<number, OrderTrackingEventDTO[]>();
        for (const ev of allEvents) {
          const list = eventsByOrder.get(ev.orderId) ?? [];
          list.push({
            ...ev,
            createdAt: ev.createdAt.toISOString(),
          });
          eventsByOrder.set(ev.orderId, list);
        }

        const cashierNameById = new Map(cashierRows.map((c) => [c.id, c.name]));

        return filtered.map((o) => {
          const createdAtIso = o.createdAt.toISOString();
          const trackingUpdatedIso = o.trackingUpdatedAt
            ? o.trackingUpdatedAt.toISOString()
            : createdAtIso;
          const events = eventsByOrder.get(o.id);
          return {
            ...o,
            cashierName: o.cashierId ? (cashierNameById.get(o.cashierId) ?? null) : null,
            courierName: o.courierName ?? null,
            courierPhone: o.courierPhone ?? null,
            estimatedDelivery: o.estimatedDelivery ?? null,
            trackingNote: o.trackingNote ?? null,
            trackingUpdatedAt: trackingUpdatedIso,
            trackingEvents:
              events && events.length > 0
                ? events
                : [
                    buildFallbackTrackingEvent({
                      id: o.id,
                      channel: o.channel,
                      status: o.status,
                      courierName: o.courierName,
                      courierPhone: o.courierPhone,
                      estimatedDelivery: o.estimatedDelivery,
                      trackingNote: o.trackingNote,
                      trackingUpdatedAt: trackingUpdatedIso,
                      createdAt: createdAtIso,
                    }),
                  ],
            createdAt: createdAtIso,
            items: itemsByOrder.get(o.id) ?? [],
          };
        });
      }
    } catch (err) {
      console.error('Failed loading orders:', err);
    }
  }

  return getMemoryStore()
    .orders.filter((o) => {
      if (filters?.userId && o.userId !== filters.userId) return false;
      if (filters?.channel && o.channel !== filters.channel) return false;
      return true;
    })
    .map((o) => ({
      ...o,
      trackingEvents:
        o.trackingEvents && o.trackingEvents.length > 0
          ? o.trackingEvents
          : [buildFallbackTrackingEvent(o)],
    }));
}

export async function getOrderById(orderId: number): Promise<OrderDTO | null> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [o] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
        if (!o) return null;
        const [items, events, cashierRows] = await Promise.all([
          db.select().from(orderItems).where(eq(orderItems.orderId, o.id)),
          db
            .select()
            .from(orderTrackingEvents)
            .where(eq(orderTrackingEvents.orderId, o.id))
            .orderBy(desc(orderTrackingEvents.createdAt), desc(orderTrackingEvents.id)),
          o.cashierId
            ? db
                .select({ id: users.id, name: users.name })
                .from(users)
                .where(eq(users.id, o.cashierId))
                .limit(1)
            : Promise.resolve([]),
        ]);
        const createdAtIso = o.createdAt.toISOString();
        const trackingUpdatedIso = o.trackingUpdatedAt
          ? o.trackingUpdatedAt.toISOString()
          : createdAtIso;
        return {
          ...o,
          cashierName: cashierRows[0]?.name ?? null,
          courierName: o.courierName ?? null,
          courierPhone: o.courierPhone ?? null,
          estimatedDelivery: o.estimatedDelivery ?? null,
          trackingNote: o.trackingNote ?? null,
          trackingUpdatedAt: trackingUpdatedIso,
          trackingEvents:
            events.length > 0
              ? events.map((ev) => ({ ...ev, createdAt: ev.createdAt.toISOString() }))
              : [
                  buildFallbackTrackingEvent({
                    id: o.id,
                    channel: o.channel,
                    status: o.status,
                    courierName: o.courierName,
                    courierPhone: o.courierPhone,
                    estimatedDelivery: o.estimatedDelivery,
                    trackingNote: o.trackingNote,
                    trackingUpdatedAt: trackingUpdatedIso,
                    createdAt: createdAtIso,
                  }),
                ],
          createdAt: createdAtIso,
          items,
        };
      }
    } catch (err) {
      console.error('Failed fetching order by id:', err);
    }
  }

  const found = getMemoryStore().orders.find((o) => o.id === orderId);
  if (!found) return null;
  return {
    ...found,
    trackingEvents:
      found.trackingEvents && found.trackingEvents.length > 0
        ? found.trackingEvents
        : [buildFallbackTrackingEvent(found)],
  };
}

function normalizePhoneTail(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length >= 9) {
    return digits.slice(-9);
  }
  return digits;
}

export async function trackGuestOrder(input: {
  orderNumber: string;
  contact: string;
}): Promise<OrderDTO | null> {
  const normalizedOrderNum = input.orderNumber.trim().toLowerCase();
  const normalizedContact = input.contact.trim().toLowerCase();
  const contactPhoneTail = normalizePhoneTail(input.contact);

  if (!normalizedOrderNum || !normalizedContact) {
    return null;
  }

  let candidate: OrderDTO | null = null;

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [matchedRow] = await db
          .select({ id: orders.id })
          .from(orders)
          .where(eq(sql`lower(${orders.orderNumber})`, normalizedOrderNum))
          .limit(1);
        if (!matchedRow) return null;
        candidate = await getOrderById(matchedRow.id);
      }
    } catch (err) {
      console.error('Failed querying guest order tracking:', err);
      return null;
    }
  } else {
    const found = getMemoryStore().orders.find(
      (o) => o.orderNumber.trim().toLowerCase() === normalizedOrderNum
    );
    candidate = found ? await getOrderById(found.id) : null;
  }

  if (!candidate) return null;

  const emailMatch =
    Boolean(candidate.customerEmail) &&
    candidate.customerEmail!.trim().toLowerCase() === normalizedContact;
  const phoneDigits = candidate.customerPhone ? normalizePhoneTail(candidate.customerPhone) : '';
  const phoneMatch =
    Boolean(phoneDigits) &&
    contactPhoneTail.length >= 7 &&
    phoneDigits === contactPhoneTail;

  return emailMatch || phoneMatch ? candidate : null;
}

/**
 * True when stock was already taken off for this order, so cancelling it must put the units back.
 * POS sales and Cash on Delivery orders take stock when created; card/MoMo orders only once paid.
 */
function orderHoldsStock(order: {
  channel: string;
  paymentMethod: string;
  paymentStatus: string;
}): boolean {
  return (
    order.channel === 'pos' || order.paymentMethod === 'cash' || order.paymentStatus === 'paid'
  );
}

export async function updateOrderDeliveryTracking(input: {
  orderId: number;
  status: OrderDTO['status'];
  courierName?: string | null;
  courierPhone?: string | null;
  estimatedDelivery?: string | null;
  trackingNote?: string | null;
}): Promise<{
  success: boolean;
  order?: OrderDTO;
  previousStatus?: OrderDTO['status'];
  error?: string;
}> {
  const cleanCourierName = input.courierName !== undefined ? input.courierName?.trim() || null : undefined;
  const cleanCourierPhone = input.courierPhone !== undefined ? input.courierPhone?.trim() || null : undefined;
  const cleanEta =
    input.estimatedDelivery !== undefined ? input.estimatedDelivery?.trim() || null : undefined;
  const cleanNote = input.trackingNote !== undefined ? input.trackingNote?.trim() || null : undefined;

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [existing] = await db
          .select()
          .from(orders)
          .where(eq(orders.id, input.orderId))
          .limit(1);
        if (!existing) {
          return { success: false, error: 'Order not found.' };
        }
        if (existing.status === 'cancelled' && input.status !== 'cancelled') {
          return {
            success: false,
            error: 'A cancelled order cannot be reopened. Create a new order instead.',
          };
        }
        const restockOnCancel =
          input.status === 'cancelled' &&
          existing.status !== 'cancelled' &&
          orderHoldsStock(existing);

        const now = new Date();
        const nextCourierName =
          cleanCourierName !== undefined ? cleanCourierName : (existing.courierName ?? null);
        const nextCourierPhone =
          cleanCourierPhone !== undefined ? cleanCourierPhone : (existing.courierPhone ?? null);
        const nextEta =
          cleanEta !== undefined ? cleanEta : (existing.estimatedDelivery ?? null);
        const nextNote =
          cleanNote !== undefined ? cleanNote : (existing.trackingNote ?? null);

        const updatePatch: Partial<typeof orders.$inferInsert> = {
          status: input.status,
          courierName: nextCourierName,
          courierPhone: nextCourierPhone,
          estimatedDelivery: nextEta,
          trackingNote: nextNote,
          trackingUpdatedAt: now,
        };
        if (input.status === 'paid' && existing.paymentStatus !== 'paid') {
          updatePatch.paymentStatus = 'paid';
          updatePatch.amountTenderedCents = existing.totalCents;
        }

        await db.transaction(async (tx) => {
          await tx.update(orders).set(updatePatch).where(eq(orders.id, input.orderId));

          await tx.insert(orderTrackingEvents).values({
            orderId: input.orderId,
            status: input.status,
            title: getDefaultTrackingTitle(input.status, existing.channel),
            note: nextNote,
            courierName: nextCourierName,
            courierPhone: nextCourierPhone,
            estimatedDelivery: nextEta,
          });

          if (restockOnCancel) {
            const lines = await tx
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, input.orderId));
            for (const item of lines) {
              if (!item.variantId) continue;
              const [after] = await tx
                .update(productVariants)
                .set({ stock: sql`${productVariants.stock} + ${item.quantity}` })
                .where(eq(productVariants.id, item.variantId))
                .returning({ stockAfter: productVariants.stock });
              if (!after) continue;
              await recordStockMovement(tx, {
                variantId: item.variantId,
                sku: item.sku,
                productName: item.productName,
                shadeName: item.shadeName,
                delta: item.quantity,
                stockAfter: after.stockAfter,
                reason: 'restock_cancel',
                note: `Order ${existing.orderNumber} cancelled`,
              });
            }
          }
        });

        const updatedOrder = await getOrderById(input.orderId);
        return {
          success: true,
          order: updatedOrder ?? undefined,
          previousStatus: existing.status,
        };
      }
    } catch {
      return { success: false, error: 'Failed to update delivery tracking.' };
    }
  }

  const mem = getMemoryStore();
  const order = mem.orders.find((o) => o.id === input.orderId);
  if (!order) return { success: false, error: 'Order not found.' };
  if (order.status === 'cancelled' && input.status !== 'cancelled') {
    return {
      success: false,
      error: 'A cancelled order cannot be reopened. Create a new order instead.',
    };
  }

  const previousStatus = order.status;
  if (input.status === 'cancelled' && previousStatus !== 'cancelled' && orderHoldsStock(order)) {
    for (const item of order.items) {
      for (const p of mem.products) {
        const v = p.variants.find((variant) => variant.id === item.variantId);
        if (v) v.stock += item.quantity;
      }
    }
  }
  const nowIso = new Date().toISOString();
  order.status = input.status;
  if (input.status === 'paid' && order.paymentStatus !== 'paid') {
    order.paymentStatus = 'paid';
    order.amountTenderedCents = order.totalCents;
  }
  if (cleanCourierName !== undefined) order.courierName = cleanCourierName;
  if (cleanCourierPhone !== undefined) order.courierPhone = cleanCourierPhone;
  if (cleanEta !== undefined) order.estimatedDelivery = cleanEta;
  if (cleanNote !== undefined) order.trackingNote = cleanNote;
  order.trackingUpdatedAt = nowIso;

  const event: OrderTrackingEventDTO = {
    id: mem.nextIds.trackingEvent++,
    orderId: order.id,
    status: input.status,
    title: getDefaultTrackingTitle(input.status, order.channel),
    note: order.trackingNote ?? null,
    courierName: order.courierName ?? null,
    courierPhone: order.courierPhone ?? null,
    estimatedDelivery: order.estimatedDelivery ?? null,
    createdAt: nowIso,
  };
  order.trackingEvents = [event, ...(order.trackingEvents ?? [])];

  return { success: true, order, previousStatus };
}

export async function updateOrderStatus(
  orderId: number,
  status: OrderDTO['status']
): Promise<{ success: boolean; order?: OrderDTO; error?: string }> {
  const res = await updateOrderDeliveryTracking({ orderId, status });
  return { success: res.success, order: res.order, error: res.error };
}

export async function markCodOrderPaid(
  orderId: number
): Promise<{ success: boolean; order?: OrderDTO; error?: string }> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [existing] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
        if (!existing) {
          return { success: false, error: 'Order not found.' };
        }
        const nextStatus: OrderDTO['status'] =
          existing.status === 'pending' ? 'paid' : existing.status;
        const now = new Date();
        await db
          .update(orders)
          .set({
            paymentStatus: 'paid',
            status: nextStatus,
            amountTenderedCents: existing.totalCents,
            trackingUpdatedAt: now,
          })
          .where(eq(orders.id, orderId));

        await db.insert(orderTrackingEvents).values({
          orderId,
          status: nextStatus,
          title: 'Cash on Delivery Collected',
          note: 'Cash payment received and marked as paid.',
          courierName: existing.courierName ?? null,
          courierPhone: existing.courierPhone ?? null,
          estimatedDelivery: existing.estimatedDelivery ?? null,
        });

        const updatedOrder = await getOrderById(orderId);
        return { success: true, order: updatedOrder ?? undefined };
      }
    } catch {
      return { success: false, error: 'Failed marking COD payment collected.' };
    }
  }

  const mem = getMemoryStore();
  const order = mem.orders.find((o) => o.id === orderId);
  if (!order) return { success: false, error: 'Order not found.' };
  const nowIso = new Date().toISOString();
  order.paymentStatus = 'paid';
  if (order.status === 'pending') {
    order.status = 'paid';
  }
  order.amountTenderedCents = order.totalCents;
  order.trackingUpdatedAt = nowIso;
  order.trackingEvents = [
    {
      id: mem.nextIds.trackingEvent++,
      orderId: order.id,
      status: order.status,
      title: 'Cash on Delivery Collected',
      note: 'Cash payment received and marked as paid.',
      courierName: order.courierName ?? null,
      courierPhone: order.courierPhone ?? null,
      estimatedDelivery: order.estimatedDelivery ?? null,
      createdAt: nowIso,
    },
    ...(order.trackingEvents ?? []),
  ];
  return { success: true, order };
}

export interface ShiftQueryOptions {
  mode?: 'day' | 'cumulative' | 'range';
  date?: string;
  startDate?: string;
  endDate?: string;
  channel?: 'all' | 'pos' | 'online';
  cashierId?: number;
  paymentMethod?: 'all' | 'cash' | 'momo' | 'card' | 'split';
  paymentStatus?: 'all' | 'paid' | 'pending' | 'failed';
  orderStatus?: 'all' | 'pending' | 'paid' | 'processing' | 'shipped' | 'completed' | 'cancelled';
  search?: string;
  tzOffsetMinutes?: number;
  includeOnline?: boolean;
}

function toOffsetDateKey(isoTimestamp: string, tzOffsetMinutes = 0): string {
  const ms = Date.parse(isoTimestamp);
  if (Number.isNaN(ms)) {
    return isoTimestamp.slice(0, 10);
  }
  const shiftedMs = ms - tzOffsetMinutes * 60_000;
  return new Date(shiftedMs).toISOString().slice(0, 10);
}

function resolveShiftBounds(opts: ShiftQueryOptions): {
  mode: 'day' | 'cumulative' | 'range';
  dateLabel: string;
  startDate: string;
  endDate: string;
  matchesDate: (isoTimestamp: string) => boolean;
} {
  const tzOffset =
    typeof opts.tzOffsetMinutes === 'number' && Number.isFinite(opts.tzOffsetMinutes)
      ? Math.max(-840, Math.min(840, Math.trunc(opts.tzOffsetMinutes)))
      : 0;
  const today = toOffsetDateKey(new Date().toISOString(), tzOffset);
  const mode = opts.mode ?? 'day';

  if (mode === 'cumulative') {
    return {
      mode: 'cumulative',
      dateLabel: 'Cumulative (All Time)',
      startDate: 'All Time',
      endDate: today,
      matchesDate: () => true,
    };
  }

  if (mode === 'range') {
    const rawStart = opts.startDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.startDate) ? opts.startDate : today;
    const rawEnd = opts.endDate && /^\d{4}-\d{2}-\d{2}$/.test(opts.endDate) ? opts.endDate : today;
    const [fromDate, toDate] = rawStart <= rawEnd ? [rawStart, rawEnd] : [rawEnd, rawStart];
    return {
      mode: 'range',
      dateLabel: `${fromDate} to ${toDate}`,
      startDate: fromDate,
      endDate: toDate,
      matchesDate: (iso: string) => {
        const d = toOffsetDateKey(iso, tzOffset);
        return d >= fromDate && d <= toDate;
      },
    };
  }

  const target = opts.date && /^\d{4}-\d{2}-\d{2}$/.test(opts.date) ? opts.date : today;
  return {
    mode: 'day',
    dateLabel: target,
    startDate: target,
    endDate: target,
    matchesDate: (iso: string) => toOffsetDateKey(iso, tzOffset) === target,
  };
}

function matchesNonDateOrderFilters(o: OrderDTO, opts: ShiftQueryOptions): boolean {
  const channel = opts.channel ?? 'all';
  if (channel === 'pos' && o.channel !== 'pos') return false;
  if (channel === 'online' && o.channel !== 'online') return false;

  if (typeof opts.cashierId === 'number' && channel !== 'online') {
    if (o.channel !== 'pos' || o.cashierId !== opts.cashierId) return false;
  }

  if (opts.paymentMethod && opts.paymentMethod !== 'all' && o.paymentMethod !== opts.paymentMethod) {
    return false;
  }

  if (opts.paymentStatus && opts.paymentStatus !== 'all' && o.paymentStatus !== opts.paymentStatus) {
    return false;
  }

  if (opts.orderStatus && opts.orderStatus !== 'all' && o.status !== opts.orderStatus) {
    return false;
  }

  const q = opts.search?.trim().toLowerCase();
  if (q) {
    const haystack = [
      o.orderNumber,
      o.customerName,
      o.customerEmail ?? '',
      o.customerPhone ?? '',
      o.cashierName ?? '',
      o.shippingAddress ?? '',
      o.notes ?? '',
    ]
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }

  return true;
}

function summarizeOrdersBucket(
  filteredOrders: OrderDTO[],
  bounds: ReturnType<typeof resolveShiftBounds>,
  opts: ShiftQueryOptions
): ShiftSummaryDTO {
  const channel = opts.channel ?? 'all';
  const effectiveCashierId = channel === 'online' ? undefined : opts.cashierId;
  const allowPos = channel === 'all' || channel === 'pos';
  const allowOnline =
    (opts.includeOnline ?? typeof effectiveCashierId !== 'number') &&
    (channel === 'all' || channel === 'online');

  const scopedOrders = filteredOrders.filter((o) =>
    matchesNonDateOrderFilters(o, { ...opts, cashierId: effectiveCashierId })
  );

  const includeCancelledInTotals = opts.orderStatus === 'cancelled';

  const posOrders = allowPos
    ? scopedOrders.filter((o) => {
        if (o.channel !== 'pos') return false;
        if (!includeCancelledInTotals && o.status === 'cancelled') return false;
        if (opts.paymentStatus === undefined || opts.paymentStatus === 'all') {
          if (!includeCancelledInTotals && o.paymentStatus !== 'paid') return false;
        }
        return true;
      })
    : [];

  const onlineOrders = allowOnline
    ? scopedOrders.filter((o) => {
        if (o.channel !== 'online') return false;
        if (!includeCancelledInTotals && o.status === 'cancelled') return false;
        return true;
      })
    : [];

  const onlineRevenueCents = onlineOrders
    .filter((o) => o.paymentStatus === 'paid')
    .reduce((acc, o) => acc + o.totalCents, 0);
  const onlinePendingCents = onlineOrders
    .filter((o) => o.paymentStatus === 'pending')
    .reduce((acc, o) => acc + o.totalCents, 0);
  const onlineGrossCents = onlineOrders.reduce((acc, o) => acc + o.totalCents, 0);

  return {
    date: bounds.dateLabel,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    cashierId: effectiveCashierId ?? null,
    cashierName: posOrders[0]?.cashierName ?? null,
    posOrdersCount: posOrders.length,
    totalPosSalesCents: posOrders.reduce((acc, o) => acc + o.totalCents, 0),
    cashTotalCents: posOrders
      .filter((o) => o.paymentMethod === 'cash')
      .reduce((acc, o) => acc + o.totalCents, 0),
    momoTotalCents: posOrders
      .filter((o) => o.paymentMethod === 'momo')
      .reduce((acc, o) => acc + o.totalCents, 0),
    cardTotalCents: posOrders
      .filter((o) => o.paymentMethod === 'card')
      .reduce((acc, o) => acc + o.totalCents, 0),
    splitTotalCents: posOrders
      .filter((o) => o.paymentMethod === 'split')
      .reduce((acc, o) => acc + o.totalCents, 0),
    totalDiscountsCents: posOrders.reduce((acc, o) => acc + o.discountCents, 0),
    onlineOrdersCount: onlineOrders.length,
    onlineRevenueCents,
    onlinePendingCents,
    onlineGrossCents,
    totalMatchingCount: scopedOrders.length,
    recentPosOrders: posOrders.slice(0, 60),
    matchingOrders: scopedOrders.slice(0, 500),
  };
}

export async function getShiftSummary(
  targetOrOptions?: string | ShiftQueryOptions
): Promise<ShiftSummaryDTO> {
  const opts: ShiftQueryOptions =
    typeof targetOrOptions === 'string'
      ? { mode: 'day', date: targetOrOptions, includeOnline: true }
      : targetOrOptions ?? {};

  const bounds = resolveShiftBounds(opts);
  const allOrders = await getOrdersList({ limit: 3000 });
  const dateFiltered = allOrders.filter((o) => bounds.matchesDate(o.createdAt));

  return summarizeOrdersBucket(dateFiltered, bounds, opts);
}

export async function getAdminShiftSummaries(
  targetOrOptions?: string | ShiftQueryOptions
): Promise<{
  mode: 'day' | 'cumulative' | 'range';
  date: string;
  startDate: string;
  endDate: string;
  overall: ShiftSummaryDTO;
  cashierSummaries: CashierShiftSummaryDTO[];
  matchingOrders: OrderDTO[];
}> {
  const opts: ShiftQueryOptions =
    typeof targetOrOptions === 'string'
      ? { mode: 'day', date: targetOrOptions, includeOnline: true }
      : targetOrOptions ?? {};

  const channel = opts.channel ?? 'all';
  const effectiveCashierId = channel === 'online' ? undefined : opts.cashierId;

  const bounds = resolveShiftBounds(opts);
  const [allOrders, allUsers] = await Promise.all([
    getOrdersList({ limit: 3000 }),
    getUsersListForAdmin(),
  ]);

  const dateFiltered = allOrders.filter((o) => bounds.matchesDate(o.createdAt));
  const overall = summarizeOrdersBucket(dateFiltered, bounds, {
    ...opts,
    cashierId: effectiveCashierId,
    includeOnline: opts.includeOnline ?? (channel !== 'pos' && effectiveCashierId === undefined),
  });

  if (channel === 'online') {
    return {
      mode: bounds.mode,
      date: bounds.dateLabel,
      startDate: bounds.startDate,
      endDate: bounds.endDate,
      overall,
      cashierSummaries: [],
      matchingOrders: overall.matchingOrders ?? [],
    };
  }

  const includeCancelledInTotals = opts.orderStatus === 'cancelled';
  const posOrdersForCashiers = dateFiltered.filter((o) => {
    if (o.channel !== 'pos') return false;
    if (!matchesNonDateOrderFilters(o, { ...opts, cashierId: effectiveCashierId })) return false;
    if (!includeCancelledInTotals && o.status === 'cancelled') return false;
    if (opts.paymentStatus === undefined || opts.paymentStatus === 'all') {
      if (!includeCancelledInTotals && o.paymentStatus !== 'paid') return false;
    }
    return true;
  });

  const hasNarrowingFilter = Boolean(
    (opts.paymentMethod && opts.paymentMethod !== 'all') ||
      (opts.paymentStatus && opts.paymentStatus !== 'all') ||
      (opts.orderStatus && opts.orderStatus !== 'all') ||
      opts.search?.trim()
  );

  const staffUsers = allUsers.filter((u) => u.role === 'cashier' || u.role === 'admin');
  const map = new Map<number, CashierShiftSummaryDTO>();

  if (!hasNarrowingFilter) {
    for (const staff of staffUsers) {
      if (effectiveCashierId !== undefined && staff.id !== effectiveCashierId) continue;
      map.set(staff.id, {
        cashierId: staff.id,
        cashierName: staff.name,
        cashierEmail: staff.email,
        role: staff.role === 'admin' ? 'admin' : 'cashier',
        active: staff.active,
        posOrdersCount: 0,
        totalPosSalesCents: 0,
        cashTotalCents: 0,
        momoTotalCents: 0,
        cardTotalCents: 0,
        splitTotalCents: 0,
        totalDiscountsCents: 0,
        lastSaleAt: null,
      });
    }
  }

  const staffById = new Map(staffUsers.map((s) => [s.id, s]));

  for (const order of posOrdersForCashiers) {
    const key = order.cashierId ?? 0;
    let entry = map.get(key);
    if (!entry) {
      const staff = order.cashierId ? staffById.get(order.cashierId) : undefined;
      entry = {
        cashierId: key,
        cashierName:
          staff?.name ??
          order.cashierName ??
          (order.cashierId ? `Staff #${order.cashierId}` : 'Unassigned POS Staff'),
        cashierEmail: staff?.email ?? '',
        role: staff?.role === 'admin' ? 'admin' : 'cashier',
        active: staff?.active ?? true,
        posOrdersCount: 0,
        totalPosSalesCents: 0,
        cashTotalCents: 0,
        momoTotalCents: 0,
        cardTotalCents: 0,
        splitTotalCents: 0,
        totalDiscountsCents: 0,
        lastSaleAt: null,
      };
      map.set(key, entry);
    }

    entry.posOrdersCount += 1;
    entry.totalPosSalesCents += order.totalCents;
    entry.totalDiscountsCents += order.discountCents;
    if (order.paymentMethod === 'cash') entry.cashTotalCents += order.totalCents;
    if (order.paymentMethod === 'momo') entry.momoTotalCents += order.totalCents;
    if (order.paymentMethod === 'card') entry.cardTotalCents += order.totalCents;
    if (order.paymentMethod === 'split') entry.splitTotalCents += order.totalCents;
    if (!entry.lastSaleAt || order.createdAt > entry.lastSaleAt) {
      entry.lastSaleAt = order.createdAt;
    }
  }

  const cashierSummaries = Array.from(map.values()).sort((a, b) => {
    if (b.totalPosSalesCents !== a.totalPosSalesCents) {
      return b.totalPosSalesCents - a.totalPosSalesCents;
    }
    if (a.role !== b.role) return a.role === 'cashier' ? -1 : 1;
    return a.cashierName.localeCompare(b.cashierName);
  });

  return {
    mode: bounds.mode,
    date: bounds.dateLabel,
    startDate: bounds.startDate,
    endDate: bounds.endDate,
    overall,
    cashierSummaries,
    matchingOrders: overall.matchingOrders ?? [],
  };
}

export async function getSalesAnalytics(): Promise<SalesAnalyticsDTO> {
  const [allOrders, catalog] = await Promise.all([
    getOrdersList({ limit: 3000 }),
    getCatalogData({ includeInactive: true }),
  ]);

  const activeOrders = allOrders.filter((o) => o.status !== 'cancelled');

  // Map variantId and productName to categoryName
  const categoryByVariantId = new Map<number, string>();
  const categoryByProductName = new Map<string, string>();
  for (const prod of catalog.products) {
    categoryByProductName.set(prod.name.toLowerCase(), prod.categoryName || 'Beauty');
    for (const v of prod.variants) {
      categoryByVariantId.set(v.id, prod.categoryName || 'Beauty');
    }
  }

  // Current week (Monday - Sunday UTC)
  const now = new Date();
  const utcDay = now.getUTCDay();
  const diffToMonday = utcDay === 0 ? -6 : 1 - utcDay;
  const weekStartDate = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + diffToMonday)
  );
  const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weeklySeries: WeeklyGrowthPointDTO[] = [];
  const weekDateMap = new Map<string, WeeklyGrowthPointDTO>();

  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStartDate.getTime() + i * 86400000);
    const isoDate = d.toISOString().slice(0, 10);
    const pt: WeeklyGrowthPointDTO = {
      date: isoDate,
      label: dayNames[i],
      posCents: 0,
      onlineCents: 0,
      totalCents: 0,
      ordersCount: 0,
    };
    weeklySeries.push(pt);
    weekDateMap.set(isoDate, pt);
  }

  const currentWeekStart = weeklySeries[0].date;
  const currentWeekEnd = weeklySeries[6].date;
  const prevWeekStartDate = new Date(weekStartDate.getTime() - 7 * 86400000).toISOString().slice(0, 10);
  const prevWeekEndDate = new Date(weekStartDate.getTime() - 86400000).toISOString().slice(0, 10);
  let previousWeekTotalCents = 0;

  // Current year (Jan - Dec)
  const currentYear = now.getUTCFullYear();
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthlySeries: MonthlyGrowthPointDTO[] = monthNames.map((label, idx) => ({
    monthIndex: idx,
    monthKey: `${currentYear}-${String(idx + 1).padStart(2, '0')}`,
    label,
    posCents: 0,
    onlineCents: 0,
    totalCents: 0,
    ordersCount: 0,
    momGrowthPct: null,
  }));
  const monthKeyMap = new Map(monthlySeries.map((m) => [m.monthKey, m]));

  // Aggregations across all active orders
  let posRevenueCents = 0;
  let posOrdersCount = 0;
  let onlineRevenueCents = 0;
  let onlineOrdersCount = 0;

  const paymentTotals: Record<'cash' | 'momo' | 'card' | 'split', { totalCents: number; count: number }> = {
    cash: { totalCents: 0, count: 0 },
    momo: { totalCents: 0, count: 0 },
    card: { totalCents: 0, count: 0 },
    split: { totalCents: 0, count: 0 },
  };

  const productStats = new Map<string, { unitsSold: number; revenueCents: number }>();
  const categoryStats = new Map<string, { unitsSold: number; revenueCents: number }>();

  for (const order of activeOrders) {
    const dateKey = order.createdAt.slice(0, 10);
    const monthKey = order.createdAt.slice(0, 7);

    // Week bucket
    const weekPt = weekDateMap.get(dateKey);
    if (weekPt) {
      if (order.channel === 'pos') weekPt.posCents += order.totalCents;
      else weekPt.onlineCents += order.totalCents;
      weekPt.totalCents += order.totalCents;
      weekPt.ordersCount += 1;
    } else if (dateKey >= prevWeekStartDate && dateKey <= prevWeekEndDate) {
      previousWeekTotalCents += order.totalCents;
    }

    // Year month bucket
    const monthPt = monthKeyMap.get(monthKey);
    if (monthPt) {
      if (order.channel === 'pos') monthPt.posCents += order.totalCents;
      else monthPt.onlineCents += order.totalCents;
      monthPt.totalCents += order.totalCents;
      monthPt.ordersCount += 1;
    }

    // Channel split
    if (order.channel === 'pos') {
      posRevenueCents += order.totalCents;
      posOrdersCount += 1;
    } else {
      onlineRevenueCents += order.totalCents;
      onlineOrdersCount += 1;
    }

    // Payment method
    const pm = order.paymentMethod;
    paymentTotals[pm].totalCents += order.totalCents;
    paymentTotals[pm].count += 1;

    // Product & category breakdown
    for (const item of order.items) {
      const pEntry = productStats.get(item.productName) ?? { unitsSold: 0, revenueCents: 0 };
      pEntry.unitsSold += item.quantity;
      pEntry.revenueCents += item.lineTotalCents;
      productStats.set(item.productName, pEntry);

      const catName =
        (item.variantId ? categoryByVariantId.get(item.variantId) : undefined) ??
        categoryByProductName.get(item.productName.toLowerCase()) ??
        'Beauty & Cosmetics';
      const cEntry = categoryStats.get(catName) ?? { unitsSold: 0, revenueCents: 0 };
      cEntry.unitsSold += item.quantity;
      cEntry.revenueCents += item.lineTotalCents;
      categoryStats.set(catName, cEntry);
    }
  }

  for (let i = 1; i < monthlySeries.length; i++) {
    const prev = monthlySeries[i - 1].totalCents;
    const curr = monthlySeries[i].totalCents;
    if (prev > 0) {
      monthlySeries[i].momGrowthPct = Math.round(((curr - prev) / prev) * 1000) / 10;
    }
  }

  const currentWeekTotalCents = weeklySeries.reduce((acc, w) => acc + w.totalCents, 0);
  const weekGrowthPct =
    previousWeekTotalCents > 0
      ? Math.round(((currentWeekTotalCents - previousWeekTotalCents) / previousWeekTotalCents) * 1000) / 10
      : null;

  const currentYearTotalCents = monthlySeries.reduce((acc, m) => acc + m.totalCents, 0);
  const totalRevenueCents = posRevenueCents + onlineRevenueCents;
  const totalOrdersCount = posOrdersCount + onlineOrdersCount;

  const paymentLabels: Record<'cash' | 'momo' | 'card' | 'split', string> = {
    cash: 'Cash',
    momo: 'Mobile Money (MoMo)',
    card: 'Card',
    split: 'Split Tender',
  };

  const paymentBreakdown = (['cash', 'momo', 'card', 'split'] as const).map((method) => {
    const totalCents = paymentTotals[method].totalCents;
    return {
      method,
      label: paymentLabels[method],
      totalCents,
      ordersCount: paymentTotals[method].count,
      sharePct:
        totalRevenueCents > 0 ? Math.round((totalCents / totalRevenueCents) * 1000) / 10 : 0,
    };
  });

  const topProducts = Array.from(productStats.entries())
    .map(([productName, stat]) => ({ productName, ...stat }))
    .sort((a, b) => b.revenueCents - a.revenueCents)
    .slice(0, 8);

  const topCategories = Array.from(categoryStats.entries())
    .map(([categoryName, stat]) => ({ categoryName, ...stat }))
    .sort((a, b) => b.revenueCents - a.revenueCents)
    .slice(0, 8);

  return {
    currentWeekStart,
    currentWeekEnd,
    currentWeekTotalCents,
    previousWeekTotalCents,
    weekGrowthPct,
    weeklySeries,
    currentYear,
    currentYearTotalCents,
    monthlySeries,
    channelSplit: {
      posRevenueCents,
      posOrdersCount,
      posAvgOrderCents: posOrdersCount > 0 ? Math.round(posRevenueCents / posOrdersCount) : 0,
      onlineRevenueCents,
      onlineOrdersCount,
      onlineAvgOrderCents:
        onlineOrdersCount > 0 ? Math.round(onlineRevenueCents / onlineOrdersCount) : 0,
      totalRevenueCents,
      totalOrdersCount,
    },
    paymentBreakdown,
    topProducts,
    topCategories,
  };
}

export interface VariantFieldsInput {
  shadeName: string;
  shadeHex: string;
  sizeLabel: string;
  priceCents: number;
  compareAtPriceCents: number | null;
  stock: number;
  sku: string;
  barcode: string;
  /** null or empty means "use the product's main photo". */
  imageUrl: string | null;
}

export interface CatalogActor {
  userId: number;
  userName: string;
}

export type VariantResult = {
  success: boolean;
  variant?: CatalogVariant;
  error?: string;
  notFound?: boolean;
};

class CatalogInputError extends Error {}

function cleanVariantImage(url: string | null | undefined): string | null {
  const trimmed = (url ?? '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

/** Adds another shade (or size) to a product that already exists. */
export async function addVariantToProduct(
  input: { productId: number } & VariantFieldsInput,
  actor?: CatalogActor
): Promise<VariantResult> {
  const sku = input.sku.trim().toUpperCase();
  const barcode = input.barcode.trim();
  const imageUrl = cleanVariantImage(input.imageUrl);

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const created = await db.transaction(async (tx) => {
          const [prod] = await tx
            .select({ id: products.id, name: products.name })
            .from(products)
            .where(eq(products.id, input.productId))
            .limit(1);
          if (!prod) return null;

          const [skuClash] = await tx
            .select({ id: productVariants.id })
            .from(productVariants)
            .where(eq(productVariants.sku, sku))
            .limit(1);
          if (skuClash) throw new CatalogInputError(`SKU "${sku}" already exists. Use a unique SKU.`);

          const [barcodeClash] = await tx
            .select({ id: productVariants.id })
            .from(productVariants)
            .where(eq(productVariants.barcode, barcode))
            .limit(1);
          if (barcodeClash) {
            throw new CatalogInputError(`Barcode "${barcode}" is already used by another shade.`);
          }

          const [variant] = await tx
            .insert(productVariants)
            .values({
              productId: prod.id,
              shadeName: input.shadeName.trim(),
              shadeHex: input.shadeHex,
              sizeLabel: input.sizeLabel.trim(),
              priceCents: input.priceCents,
              compareAtPriceCents: input.compareAtPriceCents,
              stock: input.stock,
              sku,
              barcode,
              imageUrl,
            })
            .returning();

          await recordStockMovement(tx, {
            variantId: variant.id,
            sku: variant.sku,
            productName: prod.name,
            shadeName: variant.shadeName,
            delta: variant.stock,
            stockAfter: variant.stock,
            reason: 'created',
            note: 'New shade added',
            userId: actor?.userId,
            userName: actor?.userName,
          });
          return variant;
        });
        if (!created) return { success: false, notFound: true, error: 'Product not found.' };
        return { success: true, variant: created };
      }
    } catch (err) {
      if (err instanceof CatalogInputError) return { success: false, error: err.message };
      const msg = err instanceof Error ? err.message : '';
      if (/unique|duplicate/i.test(msg)) {
        return { success: false, error: `SKU "${sku}" already exists. Use a unique SKU.` };
      }
      return { success: false, error: 'Could not add the shade.' };
    }
  }

  const mem = getMemoryStore();
  const prod = mem.products.find((p) => p.id === input.productId);
  if (!prod) return { success: false, notFound: true, error: 'Product not found.' };
  const all = mem.products.flatMap((p) => p.variants);
  if (all.some((v) => v.sku === sku)) {
    return { success: false, error: `SKU "${sku}" already exists. Use a unique SKU.` };
  }
  if (all.some((v) => v.barcode === barcode)) {
    return { success: false, error: `Barcode "${barcode}" is already used by another shade.` };
  }
  const variant: CatalogVariant = {
    id: mem.nextIds.variant++,
    productId: prod.id,
    shadeName: input.shadeName.trim(),
    shadeHex: input.shadeHex,
    sizeLabel: input.sizeLabel.trim(),
    priceCents: input.priceCents,
    compareAtPriceCents: input.compareAtPriceCents,
    stock: input.stock,
    sku,
    barcode,
    imageUrl,
  };
  prod.variants.push(variant);
  return { success: true, variant };
}

/**
 * Edits any field of one shade. Stock is set to an absolute number and the difference
 * is written to the stock history with the admin's name.
 */
export async function updateVariantByAdmin(
  input: { variantId: number; stockNote?: string } & Partial<VariantFieldsInput>,
  actor?: CatalogActor
): Promise<VariantResult> {
  const sku = input.sku !== undefined ? input.sku.trim().toUpperCase() : undefined;
  const barcode = input.barcode !== undefined ? input.barcode.trim() : undefined;

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const updated = await db.transaction(async (tx) => {
          const [row] = await tx
            .select({ variant: productVariants, productName: products.name })
            .from(productVariants)
            .innerJoin(products, eq(productVariants.productId, products.id))
            .where(eq(productVariants.id, input.variantId))
            .limit(1);
          if (!row) return null;
          const current = row.variant;

          if (sku !== undefined && sku !== current.sku) {
            const [clash] = await tx
              .select({ id: productVariants.id })
              .from(productVariants)
              .where(eq(productVariants.sku, sku))
              .limit(1);
            if (clash) throw new CatalogInputError(`SKU "${sku}" already exists. Use a unique SKU.`);
          }
          if (barcode !== undefined && barcode !== current.barcode) {
            const [clash] = await tx
              .select({ id: productVariants.id })
              .from(productVariants)
              .where(eq(productVariants.barcode, barcode))
              .limit(1);
            if (clash) {
              throw new CatalogInputError(`Barcode "${barcode}" is already used by another shade.`);
            }
          }

          const patch: Partial<typeof productVariants.$inferInsert> = {};
          if (input.shadeName !== undefined) patch.shadeName = input.shadeName.trim();
          if (input.shadeHex !== undefined) patch.shadeHex = input.shadeHex;
          if (input.sizeLabel !== undefined) patch.sizeLabel = input.sizeLabel.trim();
          if (input.priceCents !== undefined) patch.priceCents = input.priceCents;
          if (input.compareAtPriceCents !== undefined) {
            patch.compareAtPriceCents = input.compareAtPriceCents;
          }
          if (input.stock !== undefined) patch.stock = input.stock;
          if (sku !== undefined) patch.sku = sku;
          if (barcode !== undefined) patch.barcode = barcode;
          if (input.imageUrl !== undefined) patch.imageUrl = cleanVariantImage(input.imageUrl);

          if (Object.keys(patch).length === 0) return current;

          const [next] = await tx
            .update(productVariants)
            .set(patch)
            .where(eq(productVariants.id, input.variantId))
            .returning();

          if (input.stock !== undefined && input.stock !== current.stock) {
            await recordStockMovement(tx, {
              variantId: next.id,
              sku: next.sku,
              productName: row.productName,
              shadeName: next.shadeName,
              delta: next.stock - current.stock,
              stockAfter: next.stock,
              reason: 'manual',
              note: input.stockNote?.trim() || null,
              userId: actor?.userId,
              userName: actor?.userName,
            });
          }
          return next;
        });
        if (!updated) return { success: false, notFound: true, error: 'Shade not found.' };
        return { success: true, variant: updated };
      }
    } catch (err) {
      if (err instanceof CatalogInputError) return { success: false, error: err.message };
      const msg = err instanceof Error ? err.message : '';
      if (/unique|duplicate/i.test(msg)) {
        return { success: false, error: 'That SKU is already in use.' };
      }
      return { success: false, error: 'Failed updating the shade.' };
    }
  }

  const mem = getMemoryStore();
  const all = mem.products.flatMap((p) => p.variants);
  const v = all.find((item) => item.id === input.variantId);
  if (!v) return { success: false, notFound: true, error: 'Shade not found.' };
  if (sku !== undefined && sku !== v.sku && all.some((o) => o.sku === sku)) {
    return { success: false, error: `SKU "${sku}" already exists. Use a unique SKU.` };
  }
  if (barcode !== undefined && barcode !== v.barcode && all.some((o) => o.barcode === barcode)) {
    return { success: false, error: `Barcode "${barcode}" is already used by another shade.` };
  }
  if (input.shadeName !== undefined) v.shadeName = input.shadeName.trim();
  if (input.shadeHex !== undefined) v.shadeHex = input.shadeHex;
  if (input.sizeLabel !== undefined) v.sizeLabel = input.sizeLabel.trim();
  if (input.priceCents !== undefined) v.priceCents = input.priceCents;
  if (input.compareAtPriceCents !== undefined) v.compareAtPriceCents = input.compareAtPriceCents;
  if (input.stock !== undefined) v.stock = input.stock;
  if (sku !== undefined) v.sku = sku;
  if (barcode !== undefined) v.barcode = barcode;
  if (input.imageUrl !== undefined) v.imageUrl = cleanVariantImage(input.imageUrl);
  return { success: true, variant: v };
}

/** Removes a shade. A product must always keep at least one shade (disable the product instead). */
export async function deleteVariantByAdmin(
  variantId: number,
  actor?: CatalogActor
): Promise<{ success: boolean; error?: string; notFound?: boolean }> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const outcome = await db.transaction(async (tx) => {
          const [row] = await tx
            .select({ variant: productVariants, productName: products.name })
            .from(productVariants)
            .innerJoin(products, eq(productVariants.productId, products.id))
            .where(eq(productVariants.id, variantId))
            .limit(1);
          if (!row) return 'missing' as const;

          const siblings = await tx
            .select({ id: productVariants.id })
            .from(productVariants)
            .where(eq(productVariants.productId, row.variant.productId));
          if (siblings.length <= 1) return 'last' as const;

          await recordStockMovement(tx, {
            variantId: null,
            sku: row.variant.sku,
            productName: row.productName,
            shadeName: row.variant.shadeName,
            delta: -row.variant.stock,
            stockAfter: 0,
            reason: 'deleted',
            note: 'Shade deleted',
            userId: actor?.userId,
            userName: actor?.userName,
          });
          await tx.delete(productVariants).where(eq(productVariants.id, variantId));
          return 'ok' as const;
        });
        if (outcome === 'missing') return { success: false, notFound: true, error: 'Shade not found.' };
        if (outcome === 'last') {
          return {
            success: false,
            error: 'A product needs at least one shade. Disable the product instead.',
          };
        }
        return { success: true };
      }
    } catch {
      return { success: false, error: 'Could not delete the shade.' };
    }
  }

  const mem = getMemoryStore();
  const prod = mem.products.find((p) => p.variants.some((v) => v.id === variantId));
  if (!prod) return { success: false, notFound: true, error: 'Shade not found.' };
  if (prod.variants.length <= 1) {
    return {
      success: false,
      error: 'A product needs at least one shade. Disable the product instead.',
    };
  }
  prod.variants = prod.variants.filter((v) => v.id !== variantId);
  return { success: true };
}

/** Latest stock changes, newest first. Optionally for one shade only. Database mode only. */
export async function getStockHistory(opts?: {
  variantId?: number;
  limit?: number;
}): Promise<StockMovementDTO[]> {
  const limit = Math.min(200, Math.max(1, opts?.limit ?? 50));
  assertMemoryFallbackAllowed();
  if (!isDatabaseConfigured()) return [];
  const db = await ensureSeededDb();
  if (!db) return [];
  const rows = await db
    .select()
    .from(stockMovements)
    .where(opts?.variantId ? eq(stockMovements.variantId, opts.variantId) : undefined)
    .orderBy(desc(stockMovements.createdAt), desc(stockMovements.id))
    .limit(limit);
  return rows.map((r) => ({
    id: r.id,
    variantId: r.variantId,
    sku: r.sku,
    productName: r.productName,
    shadeName: r.shadeName,
    delta: r.delta,
    stockAfter: r.stockAfter,
    reason: r.reason,
    note: r.note,
    userName: r.userName,
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function createProductWithVariant(input: {
  name: string;
  brand: string;
  categorySlug: string;
  description: string;
  shadeName: string;
  shadeHex: string;
  sizeLabel: string;
  priceCents: number;
  stock: number;
  sku: string;
  barcode: string;
  imageUrl: string;
  shadeImageUrl?: string | null;
  /** Show on the home page. Off unless the admin asks for it. */
  featured?: boolean;
  /** Show the "New" badge. */
  newBadge?: boolean;
  /** Save hidden until published. */
  draft?: boolean;
  actor?: CatalogActor;
}): Promise<{ success: boolean; product?: CatalogProduct; error?: string }> {
  const slug = `${slugify(input.name)}-${Math.floor(100 + Math.random() * 900)}`;

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const normalizedSku = input.sku.trim().toUpperCase();
        const [existingSku] = await db
          .select({ id: productVariants.id })
          .from(productVariants)
          .where(eq(productVariants.sku, normalizedSku))
          .limit(1);
        if (existingSku) {
          return {
            success: false,
            error: `SKU "${normalizedSku}" already exists. Please use a unique SKU.`,
          };
        }

        const [cat] = await db
          .select()
          .from(categories)
          .where(eq(categories.slug, input.categorySlug))
          .limit(1);

        const created = await db.transaction(async (tx) => {
          const [prod] = await tx
            .insert(products)
            .values({
              name: input.name,
              slug,
              brand: input.brand,
              categoryId: cat?.id ?? null,
              tag: cat?.name ?? 'Beauty',
              description: input.description,
              imageUrl: input.imageUrl,
              galleryUrls: [input.imageUrl],
              featured: input.featured ?? false,
              badgeText: input.newBadge === false ? null : 'New',
              draft: input.draft ?? false,
            })
            .returning();

          const [variant] = await tx
            .insert(productVariants)
            .values({
              productId: prod.id,
              shadeName: input.shadeName,
              shadeHex: input.shadeHex,
              sizeLabel: input.sizeLabel,
              priceCents: input.priceCents,
              stock: input.stock,
              sku: normalizedSku,
              barcode: input.barcode,
              imageUrl: cleanVariantImage(input.shadeImageUrl),
            })
            .returning();

          await recordStockMovement(tx, {
            variantId: variant.id,
            sku: variant.sku,
            productName: prod.name,
            shadeName: variant.shadeName,
            delta: variant.stock,
            stockAfter: variant.stock,
            reason: 'created',
            note: 'New product added',
            userId: input.actor?.userId,
            userName: input.actor?.userName,
          });

          return {
            id: prod.id,
            name: prod.name,
            slug: prod.slug,
            brand: prod.brand,
            categoryId: prod.categoryId,
            categoryName: cat?.name ?? 'Beauty',
            categorySlug: cat?.slug ?? input.categorySlug,
            collectionSlug: 'glow-beyond-beauty',
            genderTarget: prod.genderTarget,
            tag: prod.tag,
            badgeText: prod.badgeText,
            description: prod.description,
            ingredients: prod.ingredients,
            rating: prod.rating,
            reviewCount: prod.reviewCount,
            featured: prod.featured,
            trending: prod.trending,
            bestSelling: prod.bestSelling,
            active: prod.active,
            draft: prod.draft,
            imageUrl: prod.imageUrl,
            galleryUrls: prod.galleryUrls,
            variants: [variant],
          };
        });
        return { success: true, product: created };
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/unique|duplicate/i.test(msg)) {
        return {
          success: false,
          error: `SKU "${input.sku.trim().toUpperCase()}" already exists. Please use a unique SKU.`,
        };
      }
      return {
        success: false,
        error: msg || 'Could not create product.',
      };
    }
  }

  const mem = getMemoryStore();
  if (mem.products.some((p) => p.variants.some((v) => v.sku === input.sku.toUpperCase()))) {
    return { success: false, error: 'SKU already exists.' };
  }
  const cat = mem.categories.find((c) => c.slug === input.categorySlug);
  const productId = mem.nextIds.product++;
  const variant: CatalogVariant = {
    id: mem.nextIds.variant++,
    productId,
    shadeName: input.shadeName,
    shadeHex: input.shadeHex,
    sizeLabel: input.sizeLabel,
    priceCents: input.priceCents,
    compareAtPriceCents: null,
    stock: input.stock,
    sku: input.sku.toUpperCase(),
    barcode: input.barcode,
    imageUrl: null,
  };
  const prod: CatalogProduct = {
    id: productId,
    name: input.name,
    slug,
    brand: input.brand,
    categoryId: cat?.id ?? null,
    categoryName: cat?.name ?? 'Beauty',
    categorySlug: input.categorySlug,
    collectionSlug: 'glow-beyond-beauty',
    genderTarget: 'all',
    tag: cat?.name ?? 'Beauty',
    badgeText: input.newBadge === false ? null : 'New',
    description: input.description,
    ingredients: '',
    rating: 5.0,
    reviewCount: 0,
    featured: input.featured ?? false,
    trending: false,
    bestSelling: false,
    active: true,
    draft: input.draft ?? false,
    imageUrl: input.imageUrl,
    galleryUrls: [input.imageUrl],
    variants: [variant],
  };
  mem.products.unshift(prod);
  return { success: true, product: prod };
}

export async function updateProductByAdmin(input: {
  productId: number;
  name?: string;
  brand?: string;
  categorySlug?: string;
  description?: string;
  ingredients?: string;
  imageUrl?: string;
  featured?: boolean;
  trending?: boolean;
  bestSelling?: boolean;
  active?: boolean;
  draft?: boolean;
}): Promise<{ success: boolean; error?: string }> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const updateValues: Partial<typeof products.$inferInsert> = {};
        if (input.name !== undefined) updateValues.name = input.name.trim();
        if (input.brand !== undefined) updateValues.brand = input.brand.trim();
        if (input.description !== undefined) updateValues.description = input.description.trim();
        if (input.ingredients !== undefined) updateValues.ingredients = input.ingredients.trim();
        if (input.imageUrl !== undefined) {
          updateValues.imageUrl = input.imageUrl;
          updateValues.galleryUrls = [input.imageUrl];
        }
        if (input.featured !== undefined) updateValues.featured = input.featured;
        if (input.trending !== undefined) updateValues.trending = input.trending;
        if (input.bestSelling !== undefined) updateValues.bestSelling = input.bestSelling;
        if (input.active !== undefined) updateValues.active = input.active;
        if (input.draft !== undefined) updateValues.draft = input.draft;

        if (input.categorySlug !== undefined) {
          const [cat] = await db
            .select()
            .from(categories)
            .where(eq(categories.slug, input.categorySlug))
            .limit(1);
          if (cat) {
            updateValues.categoryId = cat.id;
            updateValues.tag = cat.name;
          }
        }

        if (Object.keys(updateValues).length === 0) {
          return { success: true };
        }

        const updated = await db
          .update(products)
          .set(updateValues)
          .where(eq(products.id, input.productId))
          .returning({ id: products.id });

        if (updated.length === 0) {
          return { success: false, error: 'Product not found.' };
        }
        return { success: true };
      }
    } catch {
      return { success: false, error: 'Failed to update product.' };
    }
  }

  const mem = getMemoryStore();
  const prod = mem.products.find((p) => p.id === input.productId);
  if (!prod) return { success: false, error: 'Product not found.' };

  if (input.name !== undefined) prod.name = input.name.trim();
  if (input.brand !== undefined) prod.brand = input.brand.trim();
  if (input.description !== undefined) prod.description = input.description.trim();
  if (input.ingredients !== undefined) prod.ingredients = input.ingredients.trim();
  if (input.imageUrl !== undefined) {
    prod.imageUrl = input.imageUrl;
    prod.galleryUrls = [input.imageUrl];
  }
  if (input.featured !== undefined) prod.featured = input.featured;
  if (input.trending !== undefined) prod.trending = input.trending;
  if (input.bestSelling !== undefined) prod.bestSelling = input.bestSelling;
  if (input.active !== undefined) prod.active = input.active;
  if (input.draft !== undefined) prod.draft = input.draft;
  if (input.categorySlug !== undefined) {
    const cat = mem.categories.find((c) => c.slug === input.categorySlug);
    if (cat) {
      prod.categoryId = cat.id;
      prod.categoryName = cat.name;
      prod.categorySlug = cat.slug;
      prod.tag = cat.name;
    }
  }
  return { success: true };
}

export async function getPromoCodesList(): Promise<PromoCodeDTO[]> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        return await db.select().from(promoCodes).orderBy(promoCodes.id);
      }
    } catch (err) {
      console.error('Promo fetch failed:', err);
    }
  }
  return getMemoryStore().promos;
}

export async function createPromoCode(input: {
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minSubtotalCents: number;
}): Promise<{ success: boolean; promo?: PromoCodeDTO; error?: string }> {
  const normalized = input.code.trim().toUpperCase();
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [inserted] = await db
          .insert(promoCodes)
          .values({
            code: normalized,
            discountType: input.discountType,
            discountValue: input.discountValue,
            minSubtotalCents: input.minSubtotalCents,
            active: true,
          })
          .returning();
        return { success: true, promo: inserted };
      }
    } catch {
      return { success: false, error: 'Promo code already exists or could not be saved.' };
    }
  }
  const mem = getMemoryStore();
  if (mem.promos.some((p) => p.code === normalized)) {
    return { success: false, error: 'Promo code already exists.' };
  }
  const promo: PromoCodeDTO = {
    id: mem.nextIds.promo++,
    code: normalized,
    discountType: input.discountType,
    discountValue: input.discountValue,
    minSubtotalCents: input.minSubtotalCents,
    active: true,
  };
  mem.promos.push(promo);
  return { success: true, promo };
}

export async function hasAdminAccount(): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const found = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.role, 'admin'))
          .limit(1);
        return found.length > 0;
      }
    } catch {
      return false;
    }
  }
  return getMemoryStore().users.some((u) => u.role === 'admin');
}

export async function isUserAccountActive(userId: number): Promise<boolean> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [found] = await db
          .select({ active: users.active })
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        return Boolean(found?.active);
      }
    } catch {
      return false;
    }
  }
  const memUser = getMemoryStore().users.find((u) => u.id === userId);
  return Boolean(memUser?.active);
}

export async function getUsersListForAdmin(): Promise<AdminUserDTO[]> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const rows = await db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            phone: users.phone,
            role: users.role,
            active: users.active,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.id));
        return rows.map((r) => ({
          id: r.id,
          name: r.name,
          email: r.email,
          phone: r.phone,
          role: r.role,
          active: r.active,
          createdAt: r.createdAt.toISOString(),
        }));
      }
    } catch (err) {
      console.error('Failed loading users:', err);
      return [];
    }
  }

  return [...getMemoryStore().users]
    .sort((a, b) => b.id - a.id)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      active: u.active,
      createdAt: u.createdAt,
    }));
}

export async function updateUserByAdmin(
  input: {
    userId: number;
    name?: string;
    email?: string;
    phone?: string | null;
    role?: UserRole;
    active?: boolean;
    password?: string;
  },
  actingAdminId: number
): Promise<{ success: boolean; user?: AdminUserDTO; error?: string }> {
  if (input.userId === actingAdminId) {
    if (input.active === false) {
      return { success: false, error: 'You cannot disable your own active admin account.' };
    }
    if (input.role && input.role !== 'admin') {
      return { success: false, error: 'You cannot remove admin privileges from your own account.' };
    }
  }

  const normalizedEmail = input.email?.trim().toLowerCase();

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [existing] = await db
          .select()
          .from(users)
          .where(eq(users.id, input.userId))
          .limit(1);
        if (!existing) {
          return { success: false, error: 'User account not found.' };
        }

        if (normalizedEmail && normalizedEmail !== existing.email) {
          const [dup] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, normalizedEmail))
            .limit(1);
          if (dup && dup.id !== input.userId) {
            return { success: false, error: 'Another account already uses that email.' };
          }
        }

        const updateValues: Partial<typeof users.$inferInsert> = {};
        if (input.name !== undefined) updateValues.name = input.name.trim();
        if (normalizedEmail !== undefined) updateValues.email = normalizedEmail;
        if (input.phone !== undefined) updateValues.phone = input.phone?.trim() || null;
        if (input.role !== undefined) updateValues.role = input.role;
        if (input.active !== undefined) updateValues.active = input.active;
        if (input.password && input.password.trim().length >= 6) {
          updateValues.passwordHash = hashPassword(input.password);
        }

        const [updated] = await db
          .update(users)
          .set(updateValues)
          .where(eq(users.id, input.userId))
          .returning();

        return {
          success: true,
          user: {
            id: updated.id,
            name: updated.name,
            email: updated.email,
            phone: updated.phone,
            role: updated.role,
            active: updated.active,
            createdAt: updated.createdAt.toISOString(),
          },
        };
      }
    } catch {
      return { success: false, error: 'Failed to update user account.' };
    }
  }

  const mem = getMemoryStore();
  const target = mem.users.find((u) => u.id === input.userId);
  if (!target) return { success: false, error: 'User account not found.' };

  if (
    normalizedEmail &&
    normalizedEmail !== target.email &&
    mem.users.some((u) => u.email === normalizedEmail && u.id !== input.userId)
  ) {
    return { success: false, error: 'Another account already uses that email.' };
  }

  if (input.name !== undefined) target.name = input.name.trim();
  if (normalizedEmail !== undefined) target.email = normalizedEmail;
  if (input.phone !== undefined) target.phone = input.phone?.trim() || null;
  if (input.role !== undefined) target.role = input.role;
  if (input.active !== undefined) target.active = input.active;
  if (input.password && input.password.trim().length >= 6) {
    target.passwordHash = hashPassword(input.password);
  }

  return {
    success: true,
    user: {
      id: target.id,
      name: target.name,
      email: target.email,
      phone: target.phone,
      role: target.role,
      active: target.active,
      createdAt: target.createdAt,
    },
  };
}

export async function registerUserAccount(input: {
  email: string;
  password: string;
  name: string;
  phone?: string;
  role?: UserRole;
}): Promise<{ success: boolean; user?: { id: number; email: string; name: string; role: UserRole }; error?: string }> {
  const email = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);
  const role: UserRole = input.role ?? 'customer';

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [existing] = await db
          .select({ id: users.id })
          .from(users)
          .where(eq(users.email, email))
          .limit(1);
        if (existing) {
          return { success: false, error: 'An account with this email already exists.' };
        }
        const [inserted] = await db
          .insert(users)
          .values({
            email,
            passwordHash,
            name: input.name.trim(),
            phone: input.phone?.trim() || null,
            role,
            active: true,
          })
          .returning();
        return {
          success: true,
          user: { id: inserted.id, email: inserted.email, name: inserted.name, role: inserted.role },
        };
      }
    } catch {
      return { success: false, error: 'Registration failed.' };
    }
  }

  const mem = getMemoryStore();
  if (mem.users.some((u) => u.email === email)) {
    return { success: false, error: 'An account with this email already exists.' };
  }
  const user: MemoryUser = {
    id: mem.nextIds.user++,
    email,
    passwordHash,
    name: input.name.trim(),
    phone: input.phone?.trim() || null,
    role,
    active: true,
    createdAt: new Date().toISOString(),
  };
  mem.users.push(user);
  return {
    success: true,
    user: { id: user.id, email: user.email, name: user.name, role: user.role },
  };
}

export async function claimInitialAdminAccount(input: {
  email: string;
  password: string;
  name: string;
}): Promise<{
  success: boolean;
  user?: { id: number; email: string; name: string; role: UserRole };
  error?: string;
  statusCode?: number;
}> {
  if (isAdminBootstrapPasscodeConfigured()) {
    return {
      success: false,
      statusCode: 403,
      error: 'Admin bootstrap passcode is configured. Sign in with your admin email and passcode.',
    };
  }

  const email = input.email.trim().toLowerCase();
  const passwordHash = hashPassword(input.password);

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        return await db.transaction(async (tx) => {
          // Serialize initial admin claim across concurrent requests
          await tx.execute(sql`SELECT pg_advisory_xact_lock(7834912)`);
          const [existingAdmin] = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'))
            .limit(1);
          if (existingAdmin) {
            return {
              success: false,
              statusCode: 409,
              error: 'Admin account is already configured. Please sign in.',
            };
          }

          const [existingEmail] = await tx
            .select({ id: users.id })
            .from(users)
            .where(eq(users.email, email))
            .limit(1);
          if (existingEmail) {
            return {
              success: false,
              statusCode: 400,
              error: 'An account with this email already exists.',
            };
          }

          const [inserted] = await tx
            .insert(users)
            .values({
              email,
              passwordHash,
              name: input.name.trim(),
              phone: null,
              role: 'admin',
              active: true,
            })
            .returning();

          return {
            success: true,
            user: {
              id: inserted.id,
              email: inserted.email,
              name: inserted.name,
              role: inserted.role,
            },
          };
        });
      }
    } catch {
      return { success: false, statusCode: 500, error: 'Failed to claim admin account.' };
    }
  }

  const mem = getMemoryStore();
  if (mem.users.some((u) => u.role === 'admin')) {
    return {
      success: false,
      statusCode: 409,
      error: 'Admin account is already configured. Please sign in.',
    };
  }
  if (mem.users.some((u) => u.email === email)) {
    return {
      success: false,
      statusCode: 400,
      error: 'An account with this email already exists.',
    };
  }
  const adminUser: MemoryUser = {
    id: mem.nextIds.user++,
    email,
    passwordHash,
    name: input.name.trim(),
    phone: null,
    role: 'admin',
    active: true,
    createdAt: new Date().toISOString(),
  };
  mem.users.push(adminUser);
  return {
    success: true,
    user: { id: adminUser.id, email: adminUser.email, name: adminUser.name, role: adminUser.role },
  };
}

export async function authenticateUserAccount(input: {
  email: string;
  password: string;
}): Promise<{
  success: boolean;
  user?: { id: number; email: string; name: string; role: UserRole };
  error?: string;
  statusCode?: number;
}> {
  const email = input.email.trim().toLowerCase();
  const matchesBootstrapPasscode = verifyAdminBootstrapPasscode(input.password);

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [found]: UserRecord[] = await db
          .select()
          .from(users)
          .where(eq(users.email, email))
          .limit(1);

        if (found) {
          const passwordMatches = verifyPassword(input.password, found.passwordHash);
          const allowBootstrapOnAccount = matchesBootstrapPasscode && found.role === 'admin';
          if (passwordMatches || allowBootstrapOnAccount) {
            if (!found.active) {
              return {
                success: false,
                error: 'Your account has been disabled. Please contact an administrator.',
              };
            }
            return {
              success: true,
              user: {
                id: found.id,
                email: found.email,
                name: found.name,
                role: found.role,
              },
            };
          }
          return { success: false, error: 'Invalid email or password.' };
        }

        if (matchesBootstrapPasscode) {
          const [existingAdmin] = await db
            .select({ id: users.id })
            .from(users)
            .where(eq(users.role, 'admin'))
            .limit(1);
          if (!existingAdmin) {
            const [created] = await db
              .insert(users)
              .values({
                email,
                passwordHash: hashPassword(input.password),
                name: 'Store Admin',
                role: 'admin',
                active: true,
              })
              .returning();
            return {
              success: true,
              user: { id: created.id, email: created.email, name: created.name, role: created.role },
            };
          }
        }

        return { success: false, error: 'Invalid email or password.' };
      }
    } catch (err) {
      const e = err as { message?: string; code?: string; cause?: { message?: string; code?: string } };
      await logError('auth.sign-in', err, {
        code: e?.code ?? e?.cause?.code,
        cause: e?.cause?.message,
      });
      // A database outage is not a wrong password: return 503 so it is obvious.
      return {
        success: false,
        statusCode: 503,
        error: 'Sign-in is temporarily unavailable. Please try again in a minute.',
      };
    }
  }

  const mem = getMemoryStore();
  const found = mem.users.find((u) => u.email === email);
  if (found) {
    const passwordMatches = verifyPassword(input.password, found.passwordHash);
    const allowBootstrapOnAccount = matchesBootstrapPasscode && found.role === 'admin';
    if (passwordMatches || allowBootstrapOnAccount) {
      if (!found.active) {
        return {
          success: false,
          error: 'Your account has been disabled. Please contact an administrator.',
        };
      }
      return {
        success: true,
        user: { id: found.id, email: found.email, name: found.name, role: found.role },
      };
    }
    return { success: false, error: 'Invalid email or password.' };
  }

  if (matchesBootstrapPasscode && !mem.users.some((u) => u.role === 'admin')) {
    const adminUser: MemoryUser = {
      id: mem.nextIds.user++,
      email,
      passwordHash: hashPassword(input.password),
      name: 'Store Admin',
      phone: null,
      role: 'admin',
      active: true,
      createdAt: new Date().toISOString(),
    };
    mem.users.push(adminUser);
    return {
      success: true,
      user: { id: adminUser.id, email: adminUser.email, name: adminUser.name, role: adminUser.role },
    };
  }

  return { success: false, error: 'Invalid email or password.' };
}

function normalizeCustomEmailsList(list: string[]): string[] {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return Array.from(
    new Set(
      list
        .map((e) => e.trim().toLowerCase())
        .filter((e) => emailRegex.test(e))
    )
  );
}

function normalizeCustomPhonesList(list: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of list) {
    const trimmed = raw.trim();
    const normalized = normalizeSmsRecipient(trimmed);
    if (!trimmed || !normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    result.push(trimmed);
  }
  return result;
}

async function getActiveAdminContacts(): Promise<
  Array<{ id: number; name: string; email: string; phone: string | null }>
> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        return await db
          .select({
            id: users.id,
            name: users.name,
            email: users.email,
            phone: users.phone,
          })
          .from(users)
          .where(and(eq(users.role, 'admin'), eq(users.active, true)))
          .orderBy(users.id);
      }
    } catch (err) {
      console.error('Failed loading active admin contacts:', err);
    }
  }

  return getMemoryStore()
    .users.filter((u) => u.role === 'admin' && u.active)
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
    }));
}

export async function getNotificationSettings(): Promise<NotificationSettingsDTO> {
  const activeAdminContacts = await getActiveAdminContacts();

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        let [row] = await db.select().from(notificationSettings).limit(1);
        if (!row) {
          [row] = await db
            .insert(notificationSettings)
            .values({
              emailEnabled: true,
              smsEnabled: true,
              customEmails: [],
              customPhones: [],
            })
            .returning();
        }
        return {
          emailEnabled: row.emailEnabled,
          smsEnabled: row.smsEnabled,
          customEmails: Array.isArray(row.customEmails) ? row.customEmails : [],
          customPhones: Array.isArray(row.customPhones) ? row.customPhones : [],
          activeAdminContacts,
          gmailConfigured: isGmailSmtpConfigured(),
          arkeselConfigured: isArkeselSmsConfigured(),
          updatedAt: row.updatedAt.toISOString(),
        };
      }
    } catch (err) {
      console.error('Failed loading notification settings:', err);
    }
  }

  const memSettings = getMemoryStore().notificationSettings;
  return {
    emailEnabled: memSettings.emailEnabled,
    smsEnabled: memSettings.smsEnabled,
    customEmails: memSettings.customEmails,
    customPhones: memSettings.customPhones,
    activeAdminContacts,
    gmailConfigured: isGmailSmtpConfigured(),
    arkeselConfigured: isArkeselSmsConfigured(),
    updatedAt: memSettings.updatedAt,
  };
}

export async function updateNotificationSettings(input: {
  emailEnabled?: boolean;
  smsEnabled?: boolean;
  customEmails?: string[];
  customPhones?: string[];
}): Promise<NotificationSettingsDTO> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        let [existing] = await db.select().from(notificationSettings).limit(1);
        if (!existing) {
          [existing] = await db
            .insert(notificationSettings)
            .values({
              emailEnabled: true,
              smsEnabled: true,
              customEmails: [],
              customPhones: [],
            })
            .returning();
        }

        const nextEmailEnabled =
          input.emailEnabled !== undefined ? input.emailEnabled : existing.emailEnabled;
        const nextSmsEnabled =
          input.smsEnabled !== undefined ? input.smsEnabled : existing.smsEnabled;
        const nextCustomEmails =
          input.customEmails !== undefined
            ? normalizeCustomEmailsList(input.customEmails)
            : Array.isArray(existing.customEmails)
              ? existing.customEmails
              : [];
        const nextCustomPhones =
          input.customPhones !== undefined
            ? normalizeCustomPhonesList(input.customPhones)
            : Array.isArray(existing.customPhones)
              ? existing.customPhones
              : [];

        await db
          .update(notificationSettings)
          .set({
            emailEnabled: nextEmailEnabled,
            smsEnabled: nextSmsEnabled,
            customEmails: nextCustomEmails,
            customPhones: nextCustomPhones,
            updatedAt: new Date(),
          })
          .where(eq(notificationSettings.id, existing.id));

        return getNotificationSettings();
      }
    } catch (err) {
      console.error('Failed updating notification settings:', err);
    }
  }

  const memSettings = getMemoryStore().notificationSettings;
  if (input.emailEnabled !== undefined) memSettings.emailEnabled = input.emailEnabled;
  if (input.smsEnabled !== undefined) memSettings.smsEnabled = input.smsEnabled;
  if (input.customEmails !== undefined) {
    memSettings.customEmails = normalizeCustomEmailsList(input.customEmails);
  }
  if (input.customPhones !== undefined) {
    memSettings.customPhones = normalizeCustomPhonesList(input.customPhones);
  }
  memSettings.updatedAt = new Date().toISOString();
  return getNotificationSettings();
}

function mapAdminAlertRecord(row: typeof adminAlerts.$inferSelect): AdminAlertDTO {
  return {
    id: row.id,
    orderId: row.orderId,
    orderNumber: row.orderNumber,
    customerName: row.customerName,
    customerPhone: row.customerPhone,
    shippingAddress: row.shippingAddress,
    totalCents: row.totalCents,
    itemsSummary: row.itemsSummary,
    emailRecipients: Array.isArray(row.emailRecipients) ? row.emailRecipients : [],
    smsRecipients: Array.isArray(row.smsRecipients) ? row.smsRecipients : [],
    emailStatus: row.emailStatus as AlertDispatchStatus,
    emailDetail: row.emailDetail,
    smsStatus: row.smsStatus as AlertDispatchStatus,
    smsDetail: row.smsDetail,
    isRead: row.isRead,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getAdminAlerts(limit = 60): Promise<{
  alerts: AdminAlertDTO[];
  unreadCount: number;
}> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const rows = await db
          .select()
          .from(adminAlerts)
          .orderBy(desc(adminAlerts.createdAt))
          .limit(limit);
        const mapped = rows.map(mapAdminAlertRecord);
        const unreadCount = mapped.filter((a) => !a.isRead).length;
        return { alerts: mapped, unreadCount };
      }
    } catch (err) {
      console.error('Failed loading admin alerts:', err);
    }
  }

  const memAlerts = getMemoryStore().adminAlerts.slice(0, limit);
  return {
    alerts: memAlerts,
    unreadCount: memAlerts.filter((a) => !a.isRead).length,
  };
}

export async function markAdminAlertsRead(alertId?: number): Promise<void> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        if (typeof alertId === 'number' && alertId > 0) {
          await db
            .update(adminAlerts)
            .set({ isRead: true })
            .where(eq(adminAlerts.id, alertId));
        } else {
          await db.update(adminAlerts).set({ isRead: true }).where(eq(adminAlerts.isRead, false));
        }
        return;
      }
    } catch (err) {
      console.error('Failed marking admin alerts read:', err);
    }
  }

  for (const alert of getMemoryStore().adminAlerts) {
    if (alertId === undefined || alert.id === alertId) {
      alert.isRead = true;
    }
  }
}

export async function triggerCodOrderAdminAlert(
  order: OrderDTO,
  isTest = false
): Promise<AdminAlertDTO> {
  const settings = await getNotificationSettings();

  const emailRecipients = Array.from(
    new Set(
      [
        ...settings.activeAdminContacts.map((a) => a.email.trim().toLowerCase()),
        ...settings.customEmails.map((e) => e.trim().toLowerCase()),
      ].filter(Boolean)
    )
  );

  const smsRecipients = Array.from(
    new Set(
      [
        ...settings.activeAdminContacts.map((a) => a.phone ?? ''),
        ...settings.customPhones,
      ]
        .map((p) => normalizeSmsRecipient(p))
        .filter((p): p is string => Boolean(p))
    )
  );

  const itemsSummary =
    order.items.length > 0
      ? order.items.map((i) => `${i.productName} (${i.shadeName}) ×${i.quantity}`).join(', ')
      : '1 item';

  const [emailResult, smsResult] = await Promise.all([
    dispatchGmailCodAlertEmail({
      enabled: settings.emailEnabled,
      recipients: emailRecipients,
      order,
      isTest,
    }),
    dispatchArkeselCodAlertSms({
      enabled: settings.smsEnabled,
      recipients: smsRecipients,
      order,
      isTest,
    }),
  ]);

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [inserted] = await db
          .insert(adminAlerts)
          .values({
            orderId: isTest ? null : order.id,
            orderNumber: order.orderNumber,
            customerName: order.customerName,
            customerPhone: order.customerPhone || 'N/A',
            shippingAddress: order.shippingAddress || 'N/A',
            totalCents: order.totalCents,
            itemsSummary,
            emailRecipients,
            smsRecipients,
            emailStatus: emailResult.status,
            emailDetail: emailResult.detail,
            smsStatus: smsResult.status,
            smsDetail: smsResult.detail,
            isRead: false,
          })
          .returning();

        return mapAdminAlertRecord(inserted);
      }
    } catch (err) {
      console.error('Failed saving admin alert record:', err);
    }
  }

  const mem = getMemoryStore();
  const alert: AdminAlertDTO = {
    id: mem.nextIds.alert++,
    orderId: isTest ? null : order.id,
    orderNumber: order.orderNumber,
    customerName: order.customerName,
    customerPhone: order.customerPhone || 'N/A',
    shippingAddress: order.shippingAddress || 'N/A',
    totalCents: order.totalCents,
    itemsSummary,
    emailRecipients,
    smsRecipients,
    emailStatus: emailResult.status,
    emailDetail: emailResult.detail,
    smsStatus: smsResult.status,
    smsDetail: smsResult.detail,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  mem.adminAlerts.unshift(alert);
  return alert;
}

// ---------------------------------------------------------------------------
// Uploaded product photos (stored in the database, served from /api/images/<id>)
// ---------------------------------------------------------------------------

declare global {
  var _beautenMemoryImages: Map<number, { contentType: string; data: Buffer }> | undefined;
}

export const MAX_UPLOAD_IMAGE_BYTES = 1_500_000;
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export async function saveProductImage(input: {
  contentType: string;
  data: Buffer;
}): Promise<{ success: boolean; url?: string; error?: string }> {
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(input.contentType)) {
    return { success: false, error: 'Photos must be JPEG, PNG or WebP.' };
  }
  if (input.data.length === 0 || input.data.length > MAX_UPLOAD_IMAGE_BYTES) {
    return { success: false, error: 'Photo is empty or larger than 1.5 MB.' };
  }
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [row] = await db
          .insert(productImages)
          .values({ contentType: input.contentType, data: input.data })
          .returning({ id: productImages.id });
        return { success: true, url: `/api/images/${row.id}` };
      }
    } catch {
      return { success: false, error: 'Could not save the photo.' };
    }
  }
  const store = (global._beautenMemoryImages ??= new Map());
  const id = store.size + 1;
  store.set(id, { contentType: input.contentType, data: input.data });
  return { success: true, url: `/api/images/${id}` };
}

export async function getProductImage(
  id: number
): Promise<{ contentType: string; data: Buffer } | null> {
  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        const [row] = await db
          .select()
          .from(productImages)
          .where(eq(productImages.id, id))
          .limit(1);
        return row ? { contentType: row.contentType, data: row.data } : null;
      }
    } catch {
      return null;
    }
  }
  return global._beautenMemoryImages?.get(id) ?? null;
}

// ---------------------------------------------------------------------------
// Spreadsheet import (all rows are saved together, or none are)
// ---------------------------------------------------------------------------

export async function applyCatalogImport(
  rows: PlannedImportRow[],
  opts: { asDraft: boolean; actor?: CatalogActor }
): Promise<{ success: boolean; error?: string }> {
  const importNote = 'Spreadsheet import';

  if (isDatabaseConfigured()) {
    try {
      const db = await ensureSeededDb();
      if (db) {
        await db.transaction(async (tx) => {
          const created = new Map<string, { id: number; name: string }>();
          const categoryRows = await tx.select().from(categories);

          for (const row of rows) {
            if (row.action === 'update_shade') {
              const [cur] = await tx
                .select({ variant: productVariants, productName: products.name })
                .from(productVariants)
                .innerJoin(products, eq(productVariants.productId, products.id))
                .where(eq(productVariants.id, row.variantId!))
                .limit(1);
              if (!cur) throw new Error(`Row ${row.rowNumber}: shade ${row.sku} no longer exists.`);
              const patch: Partial<typeof productVariants.$inferInsert> = {};
              const sh = row.shade;
              if (sh.shadeName !== undefined) patch.shadeName = sh.shadeName;
              if (sh.shadeHex !== undefined) patch.shadeHex = sh.shadeHex;
              if (sh.sizeLabel !== undefined) patch.sizeLabel = sh.sizeLabel;
              if (sh.priceCents !== undefined) patch.priceCents = sh.priceCents;
              if (sh.compareAtPriceCents !== undefined) patch.compareAtPriceCents = sh.compareAtPriceCents;
              if (sh.stock !== undefined) patch.stock = sh.stock;
              if (sh.barcode !== undefined) patch.barcode = sh.barcode;
              if (sh.imageUrl !== undefined) patch.imageUrl = cleanVariantImage(sh.imageUrl);
              if (Object.keys(patch).length === 0) continue;
              const [next] = await tx
                .update(productVariants)
                .set(patch)
                .where(eq(productVariants.id, cur.variant.id))
                .returning();
              if (sh.stock !== undefined && sh.stock !== cur.variant.stock) {
                await recordStockMovement(tx, {
                  variantId: next.id,
                  sku: next.sku,
                  productName: cur.productName,
                  shadeName: next.shadeName,
                  delta: next.stock - cur.variant.stock,
                  stockAfter: next.stock,
                  reason: 'manual',
                  note: importNote,
                  userId: opts.actor?.userId,
                  userName: opts.actor?.userName,
                });
              }
              continue;
            }

            let productId = row.productId;
            let productName = '';
            if (row.action === 'create_product' && row.product) {
              const cat = categoryRows.find((c) => c.slug === row.product!.categorySlug);
              const [prod] = await tx
                .insert(products)
                .values({
                  name: row.product.name,
                  slug: `${slugify(row.product.name)}-${Math.floor(1000 + Math.random() * 9000)}`,
                  brand: row.product.brand,
                  categoryId: cat?.id ?? null,
                  tag: cat?.name ?? 'Beauty',
                  description: row.product.description,
                  imageUrl: row.product.imageUrl,
                  galleryUrls: [row.product.imageUrl],
                  featured: false,
                  badgeText: 'New',
                  draft: opts.asDraft,
                })
                .returning({ id: products.id, name: products.name });
              created.set(row.groupKey, prod);
              productId = prod.id;
              productName = prod.name;
            } else if (productId === null) {
              const group = created.get(row.groupKey);
              if (!group) throw new Error(`Row ${row.rowNumber}: product not found.`);
              productId = group.id;
              productName = group.name;
            } else {
              const [prod] = await tx
                .select({ name: products.name })
                .from(products)
                .where(eq(products.id, productId))
                .limit(1);
              if (!prod) throw new Error(`Row ${row.rowNumber}: product no longer exists.`);
              productName = prod.name;
            }

            const sh = row.shade;
            const [variant] = await tx
              .insert(productVariants)
              .values({
                productId,
                shadeName: sh.shadeName!,
                shadeHex: sh.shadeHex!,
                sizeLabel: sh.sizeLabel!,
                priceCents: sh.priceCents!,
                compareAtPriceCents: sh.compareAtPriceCents ?? null,
                stock: sh.stock ?? 0,
                sku: row.sku,
                barcode: sh.barcode!,
                imageUrl: cleanVariantImage(sh.imageUrl),
              })
              .returning();
            await recordStockMovement(tx, {
              variantId: variant.id,
              sku: variant.sku,
              productName,
              shadeName: variant.shadeName,
              delta: variant.stock,
              stockAfter: variant.stock,
              reason: 'created',
              note: importNote,
              userId: opts.actor?.userId,
              userName: opts.actor?.userName,
            });
          }
        });
        return { success: true };
      }
    } catch (err) {
      return {
        success: false,
        error: err instanceof Error && err.message ? err.message : 'Import failed. Nothing was saved.',
      };
    }
  }

  const mem = getMemoryStore();
  const created = new Map<string, CatalogProduct>();
  for (const row of rows) {
    if (row.action === 'update_shade') {
      const v = mem.products.flatMap((p) => p.variants).find((x) => x.id === row.variantId);
      if (!v) return { success: false, error: `Row ${row.rowNumber}: shade ${row.sku} no longer exists.` };
      const sh = row.shade;
      if (sh.shadeName !== undefined) v.shadeName = sh.shadeName;
      if (sh.shadeHex !== undefined) v.shadeHex = sh.shadeHex;
      if (sh.sizeLabel !== undefined) v.sizeLabel = sh.sizeLabel;
      if (sh.priceCents !== undefined) v.priceCents = sh.priceCents;
      if (sh.compareAtPriceCents !== undefined) v.compareAtPriceCents = sh.compareAtPriceCents;
      if (sh.stock !== undefined) v.stock = sh.stock;
      if (sh.barcode !== undefined) v.barcode = sh.barcode;
      if (sh.imageUrl !== undefined) v.imageUrl = cleanVariantImage(sh.imageUrl);
      continue;
    }
    let prod: CatalogProduct | undefined;
    if (row.action === 'create_product' && row.product) {
      const cat = mem.categories.find((c) => c.slug === row.product!.categorySlug);
      prod = {
        id: mem.nextIds.product++,
        name: row.product.name,
        slug: `${slugify(row.product.name)}-${Math.floor(1000 + Math.random() * 9000)}`,
        brand: row.product.brand,
        categoryId: cat?.id ?? null,
        categoryName: cat?.name ?? 'Beauty',
        categorySlug: row.product.categorySlug,
        collectionSlug: 'glow-beyond-beauty',
        genderTarget: 'all',
        tag: cat?.name ?? 'Beauty',
        badgeText: 'New',
        description: row.product.description,
        ingredients: '',
        rating: 5.0,
        reviewCount: 0,
        featured: false,
        trending: false,
        bestSelling: false,
        active: true,
        draft: opts.asDraft,
        imageUrl: row.product.imageUrl,
        galleryUrls: [row.product.imageUrl],
        variants: [],
      };
      mem.products.unshift(prod);
      created.set(row.groupKey, prod);
    } else if (row.productId !== null) {
      prod = mem.products.find((p) => p.id === row.productId);
    } else {
      prod = created.get(row.groupKey);
    }
    if (!prod) return { success: false, error: `Row ${row.rowNumber}: product not found.` };
    const sh = row.shade;
    prod.variants.push({
      id: mem.nextIds.variant++,
      productId: prod.id,
      shadeName: sh.shadeName!,
      shadeHex: sh.shadeHex!,
      sizeLabel: sh.sizeLabel!,
      priceCents: sh.priceCents!,
      compareAtPriceCents: sh.compareAtPriceCents ?? null,
      stock: sh.stock ?? 0,
      sku: row.sku,
      barcode: sh.barcode!,
      imageUrl: cleanVariantImage(sh.imageUrl),
    });
  }
  return { success: true };
}
