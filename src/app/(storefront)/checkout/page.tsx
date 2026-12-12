'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Lock,
  ShoppingBag,
  Smartphone,
  Truck,
} from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import type { OrderDTO } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

export default function CheckoutPage() {
  const { user, bearerToken } = useAuth();
  const { items, promoCode, promoDiscountCents, clearCart, setPromo } = useCartStore();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash'>('cash');

  const [couponInput, setCouponInput] = useState(promoCode ?? '');
  const [promoFeedback, setPromoFeedback] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [completedOrder, setCompletedOrder] = useState<OrderDTO | null>(null);
  const [pendingVerificationRef, setPendingVerificationRef] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
    }
  }, [user]);

  const subtotalCents = useMemo(
    () => items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [items]
  );
  const effectiveDiscount = Math.min(subtotalCents, promoDiscountCents);
  const shippingCents = subtotalCents === 0 ? 0 : subtotalCents >= 5000 ? 0 : 600;
  const totalCents = Math.max(0, subtotalCents - effectiveDiscount + shippingCents);

  const handleApplyPromo = async () => {
    const code = couponInput.trim();
    if (!code) return;
    setPromoFeedback(null);
    try {
      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'validate', code, subtotalCents }),
      });
      const data = await res.json();
      if (res.ok && data.valid) {
        setPromo(data.promo?.code ?? code.toUpperCase(), data.discountCents ?? 0);
        setPromoFeedback(`Applied ${data.promo?.code} (-${formatCurrency(data.discountCents ?? 0)})`);
      } else {
        setPromo(null, 0);
        setPromoFeedback(data.error || 'Invalid promo code.');
      }
    } catch {
      setPromoFeedback('Could not check promo code.');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);
    setError(null);

    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }

      const orderRes = await fetch('/api/orders', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          shippingAddress: shippingAddress.trim(),
          notes: notes.trim() || undefined,
          promoCode: promoCode || undefined,
          paymentMethod,
          items: items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
          })),
        }),
      });

      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.success || !orderData.order) {
        setError(orderData.error || 'We couldn’t place your order. Check your details and try again.');
        setSubmitting(false);
        return;
      }

      let finalOrder: OrderDTO = orderData.order;

      if (orderData.requiresWebhookConfirmation && finalOrder.paymentReference) {
        const webhookRes = await fetch('/api/webhooks/paystack', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: 'charge.success',
            data: { reference: finalOrder.paymentReference, status: 'success' },
          }),
        });
        if (webhookRes.ok) {
          const webhookData = await webhookRes.json();
          if (webhookData.order) {
            finalOrder = webhookData.order;
          }
        } else if (webhookRes.status === 401) {
          setPendingVerificationRef(finalOrder.paymentReference);
        } else {
          const webhookErr = await webhookRes.json().catch(() => ({}));
          setError(webhookErr.error || 'Payment couldn’t be confirmed because an item is out of stock. Update your cart and try again.');
          setSubmitting(false);
          return;
        }
      }

      clearCart();
      setCompletedOrder(finalOrder);
    } catch {
      setError('We couldn’t reach the server. Check your connection and try placing the order again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (completedOrder) {
    return (
      <div className="bg-white">
        <BreadcrumbBanner
          title="Order confirmed"
          current={completedOrder.orderNumber}
          parentLabel="Shop"
          parentHref="/shop"
        />
        <section className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
          <div className="panel !rounded-[20px] !p-8 sm:!p-10">
            <div className="flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#DCFCE7] text-[#15803D]">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <div>
                <p className="font-display text-base font-medium text-[#15803D]">
                  {pendingVerificationRef ? 'Waiting for payment confirmation' : 'Thank you for your order'}
                </p>
                <h2 className="font-display text-3xl font-bold text-[#0C0C0C]">
                  Order {completedOrder.orderNumber}
                </h2>
              </div>
            </div>

            <div className="mt-6 grid gap-4 panel-white !p-5 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#5B5B5B]">Customer</p>
                <p className="mt-1 text-sm font-bold text-[#0C0C0C]">{completedOrder.customerName}</p>
                <p className="text-xs text-[#5B5B5B]">{completedOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-xs text-[#5B5B5B]">Payment method</p>
                <p className="mt-1 text-sm font-bold text-[#0C0C0C]">
                  {completedOrder.paymentMethod === 'cash'
                    ? `Cash on delivery · ${
                        completedOrder.paymentStatus === 'pending'
                          ? 'Payment pending'
                          : completedOrder.paymentStatus
                      }`
                    : `${completedOrder.paymentMethod.toUpperCase()} · ${completedOrder.paymentStatus}`}
                </p>
                {completedOrder.paymentMethod === 'cash' &&
                  completedOrder.paymentStatus === 'pending' && (
                    <p className="mt-0.5 text-xs text-[#5B5B5B]">
                      Pay cash upon delivery. Our boutique team has been notified.
                    </p>
                  )}
                {completedOrder.paymentReference && (
                  <p className="font-mono-tabular text-xs text-[#5B5B5B]">
                    Ref: {completedOrder.paymentReference}
                  </p>
                )}
              </div>
              <div>
                <p className="text-xs text-[#5B5B5B]">Delivery Address</p>
                <p className="mt-1 text-sm text-[#0C0C0C]">{completedOrder.shippingAddress}</p>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-[#E5E2DC] bg-white p-5">
              <h3 className="font-display text-lg font-bold text-[#0C0C0C]">Items Ordered</h3>
              <ul className="mt-3 divide-y divide-[#EFECE6]">
                {completedOrder.items.map((item) => (
                  <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                    <div>
                      <p className="font-semibold text-[#0C0C0C]">
                        {item.productName} × {item.quantity}
                      </p>
                      <p className="text-xs text-[#5B5B5B]">
                        {item.shadeName} · SKU {item.sku}
                      </p>
                    </div>
                    <span className="font-bold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(item.lineTotalCents)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-2 border-t border-[#EFECE6] pt-4 text-sm">
                <div className="flex justify-between text-[#5B5B5B]">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums">{formatCurrency(completedOrder.subtotalCents)}</dd>
                </div>
                {completedOrder.discountCents > 0 && (
                  <div className="flex justify-between text-[#15803D]">
                    <dt>Discount</dt>
                    <dd className="tabular-nums">-{formatCurrency(completedOrder.discountCents)}</dd>
                  </div>
                )}
                <div className="flex justify-between text-[#5B5B5B]">
                  <dt>Shipping</dt>
                  <dd className="tabular-nums">
                    {completedOrder.shippingCents === 0
                      ? 'Complimentary'
                      : formatCurrency(completedOrder.shippingCents)}
                  </dd>
                </div>
                <div className="flex justify-between pt-2 text-base font-bold text-[#0C0C0C]">
                  <dt>
                    {completedOrder.paymentStatus === 'pending'
                      ? 'Total Due on Delivery'
                      : 'Total Paid'}
                  </dt>
                  <dd className="text-[#EE2D7A] tabular-nums">
                    {formatCurrency(completedOrder.totalCents)}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/shop" className="beauten-btn-primary">
                <span>Continue Shopping</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/account"
                className="inline-flex items-center rounded-full border border-[#E5E2DC] bg-white px-6 py-3 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                View Order History
              </Link>
            </div>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="Secure Checkout" current="Checkout" parentLabel="Cart" parentHref="/cart" />

      <section className="rr-container py-14">
        {items.length === 0 ? (
          <div className="mx-auto max-w-lg rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-10 text-center">
            <ShoppingBag className="mx-auto h-10 w-10 text-[#EE2D7A]" />
            <h2 className="mt-4 page-title-sm">
              Nothing to check out yet
            </h2>
            <p className="mt-2 text-sm text-[#5B5B5B]">
              Add products to your shopping bag before proceeding to checkout.
            </p>
            <Link href="/shop" className="beauten-btn-primary mt-6">
              <span>Browse Products</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        ) : (
          <form onSubmit={handlePlaceOrder} className="grid gap-10 lg:grid-cols-12">
            {/* Customer & Payment Details */}
            <div className="space-y-8 lg:col-span-7">
              <div className="panel-white sm:!p-8">
                <h2 className="page-title-sm">
                  Billing & Delivery Details
                </h2>

                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="field-label">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={2}
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      placeholder="Ama Mensah"
                      className="field"
                    />
                  </div>

                  <div>
                    <label className="field-label">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="field"
                    />
                  </div>

                  <div>
                    <label className="field-label">
                      Phone Number *
                    </label>
                    <input
                      type="tel"
                      required
                      minLength={6}
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+233 24 000 0000"
                      className="field"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="field-label">
                      Shipping Address *
                    </label>
                    <input
                      type="text"
                      required
                      minLength={6}
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="14 Oxford Street, Osu, Accra"
                      className="field"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="field-label">
                      Delivery Notes (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Landmark, gate instructions, or gift wrap notes..."
                      className="field"
                    />
                  </div>
                </div>
              </div>

              <div className="panel-white sm:!p-8">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="page-title-sm">Payment method</h2>
                  <p className="text-xs font-semibold text-[#5B5B5B]">
                    Only cash on delivery is available online right now
                  </p>
                </div>
                <div className="mt-5 grid gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod('cash')}
                    aria-pressed={paymentMethod === 'cash'}
                    className="flex flex-col items-start gap-1.5 rounded-lg border border-[#EE2D7A] bg-[#FFEFF2] p-4 shadow-[0_0_0_2px_rgba(238,45,122,0.1)] text-left text-[#0C0C0C]"
                  >
                    <Truck className="h-5 w-5 text-[#EE2D7A]" />
                    <span className="text-sm font-bold">Cash on delivery</span>
                    <span className="text-xs font-semibold text-[#15803D]">Available</span>
                  </button>

                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="flex cursor-not-allowed flex-col items-start gap-1.5 rounded-lg border border-[#E6E6E6] bg-white p-4 text-left text-[#5B5B5B] opacity-60"
                  >
                    <CreditCard className="h-5 w-5 text-[#94A3B8]" />
                    <span className="text-sm font-bold text-[#5B5B5B]">Card payment</span>
                    <span className="text-xs font-semibold text-[#94A3B8]">
                      Not available yet
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled
                    aria-disabled="true"
                    className="flex cursor-not-allowed flex-col items-start gap-1.5 rounded-lg border border-[#E6E6E6] bg-white p-4 text-left text-[#5B5B5B] opacity-60"
                  >
                    <Smartphone className="h-5 w-5 text-[#94A3B8]" />
                    <span className="text-sm font-bold text-[#5B5B5B]">Mobile money</span>
                    <span className="text-xs font-semibold text-[#94A3B8]">
                      Not available yet
                    </span>
                  </button>
                </div>
                <p className="mt-4 text-xs text-[#5B5B5B]">
                  Pay in cash ({formatCurrency(totalCents)}) when our courier delivers your order.
                  Your payment status stays pending until cash is collected at your doorstep.
                </p>
              </div>
            </div>

            {/* Order Review */}
            <aside className="lg:col-span-5">
              <div className="panel sticky top-24 sm:!p-8">
                <h2 className="page-title-sm">Your order</h2>

                <ul className="mt-5 divide-y divide-[#E6E6E6]">
                  {items.map((item) => (
                    <li key={item.variantId} className="flex items-center justify-between gap-3 py-3.5">
                      <div className="flex items-center gap-3 min-w-0">
                        <img loading="lazy" decoding="async"
                          src={item.imageUrl}
                          alt={item.productName}
                          className="h-12 w-12 rounded-lg object-cover border border-[#E5E2DC]"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-bold text-[#0C0C0C]">
                            {item.productName}
                          </p>
                          <p className="text-xs text-[#5B5B5B]">
                            {item.shadeName} × {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-bold text-[#0C0C0C] tabular-nums shrink-0">
                        {formatCurrency(item.priceCents * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-5 flex gap-2 border-t border-[#E6E6E6] pt-5">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    placeholder="Promo code"
                    className="field flex-1 !py-2.5"
                  />
                  <button
                    type="button"
                    onClick={handleApplyPromo}
                    className="rr-btn-button !px-6 !py-2.5 !text-sm"
                  >
                    Apply
                  </button>
                </div>
                {promoFeedback && (
                  <p className="mt-2 text-xs font-semibold text-[#5B5B5B]">{promoFeedback}</p>
                )}

                <dl className="mt-5 space-y-2.5 border-t border-[#E6E6E6] pt-5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Subtotal</dt>
                    <dd className="font-semibold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(subtotalCents)}
                    </dd>
                  </div>
                  {effectiveDiscount > 0 && (
                    <div className="flex justify-between text-[#15803D]">
                      <dt>Promo discount</dt>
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
                  <div className="flex justify-between border-t border-[#E6E6E6] pt-3 text-base font-bold text-[#0C0C0C]">
                    <dt>Total</dt>
                    <dd className="font-display text-2xl text-[#EE2D7A] tabular-nums">
                      {formatCurrency(totalCents)}
                    </dd>
                  </div>
                </dl>

                {error && (
                  <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="beauten-btn-primary mt-6 w-full disabled:opacity-60"
                >
                  <span>{submitting ? 'Placing order…' : 'Place order'}</span>
                  <Lock aria-hidden="true" />
                </button>
              </div>
            </aside>
          </form>
        )}
      </section>
    </div>
  );
}
