'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

export default function CartPage() {
  const {
    items,
    promoCode,
    promoDiscountCents,
    updateQuantity,
    removeItem,
    clearCart,
    setPromo,
  } = useCartStore();

  const [couponInput, setCouponInput] = useState(promoCode ?? '');
  const [promoMsg, setPromoMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);

  const subtotalCents = useMemo(
    () => items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [items]
  );

  const shippingCents = subtotalCents === 0 ? 0 : subtotalCents >= 5000 ? 0 : 600;
  const effectiveDiscount = Math.min(subtotalCents, promoDiscountCents);
  const totalCents = Math.max(0, subtotalCents - effectiveDiscount + shippingCents);
  const freeShippingRemaining = Math.max(0, 5000 - subtotalCents);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponInput.trim();
    if (!code) return;
    setApplying(true);
    setPromoMsg(null);
    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'validate', code, subtotalCents }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setPromo(data.promo?.code ?? code.toUpperCase(), data.discountCents ?? 0);
        setPromoMsg({
          ok: true,
          text: `${data.promo?.code ?? code.toUpperCase()} applied (${formatCurrency(
            data.discountCents ?? 0
          )} off).`,
        });
      } else {
        setPromo(null, 0);
        setPromoMsg({ ok: false, text: data.error || 'Promo code could not be applied.' });
      }
    } catch {
      setPromoMsg({ ok: false, text: 'Unable to validate promo code right now.' });
    } finally {
      setApplying(false);
    }
  };

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="Shopping Cart" current="Cart" />

      <section className="rr-container py-14">
        {items.length === 0 ? (
          <div className="panel mx-auto max-w-lg !p-10 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-white text-[#EE2D7A]">
              <ShoppingBag className="h-7 w-7" />
            </div>
            <h2 className="mt-5 font-display text-2xl font-bold text-[#0C0C0C]">
              Your shopping bag is empty
            </h2>
            <p className="mt-2 text-sm text-[#5B5B5B]">
              Explore our velvet matte lipsticks, cushions, and clean botanical skincare to begin.
            </p>
            <Link href="/shop" className="beauten-btn-primary mt-6">
              <span>Shop all products</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <div className="grid gap-10 lg:grid-cols-12">
            {/* Cart Table */}
            <div className="lg:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <p className="text-sm text-[#5B5B5B]">
                  {freeShippingRemaining === 0 ? (
                    <span className="font-semibold text-[#15803D]">
                      You unlocked complimentary standard shipping.
                    </span>
                  ) : (
                    <span>
                      Add{' '}
                      <strong className="text-[#0C0C0C] tabular-nums">
                        {formatCurrency(freeShippingRemaining)}
                      </strong>{' '}
                      more for complimentary shipping.
                    </span>
                  )}
                </p>
                <button
                  type="button"
                  onClick={clearCart}
                  className="text-xs font-semibold text-[#5B5B5B] hover:text-[#EE2D7A]"
                >
                  Clear cart
                </button>
              </div>

              <div className="panel overflow-hidden">
                <div className="hidden grid-cols-12 border-b border-[#E6E6E6] px-2 pb-4 font-display text-lg font-bold capitalize text-[#0C0C0C] sm:grid">
                  <div className="col-span-6">Product</div>
                  <div className="col-span-2 text-right">Price</div>
                  <div className="col-span-2 text-center">Quantity</div>
                  <div className="col-span-2 text-right">Subtotal</div>
                </div>

                <ul className="divide-y divide-[#E6E6E6]">
                  {items.map((item) => (
                    <li
                      key={item.variantId}
                      className="grid grid-cols-1 items-center gap-4 px-2 py-5 sm:grid-cols-12"
                    >
                      <div className="flex items-center gap-4 sm:col-span-6">
                        <Link
                          href={`/products/${item.productSlug}`}
                          className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-white p-1"
                        >
                          <img loading="lazy" decoding="async"
                            src={item.imageUrl}
                            alt={item.productName}
                            className="h-full w-full rounded object-cover"
                            referrerPolicy="no-referrer"
                          />
                        </Link>
                        <div className="min-w-0">
                          <Link
                            href={`/products/${item.productSlug}`}
                            className="font-display text-lg font-medium text-[#0C0C0C] transition-colors hover:text-[#EE2D7A]"
                          >
                            {item.productName}
                          </Link>
                          <div className="mt-1 flex items-center gap-2 text-xs text-[#5B5B5B]">
                            <span
                              className="inline-block h-3 w-3 rounded-full border border-black/15"
                              style={{ backgroundColor: item.shadeHex }}
                            />
                            <span>
                              {item.shadeName} · {item.sizeLabel}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.variantId)}
                            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[#5B5B5B] hover:text-[#DC2626]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>

                      <div className="font-medium text-[#0C0C0C] tabular-nums sm:col-span-2 sm:text-right">
                        {formatCurrency(item.priceCents)}
                      </div>

                      <div className="flex items-center sm:col-span-2 sm:justify-center">
                        <div className="qty-pill">
                          <button
                            type="button"
                            aria-label="Decrease quantity"
                            onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                            className="qty-btn"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-10 text-center font-medium tabular-nums" aria-live="polite">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            aria-label="Increase quantity"
                            disabled={item.quantity >= item.maxStock}
                            onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                            className="qty-btn"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="text-base font-medium text-[#EE2D7A] tabular-nums sm:col-span-2 sm:text-right">
                        {formatCurrency(item.priceCents * item.quantity)}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Coupon Form */}
              <div className="panel mt-6 !p-5">
                <form
                  onSubmit={handleApplyPromo}
                  className="flex flex-col gap-3 sm:flex-row sm:items-center"
                >
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5B5B]" />
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Promo code, e.g. GLOW25"
                      className="field !py-3 !pl-11"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={applying}
                    className="rr-btn-button !justify-center !px-6 !py-3.5 disabled:opacity-50"
                  >
                    {applying ? 'Applying…' : 'Apply coupon'}
                  </button>
                  {promoCode && (
                    <button
                      type="button"
                      onClick={() => {
                        setPromo(null, 0);
                        setCouponInput('');
                        setPromoMsg(null);
                      }}
                      className="text-xs font-semibold text-[#5B5B5B] hover:text-[#EE2D7A]"
                    >
                      Remove ({promoCode})
                    </button>
                  )}
                </form>
                {promoMsg && (
                  <p
                    className={`mt-2.5 text-xs font-semibold ${
                      promoMsg.ok ? 'text-[#15803D]' : 'text-[#DC2626]'
                    }`}
                  >
                    {promoMsg.text}
                  </p>
                )}
              </div>
            </div>

            {/* Order Summary */}
            <aside className="lg:col-span-4">
              <div className="panel sticky top-24">
                <h2 className="page-title-sm">Order summary</h2>

                <dl className="mt-6 space-y-3 border-b border-[#E6E6E6] pb-5 text-base">
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Subtotal</dt>
                    <dd className="font-semibold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(subtotalCents)}
                    </dd>
                  </div>
                  {effectiveDiscount > 0 && (
                    <div className="flex justify-between text-[#15803D]">
                      <dt>Discount ({promoCode})</dt>
                      <dd className="font-semibold tabular-nums">
                        -{formatCurrency(effectiveDiscount)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Shipping</dt>
                    <dd className="font-semibold text-[#0C0C0C] tabular-nums">
                      {shippingCents === 0 ? 'Complimentary' : formatCurrency(shippingCents)}
                    </dd>
                  </div>
                </dl>

                <div className="mt-5 flex items-baseline justify-between">
                  <span className="text-base font-bold text-[#0C0C0C]">Estimated total</span>
                  <span className="font-display text-2xl font-bold text-[#EE2D7A] tabular-nums">
                    {formatCurrency(totalCents)}
                  </span>
                </div>

                <Link
                  href="/checkout"
                  className="beauten-btn-primary mt-6 w-full"
                >
                  <span>Go to checkout</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>

                <Link
                  href="/shop"
                  className="mt-3 block text-center text-sm font-semibold text-[#5B5B5B] hover:text-[#EE2D7A]"
                >
                  Continue shopping
                </Link>
              </div>
            </aside>
          </div>
        )}
      </section>
    </div>
  );
}
