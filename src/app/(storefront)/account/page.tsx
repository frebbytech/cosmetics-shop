'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, LogOut, Package, Search, Shield, Truck, User } from 'lucide-react';
import { useAuth } from '@/components/providers/AuthProvider';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { OrderDeliveryTracker } from '@/components/storefront/OrderDeliveryTracker';
import type { OrderDTO } from '@/lib/types';

export default function AccountPage() {
  const { user, loading, bearerToken, setSessionUser, logout } = useAuth();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [refreshingOrderId, setRefreshingOrderId] = useState<number | null>(null);

  // Guest / Order-Number Delivery Tracker
  const [trackOrderNumber, setTrackOrderNumber] = useState('');
  const [trackContact, setTrackContact] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<OrderDTO | null>(null);
  const [lastLookup, setLastLookup] = useState<{ orderNumber: string; contact: string } | null>(
    null
  );

  const loadOrders = useCallback(async () => {
    if (!user) return;
    setLoadingOrders(true);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }
      const res = await fetch('/api/orders', { headers, cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setOrders(data.orders ?? []);
      }
    } catch {
      // ignore transient
    } finally {
      setLoadingOrders(false);
    }
  }, [user, bearerToken]);

  useEffect(() => {
    if (user) {
      loadOrders();
    } else {
      setOrders([]);
    }
  }, [user, loadOrders]);

  const handleRefreshOrder = async (orderId: number) => {
    if (!user) return;
    setRefreshingOrderId(orderId);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }
      const res = await fetch(`/api/orders?orderId=${orderId}`, {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && data.success && data.order) {
        const refreshed: OrderDTO = data.order;
        setOrders((prev) => prev.map((o) => (o.id === orderId ? refreshed : o)));
      }
    } catch {
      // ignore transient
    } finally {
      setRefreshingOrderId(null);
    }
  };

  const runGuestLookup = async (orderNumber: string, contact: string) => {
    setTrackingLoading(true);
    setTrackingError(null);
    try {
      const res = await fetch('/api/orders/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderNumber, contact }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        setTrackedOrder(null);
        setTrackingError(
          data.error ||
            'No matching order found. Verify your order number and checkout phone or email.'
        );
        return;
      }
      setTrackedOrder(data.order);
      setLastLookup({ orderNumber, contact });
    } catch {
      setTrackingError('Could not reach delivery tracking right now.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleTrackOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderNum = trackOrderNumber.trim();
    const contactVal = trackContact.trim();
    if (!orderNum || !contactVal) return;
    await runGuestLookup(orderNum, contactVal);
  };

  const handleRefreshTrackedOrder = async () => {
    if (!lastLookup) return;
    await runGuestLookup(lastLookup.orderNumber, lastLookup.contact);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setAuthError(null);
    try {
      const payload =
        mode === 'register'
          ? { action: 'register', name, email, phone, password }
          : { action: 'login', email, password };

      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setSessionUser(data.user, data.token ?? null);
      setPassword('');
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="My Account & Order Tracking" current="Account" />

      <section className="mx-auto max-w-[1350px] px-4 py-14 sm:px-6">
        {loading ? (
          <div className="py-12 text-center text-sm text-[#5B5B5B]">Checking your session...</div>
        ) : !user ? (
          <div className="grid items-start gap-8 lg:grid-cols-12">
            {/* Sign In / Create Account Card */}
            <div className="rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-8 lg:col-span-5">
              <div className="flex rounded-full border border-[#E5E2DC] bg-white p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-full py-2 text-sm font-bold transition-colors ${
                    mode === 'login' ? 'bg-[#0C0C0C] text-white' : 'text-[#5B5B5B]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 rounded-full py-2 text-sm font-bold transition-colors ${
                    mode === 'register' ? 'bg-[#0C0C0C] text-white' : 'text-[#5B5B5B]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                {mode === 'register' && (
                  <>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Nusrat Jahan"
                        className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                        Phone (Optional)
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+233 24 555 0194"
                        className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                  </>
                )}

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                    Password
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 6 characters"
                    className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                  />
                </div>

                {authError && (
                  <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-red-700">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="beauten-btn-primary w-full justify-center disabled:opacity-60"
                >
                  <span>
                    {submitting
                      ? 'Please wait...'
                      : mode === 'login'
                        ? 'Sign In to BeauTen'
                        : 'Register Account'}
                  </span>
                </button>
              </form>
            </div>

            {/* Guest Delivery Lookup Panel */}
            <div className="rounded-3xl border border-[#E5E2DC] bg-white p-6 sm:p-8 lg:col-span-7">
              <div className="flex items-start gap-3.5">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]">
                  <Truck className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">
                    Track Your Order
                  </h2>
                  <p className="mt-1 text-sm text-[#5B5B5B]">
                    Checked out as a guest? Enter your order number along with the phone number or
                    email you used at checkout to see live delivery progress and courier details.
                  </p>
                </div>
              </div>

              <form onSubmit={handleTrackOrderSubmit} className="mt-6 grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-5">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                    Order Number
                  </label>
                  <input
                    type="text"
                    required
                    value={trackOrderNumber}
                    onChange={(e) => setTrackOrderNumber(e.target.value)}
                    placeholder="BT-2026-1001"
                    className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 font-mono-tabular text-sm focus:border-[#EE2D7A] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-7">
                  <label className="mb-1 block text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                    Checkout Phone or Email
                  </label>
                  <input
                    type="text"
                    required
                    value={trackContact}
                    onChange={(e) => setTrackContact(e.target.value)}
                    placeholder="+233 24... or you@example.com"
                    className="w-full rounded-xl border border-[#DADADA] bg-white px-4 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                  />
                </div>

                <div className="sm:col-span-12 flex flex-wrap items-center justify-between gap-3">
                  {trackingError ? (
                    <p className="text-xs font-semibold text-red-700">{trackingError}</p>
                  ) : (
                    <span className="text-xs text-[#5B5B5B]">
                      Verification keeps your delivery address and courier details private.
                    </span>
                  )}
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="inline-flex items-center gap-2 rounded-full bg-[#0C0C0C] px-6 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition-colors hover:bg-[#EE2D7A] disabled:opacity-60"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{trackingLoading ? 'Checking...' : 'Track Delivery'}</span>
                  </button>
                </div>
              </form>

              {trackedOrder && (
                <div className="mt-6 border-t border-[#E5E2DC] pt-6">
                  <OrderDeliveryTracker
                    order={trackedOrder}
                    defaultExpanded={true}
                    onRefresh={handleRefreshTrackedOrder}
                    refreshing={trackingLoading}
                  />
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Profile Summary & Quick Order Lookup */}
            <div className="space-y-6 lg:col-span-4">
              <div className="rounded-2xl border border-[#E5E2DC] bg-[#FAF9F6] p-6">
                <div className="flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]">
                    <User className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">{user.name}</h2>
                    <p className="text-xs text-[#5B5B5B]">
                      {user.email} · {user.role.toUpperCase()}
                    </p>
                  </div>
                </div>

                <div className="mt-6 space-y-3 border-t border-[#E5E2DC] pt-5">
                  {(user.role === 'admin' || user.role === 'cashier') && (
                    <Link
                      href={user.role === 'admin' ? '/admin' : '/admin/pos'}
                      className="flex items-center justify-between rounded-xl border border-[#EE2D7A]/30 bg-[#FFEFF2] px-4 py-3 text-sm font-bold text-[#EE2D7A] hover:bg-[#EE2D7A] hover:text-white transition-colors"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Shield className="h-4 w-4" />
                        <span>Open Staff Portal & POS</span>
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={logout}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#E5E2DC] bg-white px-4 py-2.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>

              {/* Lookup another order by Order Number + Phone/Email */}
              <div className="rounded-2xl border border-[#E5E2DC] bg-white p-6">
                <div className="flex items-center gap-2">
                  <Truck className="h-4 w-4 text-[#EE2D7A]" />
                  <h3 className="font-display text-lg font-bold text-[#0C0C0C]">
                    Track Another Order
                  </h3>
                </div>
                <p className="mt-1 text-xs text-[#5B5B5B]">
                  Placed an order before signing in? Look it up using your order number and phone or
                  email.
                </p>
                <form onSubmit={handleTrackOrderSubmit} className="mt-4 space-y-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                      Order Number
                    </label>
                    <input
                      type="text"
                      required
                      value={trackOrderNumber}
                      onChange={(e) => setTrackOrderNumber(e.target.value)}
                      placeholder="BT-2026-1001"
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-3.5 py-2 font-mono-tabular text-xs focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                      Phone or Email
                    </label>
                    <input
                      type="text"
                      required
                      value={trackContact}
                      onChange={(e) => setTrackContact(e.target.value)}
                      placeholder="Checkout phone or email"
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-3.5 py-2 text-xs focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                  {trackingError && (
                    <p className="text-xs font-semibold text-red-700">{trackingError}</p>
                  )}
                  <button
                    type="submit"
                    disabled={trackingLoading}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#0C0C0C] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#EE2D7A] disabled:opacity-60"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{trackingLoading ? 'Looking up...' : 'Track Order'}</span>
                  </button>
                </form>
              </div>
            </div>

            {/* Order History & Live Delivery Tracking */}
            <div className="lg:col-span-8 space-y-6">
              {trackedOrder && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">
                      Order Lookup Result
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTrackedOrder(null)}
                      className="text-xs font-bold text-[#5B5B5B] hover:text-[#EE2D7A]"
                    >
                      Clear Result
                    </button>
                  </div>
                  <OrderDeliveryTracker
                    order={trackedOrder}
                    defaultExpanded={true}
                    onRefresh={handleRefreshTrackedOrder}
                    refreshing={trackingLoading}
                  />
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">
                      Order History &amp; Delivery Tracking
                    </h2>
                    <p className="mt-0.5 text-xs text-[#5B5B5B]">
                      Expand any order to inspect live courier details, estimated delivery, and
                      milestones.
                    </p>
                  </div>
                  <Link href="/shop" className="text-sm font-bold text-[#EE2D7A] hover:underline">
                    Shop More
                  </Link>
                </div>

                {loadingOrders ? (
                  <p className="mt-6 text-sm text-[#5B5B5B]">Loading your orders...</p>
                ) : orders.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-[#E5E2DC] bg-[#FAF9F6] p-8 text-center">
                    <Package className="mx-auto h-9 w-9 text-[#EE2D7A]" />
                    <p className="mt-3 font-display text-xl font-bold text-[#0C0C0C]">
                      No orders placed yet
                    </p>
                    <p className="mt-1 text-sm text-[#5B5B5B]">
                      Your future online and boutique purchases will appear here with live tracking.
                    </p>
                  </div>
                ) : (
                  <div className="mt-6 space-y-4">
                    {orders.map((order, idx) => (
                      <OrderDeliveryTracker
                        key={order.id}
                        order={order}
                        defaultExpanded={idx === 0}
                        onRefresh={handleRefreshOrder}
                        refreshing={refreshingOrderId === order.id}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
