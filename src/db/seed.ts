import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { eq } from 'drizzle-orm';
import { getDb, getPgPool, isDatabaseConfigured } from './index';
import {
  categories,
  collections,
  products,
  productVariants,
  promoCodes,
  reviews,
} from './schema';
import {
  SEED_CATEGORIES,
  SEED_COLLECTIONS,
  SEED_PRODUCTS,
  SEED_PROMO_CODES,
  SEED_REVIEWS,
} from '../data/catalog';

export async function ensureDatabaseSchema(): Promise<void> {
  const pool = getPgPool();
  if (!pool) return;

  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      phone TEXT,
      role TEXT NOT NULL DEFAULT 'customer',
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS categories (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      subtitle TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS collections (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL DEFAULT 'BeauTen',
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      collection_id INTEGER REFERENCES collections(id) ON DELETE SET NULL,
      gender_target TEXT NOT NULL DEFAULT 'all',
      tag TEXT NOT NULL DEFAULT 'Beauty',
      badge_text TEXT,
      description TEXT NOT NULL,
      ingredients TEXT NOT NULL DEFAULT '',
      rating REAL NOT NULL DEFAULT 5.0,
      review_count INTEGER NOT NULL DEFAULT 0,
      featured BOOLEAN NOT NULL DEFAULT FALSE,
      trending BOOLEAN NOT NULL DEFAULT FALSE,
      best_selling BOOLEAN NOT NULL DEFAULT FALSE,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      image_url TEXT NOT NULL,
      gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS product_variants (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      shade_name TEXT NOT NULL,
      shade_hex TEXT NOT NULL DEFAULT '#EE2D7A',
      size_label TEXT NOT NULL DEFAULT 'Standard',
      price_cents INTEGER NOT NULL,
      compare_at_price_cents INTEGER,
      stock INTEGER NOT NULL DEFAULT 0,
      sku TEXT NOT NULL UNIQUE,
      barcode TEXT NOT NULL,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS product_variants_barcode_idx ON product_variants (barcode);

    CREATE TABLE IF NOT EXISTS orders (
      id SERIAL PRIMARY KEY,
      order_number TEXT NOT NULL UNIQUE,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      cashier_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      channel TEXT NOT NULL DEFAULT 'online',
      status TEXT NOT NULL DEFAULT 'pending',
      payment_method TEXT NOT NULL DEFAULT 'card',
      payment_status TEXT NOT NULL DEFAULT 'pending',
      customer_name TEXT NOT NULL DEFAULT 'Walk-in Customer',
      customer_email TEXT,
      customer_phone TEXT,
      shipping_address TEXT,
      notes TEXT,
      promo_code TEXT,
      subtotal_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      shipping_cents INTEGER NOT NULL DEFAULT 0,
      total_cents INTEGER NOT NULL,
      amount_tendered_cents INTEGER NOT NULL DEFAULT 0,
      change_due_cents INTEGER NOT NULL DEFAULT 0,
      payment_reference TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      shade_name TEXT NOT NULL,
      sku TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price_cents INTEGER NOT NULL,
      discount_cents INTEGER NOT NULL DEFAULT 0,
      line_total_cents INTEGER NOT NULL
    );

    CREATE TABLE IF NOT EXISTS promo_codes (
      id SERIAL PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      discount_type TEXT NOT NULL,
      discount_value INTEGER NOT NULL,
      min_subtotal_cents INTEGER NOT NULL DEFAULT 0,
      active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS reviews (
      id SERIAL PRIMARY KEY,
      product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_email TEXT,
      rating INTEGER NOT NULL DEFAULT 5,
      title TEXT NOT NULL DEFAULT 'Verified Review',
      comment TEXT NOT NULL,
      avatar_url TEXT NOT NULL DEFAULT '/assets/imgs/inner/product-details/image-1.png',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE products ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_name TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS courier_phone TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS estimated_delivery TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_note TEXT;
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS tracking_updated_at TIMESTAMP;

    CREATE TABLE IF NOT EXISTS order_tracking_events (
      id SERIAL PRIMARY KEY,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      title TEXT NOT NULL,
      note TEXT,
      courier_name TEXT,
      courier_phone TEXT,
      estimated_delivery TEXT,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS order_tracking_events_order_id_idx ON order_tracking_events (order_id);

    CREATE TABLE IF NOT EXISTS notification_settings (
      id SERIAL PRIMARY KEY,
      email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      sms_enabled BOOLEAN NOT NULL DEFAULT TRUE,
      custom_emails JSONB NOT NULL DEFAULT '[]'::jsonb,
      custom_phones JSONB NOT NULL DEFAULT '[]'::jsonb,
      updated_at TIMESTAMP NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS admin_alerts (
      id SERIAL PRIMARY KEY,
      order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
      order_number TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      shipping_address TEXT NOT NULL,
      total_cents INTEGER NOT NULL,
      items_summary TEXT NOT NULL,
      email_recipients JSONB NOT NULL DEFAULT '[]'::jsonb,
      sms_recipients JSONB NOT NULL DEFAULT '[]'::jsonb,
      email_status TEXT NOT NULL DEFAULT 'not_configured',
      email_detail TEXT NOT NULL DEFAULT '',
      sms_status TEXT NOT NULL DEFAULT 'not_configured',
      sms_detail TEXT NOT NULL DEFAULT '',
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);
}

export async function seedDatabase(): Promise<{ seeded: boolean; reason?: string }> {
  if (!isDatabaseConfigured()) {
    return { seeded: false, reason: 'DATABASE_URL not configured' };
  }

  await ensureDatabaseSchema();

  const db = getDb();
  if (!db) {
    return { seeded: false, reason: 'Database client unavailable' };
  }

  const existingProducts = await db.select({ id: products.id }).from(products).limit(1);
  if (existingProducts.length > 0) {
    return { seeded: false, reason: 'Already seeded' };
  }

  const categoryIdMap = new Map<string, number>();
  for (const cat of SEED_CATEGORIES) {
    const [inserted] = await db
      .insert(categories)
      .values({
        name: cat.name,
        slug: cat.slug,
        subtitle: cat.subtitle,
        description: cat.description,
        imageUrl: cat.imageUrl,
      })
      .onConflictDoNothing({ target: categories.slug })
      .returning();

    if (inserted) {
      categoryIdMap.set(cat.slug, inserted.id);
    } else {
      const [found] = await db
        .select()
        .from(categories)
        .where(eq(categories.slug, cat.slug))
        .limit(1);
      if (found) categoryIdMap.set(cat.slug, found.id);
    }
  }

  const collectionIdMap = new Map<string, number>();
  for (const col of SEED_COLLECTIONS) {
    const [inserted] = await db
      .insert(collections)
      .values({
        name: col.name,
        slug: col.slug,
        description: col.description,
      })
      .onConflictDoNothing({ target: collections.slug })
      .returning();

    if (inserted) {
      collectionIdMap.set(col.slug, inserted.id);
    } else {
      const [found] = await db
        .select()
        .from(collections)
        .where(eq(collections.slug, col.slug))
        .limit(1);
      if (found) collectionIdMap.set(col.slug, found.id);
    }
  }

  const productIdMap = new Map<string, number>();
  for (const prod of SEED_PRODUCTS) {
    const [inserted] = await db
      .insert(products)
      .values({
        name: prod.name,
        slug: prod.slug,
        brand: prod.brand,
        categoryId: categoryIdMap.get(prod.categorySlug) ?? null,
        collectionId: collectionIdMap.get(prod.collectionSlug) ?? null,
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
        imageUrl: prod.imageUrl,
        galleryUrls: prod.galleryUrls,
      })
      .onConflictDoNothing({ target: products.slug })
      .returning();

    const productId =
      inserted?.id ??
      (
        await db
          .select({ id: products.id })
          .from(products)
          .where(eq(products.slug, prod.slug))
          .limit(1)
      )[0]?.id;

    if (!productId) continue;
    productIdMap.set(prod.slug, productId);

    for (const v of prod.variants) {
      await db
        .insert(productVariants)
        .values({
          productId,
          shadeName: v.shadeName,
          shadeHex: v.shadeHex,
          sizeLabel: v.sizeLabel,
          priceCents: v.priceCents,
          compareAtPriceCents: v.compareAtPriceCents,
          stock: v.stock,
          sku: v.sku,
          barcode: v.barcode,
        })
        .onConflictDoNothing({ target: productVariants.sku });
    }
  }

  for (const promo of SEED_PROMO_CODES) {
    await db
      .insert(promoCodes)
      .values({
        code: promo.code,
        discountType: promo.discountType,
        discountValue: promo.discountValue,
        minSubtotalCents: promo.minSubtotalCents,
        active: promo.active,
      })
      .onConflictDoNothing({ target: promoCodes.code });
  }

  for (const rev of SEED_REVIEWS) {
    const productId = productIdMap.get(rev.productSlug);
    if (!productId) continue;
    await db.insert(reviews).values({
      productId,
      authorName: rev.authorName,
      rating: rev.rating,
      title: rev.title,
      comment: rev.comment,
      avatarUrl: rev.avatarUrl,
    });
  }

  return { seeded: true };
}

if (typeof process !== 'undefined' && process.argv[1]?.includes('seed')) {
  seedDatabase()
    .then((res) => {
      console.log('Seed result:', res);
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
