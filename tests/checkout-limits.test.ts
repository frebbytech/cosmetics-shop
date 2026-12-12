import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { getCatalogData } from '@/lib/store-repo';
import { POST } from '@/app/api/orders/route';

// Runs against the in-memory store (no DATABASE_URL in unit tests).
let variantId = 0;

beforeAll(async () => {
  const { products } = await getCatalogData();
  const variant = products.flatMap((p) => p.variants).sort((a, b) => b.stock - a.stock)[0];
  variantId = variant.id;
});

afterAll(() => {
  globalThis._beautenMemoryStore = undefined;
});

function order(ip: string, phone: string) {
  return POST(
    new Request('https://shop.example.com/api/orders', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-forwarded-for': ip },
      body: JSON.stringify({
        customerName: 'Test Buyer',
        customerEmail: 'buyer@example.com',
        customerPhone: phone,
        shippingAddress: '12 Test Street, Accra',
        paymentMethod: 'cash',
        items: [{ variantId, quantity: 1 }],
      }),
    })
  );
}

describe('checkout rate limits', () => {
  it('stops a device after 8 orders in an hour', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 9; i++) {
      statuses.push((await order('203.0.113.10', `02400000${10 + i}`)).status);
    }
    expect(statuses.slice(0, 8).every((s) => s === 201)).toBe(true);
    expect(statuses[8]).toBe(429);
  });

  it('stops a phone number after 5 orders in a day, whatever the device', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 6; i++) {
      // Same number written differently each time.
      const phone = i % 2 ? '+233 55 123 4567' : '0551234567';
      statuses.push((await order(`198.51.100.${i + 1}`, phone)).status);
    }
    expect(statuses.slice(0, 5).every((s) => s === 201)).toBe(true);
    expect(statuses[5]).toBe(429);
  });
});
