import { relations } from 'drizzle-orm';
import {
  boolean,
  customType,
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType() {
    return 'bytea';
  },
});

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  role: text('role').$type<'customer' | 'cashier' | 'admin'>().notNull().default('customer'),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  subtitle: text('subtitle').notNull().default(''),
  description: text('description').notNull().default(''),
  imageUrl: text('image_url').notNull(),
});

export const collections = pgTable('collections', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description').notNull().default(''),
});

export const products = pgTable('products', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  brand: text('brand').notNull().default('BeauTen'),
  categoryId: integer('category_id')
    .references(() => categories.id, { onDelete: 'set null' }),
  collectionId: integer('collection_id')
    .references(() => collections.id, { onDelete: 'set null' }),
  genderTarget: text('gender_target').$type<'all' | 'women' | 'men'>().notNull().default('all'),
  tag: text('tag').notNull().default('Beauty'),
  badgeText: text('badge_text'),
  description: text('description').notNull(),
  ingredients: text('ingredients').notNull().default(''),
  rating: real('rating').notNull().default(5.0),
  reviewCount: integer('review_count').notNull().default(0),
  featured: boolean('featured').notNull().default(false),
  trending: boolean('trending').notNull().default(false),
  bestSelling: boolean('best_selling').notNull().default(false),
  active: boolean('active').notNull().default(true),
  // Drafts are saved but hidden from the shop and POS until published.
  draft: boolean('draft').notNull().default(false),
  imageUrl: text('image_url').notNull(),
  galleryUrls: jsonb('gallery_urls').$type<string[]>().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const productVariants = pgTable(
  'product_variants',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    shadeName: text('shade_name').notNull(),
    shadeHex: text('shade_hex').notNull().default('#EE2D7A'),
    sizeLabel: text('size_label').notNull().default('Standard'),
    priceCents: integer('price_cents').notNull(),
    compareAtPriceCents: integer('compare_at_price_cents'),
    stock: integer('stock').notNull().default(0),
    sku: text('sku').notNull().unique(),
    barcode: text('barcode').notNull(),
    // Optional photo for this shade. When empty the storefront uses the product's main photo.
    imageUrl: text('image_url'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('product_variants_barcode_idx').on(table.barcode)]
);

export const productImages = pgTable('product_images', {
  id: serial('id').primaryKey(),
  contentType: text('content_type').notNull(),
  data: bytea('data').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const stockMovements = pgTable(
  'stock_movements',
  {
    id: serial('id').primaryKey(),
    variantId: integer('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    // Kept so history stays readable if the shade is later deleted.
    sku: text('sku').notNull().default(''),
    productName: text('product_name').notNull().default(''),
    shadeName: text('shade_name').notNull().default(''),
    delta: integer('delta').notNull(),
    stockAfter: integer('stock_after').notNull(),
    reason: text('reason')
      .$type<'sale' | 'restock_cancel' | 'manual' | 'created' | 'deleted'>()
      .notNull(),
    note: text('note'),
    userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
    userName: text('user_name'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('stock_movements_variant_idx').on(table.variantId, table.createdAt)]
);

export const orders = pgTable('orders', {
  id: serial('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  cashierId: integer('cashier_id').references(() => users.id, { onDelete: 'set null' }),
  channel: text('channel').$type<'online' | 'pos'>().notNull().default('online'),
  status: text('status')
    .$type<'pending' | 'paid' | 'processing' | 'shipped' | 'completed' | 'cancelled'>()
    .notNull()
    .default('pending'),
  paymentMethod: text('payment_method')
    .$type<'cash' | 'momo' | 'card' | 'split'>()
    .notNull()
    .default('card'),
  paymentStatus: text('payment_status')
    .$type<'pending' | 'paid' | 'failed'>()
    .notNull()
    .default('pending'),
  customerName: text('customer_name').notNull().default('Walk-in Customer'),
  customerEmail: text('customer_email'),
  customerPhone: text('customer_phone'),
  shippingAddress: text('shipping_address'),
  notes: text('notes'),
  promoCode: text('promo_code'),
  subtotalCents: integer('subtotal_cents').notNull(),
  discountCents: integer('discount_cents').notNull().default(0),
  shippingCents: integer('shipping_cents').notNull().default(0),
  totalCents: integer('total_cents').notNull(),
  amountTenderedCents: integer('amount_tendered_cents').notNull().default(0),
  changeDueCents: integer('change_due_cents').notNull().default(0),
  paymentReference: text('payment_reference'),
  courierName: text('courier_name'),
  courierPhone: text('courier_phone'),
  estimatedDelivery: text('estimated_delivery'),
  trackingNote: text('tracking_note'),
  trackingUpdatedAt: timestamp('tracking_updated_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderTrackingEvents = pgTable('order_tracking_events', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  status: text('status')
    .$type<'pending' | 'paid' | 'processing' | 'shipped' | 'completed' | 'cancelled'>()
    .notNull(),
  title: text('title').notNull(),
  note: text('note'),
  courierName: text('courier_name'),
  courierPhone: text('courier_phone'),
  estimatedDelivery: text('estimated_delivery'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const orderItems = pgTable('order_items', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id')
    .references(() => orders.id, { onDelete: 'cascade' })
    .notNull(),
  variantId: integer('variant_id')
    .references(() => productVariants.id, { onDelete: 'set null' }),
  productName: text('product_name').notNull(),
  shadeName: text('shade_name').notNull(),
  sku: text('sku').notNull(),
  quantity: integer('quantity').notNull(),
  unitPriceCents: integer('unit_price_cents').notNull(),
  discountCents: integer('discount_cents').notNull().default(0),
  lineTotalCents: integer('line_total_cents').notNull(),
});

export const promoCodes = pgTable('promo_codes', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  discountType: text('discount_type').$type<'percentage' | 'fixed'>().notNull(),
  discountValue: integer('discount_value').notNull(),
  minSubtotalCents: integer('min_subtotal_cents').notNull().default(0),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const reviews = pgTable('reviews', {
  id: serial('id').primaryKey(),
  productId: integer('product_id')
    .references(() => products.id, { onDelete: 'cascade' })
    .notNull(),
  authorName: text('author_name').notNull(),
  authorEmail: text('author_email'),
  rating: integer('rating').notNull().default(5),
  title: text('title').notNull().default('Verified Review'),
  comment: text('comment').notNull(),
  avatarUrl: text('avatar_url').notNull().default('/assets/imgs/inner/product-details/image-1.png'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notificationSettings = pgTable('notification_settings', {
  id: serial('id').primaryKey(),
  emailEnabled: boolean('email_enabled').notNull().default(true),
  smsEnabled: boolean('sms_enabled').notNull().default(true),
  customEmails: jsonb('custom_emails').$type<string[]>().notNull().default([]),
  customPhones: jsonb('custom_phones').$type<string[]>().notNull().default([]),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const adminAlerts = pgTable('admin_alerts', {
  id: serial('id').primaryKey(),
  orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
  orderNumber: text('order_number').notNull(),
  customerName: text('customer_name').notNull(),
  customerPhone: text('customer_phone').notNull(),
  shippingAddress: text('shipping_address').notNull(),
  totalCents: integer('total_cents').notNull(),
  itemsSummary: text('items_summary').notNull(),
  emailRecipients: jsonb('email_recipients').$type<string[]>().notNull().default([]),
  smsRecipients: jsonb('sms_recipients').$type<string[]>().notNull().default([]),
  emailStatus: text('email_status').notNull().default('not_configured'),
  emailDetail: text('email_detail').notNull().default(''),
  smsStatus: text('sms_status').notNull().default('not_configured'),
  smsDetail: text('sms_detail').notNull().default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const collectionsRelations = relations(collections, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, {
    fields: [products.categoryId],
    references: [categories.id],
  }),
  collection: one(collections, {
    fields: [products.collectionId],
    references: [collections.id],
  }),
  variants: many(productVariants),
  reviews: many(reviews),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, {
    fields: [productVariants.productId],
    references: [products.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(users, {
    fields: [orders.userId],
    references: [users.id],
  }),
  cashier: one(users, {
    fields: [orders.cashierId],
    references: [users.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  variant: one(productVariants, {
    fields: [orderItems.variantId],
    references: [productVariants.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  product: one(products, {
    fields: [reviews.productId],
    references: [products.id],
  }),
}));

export type UserRecord = typeof users.$inferSelect;
export type CategoryRecord = typeof categories.$inferSelect;
export type CollectionRecord = typeof collections.$inferSelect;
export type ProductRecord = typeof products.$inferSelect;
export type VariantRecord = typeof productVariants.$inferSelect;
export type OrderRecord = typeof orders.$inferSelect;
export type OrderItemRecord = typeof orderItems.$inferSelect;
export type PromoCodeRecord = typeof promoCodes.$inferSelect;
export type ReviewRecord = typeof reviews.$inferSelect;
export type NotificationSettingsRecord = typeof notificationSettings.$inferSelect;
export type AdminAlertRecord = typeof adminAlerts.$inferSelect;
