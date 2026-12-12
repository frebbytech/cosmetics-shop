import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Runs only when TEST_DATABASE_URL points at a throwaway Postgres (CI provides one).
const url = process.env.TEST_DATABASE_URL;

describe.skipIf(!url)('database', () => {
  let pool: import('pg').Pool;

  beforeAll(async () => {
    process.env.DATABASE_URL = url;
    const { getPgPool } = await import('@/db/index');
    pool = getPgPool()!;
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  });

  afterAll(async () => {
    await pool?.end();
  });

  it('applies all migrations once and is idempotent', async () => {
    const { runMigrations, MIGRATIONS } = await import('@/db/migrations');
    const first = await runMigrations(pool);
    expect(first).toEqual(MIGRATIONS.map((m) => m.name));
    const second = await runMigrations(pool);
    expect(second).toEqual([]);

    const { rows } = await pool.query(
      `SELECT count(*)::int AS n FROM pg_tables WHERE schemaname = 'public' AND rowsecurity = false`
    );
    expect(rows[0].n).toBe(0);
  });

  it('adds shades, logs stock history and restocks cancelled orders', async () => {
    const { seedDatabase } = await import('@/db/seed');
    await seedDatabase();
    const repo = await import('@/lib/store-repo');
    const { products } = await repo.getCatalogData({ includeInactive: true });
    const product = products[0];
    const actor = { userId: 0, userName: 'Test Admin' };

    const added = await repo.addVariantToProduct(
      {
        productId: product.id,
        shadeName: 'DB Berry',
        shadeHex: '#990033',
        sizeLabel: '50ml',
        priceCents: 5000,
        compareAtPriceCents: 6500,
        stock: 8,
        sku: 'DB-BERRY-50',
        barcode: '5550001112223',
        imageUrl: 'https://example.com/berry.jpg',
      },
      actor
    );
    expect(added.success).toBe(true);
    const variantId = added.variant!.id;
    expect(added.variant!.imageUrl).toBe('https://example.com/berry.jpg');

    const dup = await repo.updateVariantByAdmin({ variantId, sku: product.variants[0].sku });
    expect(dup.success).toBe(false);

    const edited = await repo.updateVariantByAdmin(
      { variantId, stock: 12, stockNote: 'Delivery', imageUrl: '' },
      actor
    );
    expect(edited.variant).toMatchObject({ stock: 12, imageUrl: null });

    const order = await repo.createOnlineOrder({
      customerName: 'DB Test',
      customerEmail: 'db@example.com',
      customerPhone: '0200000000',
      shippingAddress: 'Accra',
      paymentMethod: 'cash',
      reserveStockNow: true,
      items: [{ variantId, quantity: 5 }],
    });
    expect(order.success).toBe(true);
    const stockOf = async () =>
      (await pool.query('SELECT stock FROM product_variants WHERE id = $1', [variantId])).rows[0].stock;
    expect(await stockOf()).toBe(7);

    const cancelled = await repo.updateOrderDeliveryTracking({
      orderId: order.order!.id,
      status: 'cancelled',
    });
    expect(cancelled.success).toBe(true);
    expect(await stockOf()).toBe(12);
    const reopened = await repo.updateOrderDeliveryTracking({
      orderId: order.order!.id,
      status: 'processing',
    });
    expect(reopened.success).toBe(false);

    const history = await repo.getStockHistory({ variantId });
    expect(history.map((h) => h.reason)).toEqual(['restock_cancel', 'sale', 'manual', 'created']);
    expect(history.map((h) => h.delta)).toEqual([5, -5, 4, 8]);

    expect((await repo.deleteVariantByAdmin(variantId, actor)).success).toBe(true);
    const kept = await pool.query("SELECT count(*)::int AS n FROM stock_movements WHERE reason = 'deleted'");
    expect(kept.rows[0].n).toBe(1);
  });

  it('imports a grouped spreadsheet all-or-nothing, hides drafts and stores uploaded photos', async () => {
    const repo = await import('@/lib/store-repo');
    const { planCatalogImport } = await import('@/lib/catalog-import');
    const catalog = await repo.getCatalogData({ includeInactive: true });
    const plan = planCatalogImport(
      [
        { rowNumber: 2, raw: { name: 'DB Import Gloss', shadeName: 'Clear', price: '30', sku: 'DBI-1', stock: '4' } },
        { rowNumber: 3, raw: { name: 'DB Import Gloss', shadeName: 'Pink', price: '31', sku: 'DBI-2', stock: '6' } },
      ],
      catalog
    );
    expect(plan.errors).toEqual([]);
    expect((await repo.applyCatalogImport(plan.rows, { asDraft: true })).success).toBe(true);

    const all = await repo.getCatalogData({ includeInactive: true });
    const imported = all.products.find((p) => p.name === 'DB Import Gloss')!;
    expect(imported.variants).toHaveLength(2);
    expect(imported.draft).toBe(true);
    expect((await repo.getCatalogData()).products.some((p) => p.id === imported.id)).toBe(false);

    // Publishing makes it visible.
    expect((await repo.updateProductByAdmin({ productId: imported.id, draft: false })).success).toBe(true);
    expect((await repo.getCatalogData()).products.some((p) => p.id === imported.id)).toBe(true);

    // A second run updates by SKU instead of duplicating.
    const again = planCatalogImport(
      [{ rowNumber: 2, raw: { sku: 'DBI-1', stock: '10' } }],
      await repo.getCatalogData({ includeInactive: true })
    );
    expect(again.summary.updatedShades).toBe(1);
    await repo.applyCatalogImport(again.rows, { asDraft: true });
    const { rows } = await pool.query("SELECT stock FROM product_variants WHERE sku = 'DBI-1'");
    expect(rows[0].stock).toBe(10);

    const saved = await repo.saveProductImage({ contentType: 'image/jpeg', data: Buffer.from([1, 2, 3]) });
    expect(saved.success).toBe(true);
    const id = Number(saved.url!.split('/').pop());
    const img = await repo.getProductImage(id);
    expect(img?.data.length).toBe(3);
    expect(img?.contentType).toBe('image/jpeg');
  });

  it('shares rate-limit counters through Postgres', async () => {
    const { checkRateLimit } = await import('@/lib/rate-limit');
    const key = `db-test:${Math.random()}`;
    const opts = { key, limit: 2, windowMs: 60_000 };
    expect((await checkRateLimit(opts)).allowed).toBe(true);
    expect((await checkRateLimit(opts)).allowed).toBe(true);
    // Wipe the in-memory fallback to prove the block comes from the database.
    globalThis._beautenRateLimitStore = new Map();
    const blocked = await checkRateLimit(opts);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
  });

  it('applies role changes and deactivation to existing sign-ins straight away', async () => {
    const repo = await import('@/lib/store-repo');
    const { refreshSessionFromDatabase } = await import('@/lib/auth');
    const created = await repo.registerUserAccount({
      email: `staff-${Date.now()}@example.com`,
      password: 'secret123',
      name: 'Shift Staff',
      role: 'cashier',
    });
    expect(created.success).toBe(true);
    const id = created.user!.id;
    // Token still says admin, as if it was issued before a demotion.
    const stale = { userId: id, email: created.user!.email, name: 'Shift Staff', role: 'admin' as const, exp: Date.now() + 60_000 };
    expect((await refreshSessionFromDatabase(stale))?.role).toBe('cashier');

    await pool.query('UPDATE users SET active = false WHERE id = $1', [id]);
    expect(await refreshSessionFromDatabase(stale)).toBeNull();
  });
});
