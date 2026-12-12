import * as dotenv from 'dotenv';
dotenv.config({ path: '.env.local' });
dotenv.config();
import { eq } from 'drizzle-orm';
import { getDb, getPgPool, isDatabaseConfigured } from './index';
import { runMigrations } from './migrations';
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
  await runMigrations(pool);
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
