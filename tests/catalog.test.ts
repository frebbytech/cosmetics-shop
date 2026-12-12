import { beforeEach, describe, expect, it } from 'vitest';
import { planCatalogImport } from '@/lib/catalog-import';
import {
  addVariantToProduct,
  applyCatalogImport,
  createOnlineOrder,
  createPosSale,
  deleteVariantByAdmin,
  getCatalogData,
  updateOrderDeliveryTracking,
  updateVariantByAdmin,
} from '@/lib/store-repo';

// These run against the in-memory store (no DATABASE_URL), which mirrors the database rules.
const shade = {
  shadeName: 'Berry',
  shadeHex: '#990033',
  sizeLabel: '30ml',
  priceCents: 4500,
  compareAtPriceCents: null,
  stock: 10,
  sku: 'TEST-BERRY-30',
  barcode: '9990001112223',
  imageUrl: null,
};

async function firstProduct() {
  const { products } = await getCatalogData({ includeInactive: true });
  return products[0];
}

describe('shade management (in-memory store)', () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    globalThis._beautenMemoryStore = undefined;
  });

  it('adds a second shade with its own size, price and photo', async () => {
    const product = await firstProduct();
    const countBefore = product.variants.length;
    const res = await addVariantToProduct({
      productId: product.id,
      ...shade,
      imageUrl: 'https://example.com/berry.jpg',
    });
    expect(res.success).toBe(true);
    const after = (await getCatalogData({ includeInactive: true })).products.find(
      (p) => p.id === product.id
    )!;
    expect(after.variants).toHaveLength(countBefore + 1);
    const added = after.variants.at(-1)!;
    expect(added.sizeLabel).toBe('30ml');
    expect(added.imageUrl).toBe('https://example.com/berry.jpg');
  });

  it('rejects duplicate SKU and barcode', async () => {
    const product = await firstProduct();
    await addVariantToProduct({ productId: product.id, ...shade });
    const dupSku = await addVariantToProduct({ productId: product.id, ...shade, barcode: '1112223334445' });
    expect(dupSku.success).toBe(false);
    const dupBarcode = await addVariantToProduct({ productId: product.id, ...shade, sku: 'OTHER-SKU' });
    expect(dupBarcode.success).toBe(false);
  });

  it('edits shade details and clears the photo back to the product default', async () => {
    const product = await firstProduct();
    const v = product.variants[0];
    const res = await updateVariantByAdmin({
      variantId: v.id,
      shadeName: 'Renamed',
      priceCents: 9900,
      stock: 3,
      imageUrl: 'https://example.com/x.jpg',
    });
    expect(res.variant).toMatchObject({ shadeName: 'Renamed', priceCents: 9900, stock: 3 });
    const cleared = await updateVariantByAdmin({ variantId: v.id, imageUrl: '' });
    expect(cleared.variant?.imageUrl).toBeNull();
  });

  it('never deletes the last shade of a product', async () => {
    const product = await firstProduct();
    const added = await addVariantToProduct({ productId: product.id, ...shade });
    expect((await deleteVariantByAdmin(added.variant!.id)).success).toBe(true);
    const others = product.variants.slice(1);
    for (const o of others) await deleteVariantByAdmin(o.id);
    const last = (await firstProduct()).variants[0];
    expect((await deleteVariantByAdmin(last.id)).success).toBe(false);
  });
});

describe('restock on cancel (in-memory store)', () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    globalThis._beautenMemoryStore = undefined;
  });

  it('puts stock back for a cancelled Cash on Delivery order and blocks reopening', async () => {
    const v = (await firstProduct()).variants[0];
    const before = v.stock;
    const order = await createOnlineOrder({
      customerName: 'Test',
      customerEmail: 't@example.com',
      customerPhone: '0200000000',
      shippingAddress: 'Accra',
      paymentMethod: 'cash',
      reserveStockNow: true,
      items: [{ variantId: v.id, quantity: 2 }],
    });
    expect(order.success).toBe(true);
    expect((await firstProduct()).variants[0].stock).toBe(before - 2);

    const cancelled = await updateOrderDeliveryTracking({ orderId: order.order!.id, status: 'cancelled' });
    expect(cancelled.success).toBe(true);
    expect((await firstProduct()).variants[0].stock).toBe(before);

    const again = await updateOrderDeliveryTracking({ orderId: order.order!.id, status: 'processing' });
    expect(again.success).toBe(false);
    expect((await firstProduct()).variants[0].stock).toBe(before);
  });

  it('puts stock back for a cancelled POS sale', async () => {
    const v = (await firstProduct()).variants[0];
    const before = v.stock;
    const sale = await createPosSale({
      cashierId: 0,
      cashierName: 'Till',
      customerName: '',
      paymentMethod: 'cash',
      amountTenderedCents: 10_000_000,
      cartDiscountType: 'fixed',
      cartDiscountValue: 0,
      items: [{ variantId: v.id, quantity: 1 }],
    });
    expect(sale.success).toBe(true);
    await updateOrderDeliveryTracking({ orderId: sale.order!.id, status: 'cancelled' });
    expect((await firstProduct()).variants[0].stock).toBe(before);
  });
});

describe('spreadsheet import plan (in-memory store)', () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    globalThis._beautenMemoryStore = undefined;
  });

  const row = (n: number, raw: Record<string, string>) => ({ rowNumber: n, raw });

  it('groups rows of the same product into one product with several shades', async () => {
    const catalog = await getCatalogData({ includeInactive: true });
    const plan = planCatalogImport(
      [
        row(2, { name: 'Import Lip', brand: 'BeauTen', shadeName: 'Red', price: '50', sku: 'IMP-1', stock: '5' }),
        row(3, { name: 'Import Lip', brand: 'BeauTen', shadeName: 'Pink', price: '52', sku: 'IMP-2', stock: '7' }),
      ],
      catalog
    );
    expect(plan.errors).toEqual([]);
    expect(plan.summary).toMatchObject({ newProducts: 1, newShades: 2, updatedShades: 0 });

    const res = await applyCatalogImport(plan.rows, { asDraft: true });
    expect(res.success).toBe(true);
    const after = (await getCatalogData({ includeInactive: true })).products.find((p) => p.name === 'Import Lip')!;
    expect(after.variants.map((v) => v.sku).sort()).toEqual(['IMP-1', 'IMP-2']);
    expect(after.draft).toBe(true);
    expect(after.featured).toBe(false);
    // Drafts stay out of the public shop.
    const publicProducts = (await getCatalogData()).products;
    expect(publicProducts.some((p) => p.name === 'Import Lip')).toBe(false);
  });

  it('updates an existing SKU, keeping blank cells, and attaches new shades to existing products', async () => {
    const catalog = await getCatalogData({ includeInactive: true });
    const product = catalog.products[0];
    const v = product.variants[0];
    const plan = planCatalogImport(
      [
        row(2, { sku: v.sku, price: '99.00', stock: '4' }),
        row(3, { name: product.name, brand: product.brand, shadeName: 'Brand New Tone', price: '40', sku: 'IMP-NEW' }),
      ],
      catalog
    );
    expect(plan.errors).toEqual([]);
    expect(plan.summary).toMatchObject({ newProducts: 0, newShades: 1, updatedShades: 1 });
    const shadeName = v.shadeName;
    await applyCatalogImport(plan.rows, { asDraft: false });
    const after = (await getCatalogData({ includeInactive: true })).products.find((p) => p.id === product.id)!;
    const updated = after.variants.find((x) => x.sku === v.sku)!;
    expect(updated).toMatchObject({ priceCents: 9900, stock: 4, shadeName });
    expect(after.variants.some((x) => x.sku === 'IMP-NEW')).toBe(true);
  });

  it('reports bad rows and duplicate SKUs/barcodes/shades without saving anything', async () => {
    const catalog = await getCatalogData({ includeInactive: true });
    const existing = catalog.products[0].variants[0];
    const plan = planCatalogImport(
      [
        row(2, { name: 'X Product', price: '50', sku: 'DUP-1', shadeName: 'A' }),
        row(3, { name: 'X Product', price: '50', sku: 'DUP-1', shadeName: 'B' }),
        row(4, { name: 'Y Product', price: '0.50', sku: 'LOW-1' }),
        row(5, { name: 'Z Product', price: '50', sku: 'BAR-1', barcode: existing.barcode }),
        row(6, { name: 'W Product', price: '50', sku: 'WW-1', shadeName: 'Same' }),
        row(7, { name: 'W Product', price: '50', sku: 'WW-2', shadeName: 'same' }),
        row(8, { name: 'V Product', price: '50', sku: 'VV-1', categorySlug: 'nope' }),
      ],
      catalog
    );
    expect(plan.errors.map((e) => e.row)).toEqual([3, 4, 5, 7, 8]);
    expect(plan.rows.map((r) => r.sku)).toEqual(['DUP-1', 'WW-1']);
  });
});
