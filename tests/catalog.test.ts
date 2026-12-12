import { beforeEach, describe, expect, it } from 'vitest';
import {
  addVariantToProduct,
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
