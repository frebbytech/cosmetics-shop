'use client';

import { ThemeToggle } from '@/components/layout/ThemeToggle';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Barcode,
  ClipboardList,
  CreditCard,
  DollarSign,
  ExternalLink,
  LogOut,
  Minus,
  PauseCircle,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Smartphone,
  Split,
  Trash2,
  X,
} from 'lucide-react';
import { StaffAuthGate } from '@/components/admin/StaffAuthGate';
import { useAuth } from '@/components/providers/AuthProvider';
import type {
  CashierShiftSummaryDTO,
  CatalogCategory,
  CatalogProduct,
  OrderDTO,
  ShiftSummaryDTO,
} from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { usePosStore } from '@/store/pos-store';

function PosTerminalInner() {
  const { user, bearerToken, logout } = useAuth();
  const {
    carts,
    activeCartId,
    addItem,
    updateQuantity,
    updateItemDiscount,
    removeItem,
    setCustomer,
    setCartDiscount,
    setNotes,
    parkAndCreateNewCart,
    switchCart,
    deleteCart,
    clearActiveCart,
  } = usePosStore();

  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [scanNotice, setScanNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Payment Modal State
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'momo' | 'card' | 'split'>('cash');
  const [amountTenderedDollars, setAmountTenderedDollars] = useState('');
  const [splitCashDollars, setSplitCashDollars] = useState('');
  const [splitDigitalDollars, setSplitDigitalDollars] = useState('');
  const [processingSale, setProcessingSale] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Receipt & Shift Summary Modals
  const [receiptOrder, setReceiptOrder] = useState<OrderDTO | null>(null);
  const [shiftSummary, setShiftSummary] = useState<ShiftSummaryDTO | null>(null);
  const [shiftScope, setShiftScope] = useState<'cashier' | 'overall'>('cashier');
  const [cashierSummaries, setCashierSummaries] = useState<CashierShiftSummaryDTO[]>([]);
  const [selectedShiftCashierId, setSelectedShiftCashierId] = useState<string>('overall');
  const [shiftDate, setShiftDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [loadingShift, setLoadingShift] = useState(false);
  const [showShiftModal, setShowShiftModal] = useState(false);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const activeCart = useMemo(
    () => carts.find((c) => c.id === activeCartId) ?? carts[0],
    [carts, activeCartId]
  );

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    return headers;
  }, [bearerToken]);

  const notifyScan = (ok: boolean, text: string) => {
    setScanNotice({ ok, text });
    setTimeout(() => setScanNotice(null), 3500);
  };

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const res = await fetch('/api/catalog', { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setCategories(data.categories ?? []);
        setProducts(data.products ?? []);
      }
    } catch {
      notifyScan(false, 'Could not load live inventory.');
    } finally {
      setLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  const flatVariants = useMemo(
    () =>
      products.flatMap((product) =>
        product.variants.map((variant) => ({
          product,
          variant,
        }))
      ),
    [products]
  );

  const visibleVariants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return flatVariants.filter(({ product, variant }) => {
      if (selectedCategory !== 'all' && product.categorySlug !== selectedCategory) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.brand.toLowerCase().includes(q) ||
        variant.shadeName.toLowerCase().includes(q) ||
        variant.sku.toLowerCase().includes(q) ||
        variant.barcode.toLowerCase().includes(q)
      );
    });
  }, [flatVariants, selectedCategory, searchQuery]);

  const cartTotals = useMemo(() => {
    const items = activeCart?.items ?? [];
    const subtotalCents = items.reduce((sum, i) => sum + i.unitPriceCents * i.quantity, 0);
    const itemDiscountsCents = items.reduce((sum, i) => sum + i.discountCents, 0);
    const afterItem = Math.max(0, subtotalCents - itemDiscountsCents);
    const rawCartVal = activeCart?.cartDiscountValue ?? 0;
    const cartDiscountCents =
      activeCart?.cartDiscountType === 'percentage'
        ? Math.round((afterItem * Math.min(100, rawCartVal)) / 100)
        : Math.min(afterItem, rawCartVal);
    const totalDiscountsCents = itemDiscountsCents + cartDiscountCents;
    const totalCents = Math.max(0, subtotalCents - totalDiscountsCents);
    return {
      subtotalCents,
      itemDiscountsCents,
      cartDiscountCents,
      totalDiscountsCents,
      totalCents,
    };
  }, [activeCart]);

  const handleBarcodeOrEnter = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = searchQuery.trim();
    if (!raw) return;
    const lower = raw.toLowerCase();

    const exact = flatVariants.find(
      ({ variant }) =>
        variant.barcode.toLowerCase() === lower || variant.sku.toLowerCase() === lower
    );

    const target = exact ?? (visibleVariants.length === 1 ? visibleVariants[0] : undefined);
    if (!target) {
      notifyScan(false, `No exact SKU/barcode match for "${raw}".`);
      return;
    }

    const res = addItem({
      variantId: target.variant.id,
      productId: target.product.id,
      productName: target.product.name,
      shadeName: target.variant.shadeName,
      sku: target.variant.sku,
      barcode: target.variant.barcode,
      unitPriceCents: target.variant.priceCents,
      maxStock: target.variant.stock,
      imageUrl: target.variant.imageUrl || target.product.imageUrl,
    });
    if (res.ok) {
      notifyScan(true, `Added ${target.product.name} (${target.variant.shadeName})`);
      setSearchQuery('');
      searchInputRef.current?.focus();
    } else if (res.error) {
      notifyScan(false, res.error);
    }
  };

  const openCheckoutModal = () => {
    if (!activeCart || activeCart.items.length === 0) return;
    const exactDollars = (cartTotals.totalCents / 100).toFixed(2);
    setPaymentMethod('cash');
    setAmountTenderedDollars(exactDollars);
    setSplitCashDollars((cartTotals.totalCents / 200).toFixed(2));
    setSplitDigitalDollars((cartTotals.totalCents / 200).toFixed(2));
    setCheckoutError(null);
    setCheckoutOpen(true);
  };

  const tenderedCents = useMemo(() => {
    if (paymentMethod === 'split') {
      const c = Math.max(0, Math.round((Number(splitCashDollars) || 0) * 100));
      const d = Math.max(0, Math.round((Number(splitDigitalDollars) || 0) * 100));
      return c + d;
    }
    if (paymentMethod === 'momo' || paymentMethod === 'card') {
      return cartTotals.totalCents;
    }
    return Math.max(0, Math.round((Number(amountTenderedDollars) || 0) * 100));
  }, [paymentMethod, amountTenderedDollars, splitCashDollars, splitDigitalDollars, cartTotals.totalCents]);

  const changeDueCents = Math.max(0, tenderedCents - cartTotals.totalCents);

  const handleCompleteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCart || activeCart.items.length === 0) return;
    if (tenderedCents < cartTotals.totalCents) {
      setCheckoutError('Amount tendered cannot be less than total due.');
      return;
    }

    setProcessingSale(true);
    setCheckoutError(null);
    try {
      const splitNote =
        paymentMethod === 'split'
          ? `Split: Cash GH₵${(Number(splitCashDollars) || 0).toFixed(2)} + MoMo/Card GH₵${(
              Number(splitDigitalDollars) || 0
            ).toFixed(2)}`
          : '';
      const combinedNotes = [activeCart.notes.trim(), splitNote].filter(Boolean).join(' | ');

      const res = await fetch('/api/pos/checkout', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          customerName: activeCart.customerName.trim() || 'Walk-in Customer',
          customerPhone: activeCart.customerPhone.trim() || undefined,
          paymentMethod,
          amountTenderedCents: tenderedCents,
          cartDiscountType: activeCart.cartDiscountType,
          cartDiscountValue: activeCart.cartDiscountValue,
          notes: combinedNotes || undefined,
          items: activeCart.items.map((item) => ({
            variantId: item.variantId,
            quantity: item.quantity,
            discountCents: item.discountCents,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        setCheckoutError(data.error || 'POS checkout failed.');
        return;
      }

      clearActiveCart();
      setCheckoutOpen(false);
      setReceiptOrder(data.order);
      await fetchCatalog();
      searchInputRef.current?.focus();
    } catch {
      setCheckoutError('Network error completing POS sale.');
    } finally {
      setProcessingSale(false);
    }
  };

  const loadShiftSummary = useCallback(
    async (dateVal: string, cashierFilter: string) => {
      setLoadingShift(true);
      try {
        const headers: HeadersInit = {};
        if (bearerToken) {
          headers.Authorization = `Bearer ${bearerToken}`;
        }
        const params = new URLSearchParams();
        if (dateVal) params.set('date', dateVal);
        if (user?.role === 'admin' && cashierFilter && cashierFilter !== 'overall') {
          params.set('cashierId', cashierFilter);
        }
        const res = await fetch(`/api/pos/checkout?${params.toString()}`, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json();
        if (res.ok && data.success) {
          setShiftSummary(data.summary);
          setShiftScope(data.scope === 'overall' ? 'overall' : 'cashier');
          setCashierSummaries(data.cashierSummaries ?? []);
        }
      } catch {
        // ignore transient
      } finally {
        setLoadingShift(false);
      }
    },
    [bearerToken, user?.role]
  );

  const handleOpenShiftSummary = async () => {
    const initialFilter = user?.role === 'admin' ? 'overall' : 'self';
    setSelectedShiftCashierId(initialFilter);
    setShowShiftModal(true);
    await loadShiftSummary(shiftDate, initialFilter);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F5EBE2] font-sans-ui text-[#0C0C0C] lg:h-screen lg:overflow-hidden">
      {/* POS Top Header */}
      <header className="no-print sticky top-0 z-20 shrink-0 border-b border-[#E6E6E6] bg-white lg:static">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-4">
            <img loading="lazy" decoding="async"
              src="/assets/imgs/logo/logo.png"
              alt="BeauTen"
              className="h-7 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
            <span className="h-5 w-px bg-[#E6E6E6]" />
            <div>
              <p className="text-base font-bold text-[#0C0C0C]">In-Store Mini POS</p>
              <p className="text-sm text-[#5B5B5B]">
                Cashier: <strong className="text-[#0C0C0C]">{user?.name}</strong> ({user?.role})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle className="theme-toggle--bordered" />
            <button
              type="button"
              onClick={fetchCatalog}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E6E6] bg-white px-3 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Sync Stock</span>
            </button>
            <button
              type="button"
              onClick={handleOpenShiftSummary}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E6E6] bg-white px-3 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A]"
            >
              <ClipboardList className="h-3.5 w-3.5" />
              <span>Shift Summary</span>
            </button>
            {user?.role === 'admin' && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C0C0C] px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#EE2D7A]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Admin</span>
              </Link>
            )}
            <Link
              href="/"
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E6E6] bg-white px-3 py-2 text-sm font-bold text-[#5B5B5B] hover:text-[#0C0C0C]"
            >
              <span>Shop</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1 rounded-xl border border-[#E6E6E6] bg-white px-3 py-2 text-sm font-bold text-[#5B5B5B] hover:text-[#DC2626]"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Split-Pane Workspace */}
      <div className="no-print mx-auto grid w-full max-w-[1600px] flex-1 gap-5 px-4 py-5 sm:px-6 lg:min-h-0 lg:grid-cols-12 lg:overflow-hidden">
        {/* LEFT PANE: Static Barcode Search & Categories + Scrollable Variant Grid */}
        <section className="flex flex-col gap-4 lg:col-span-7 lg:min-h-0 xl:col-span-8">
          <div className="shrink-0 rounded-2xl border border-[#E6E6E6] bg-white p-4">
            <form onSubmit={handleBarcodeOrEnter} className="flex gap-2.5">
              <div className="relative flex-1">
                <Barcode className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#EE2D7A]" />
                <input
                  ref={searchInputRef}
                  type="text"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Scan barcode or type SKU / product / shade (press Enter to add)..."
                  className="w-full rounded-xl border border-[#DADADA] py-2.5 pl-10 pr-4 text-base text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C0C0C] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#EE2D7A]"
              >
                <Search className="h-4 w-4" />
                <span>Add / Find</span>
              </button>
            </form>

            {scanNotice && (
              <p
                className={`mt-2.5 text-sm font-bold ${
                  scanNotice.ok ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {scanNotice.text}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#EE2D7A] text-white'
                    : 'bg-[#FAF9F6] text-[#464646] hover:bg-[#E6E6E6]'
                }`}
              >
                All Categories
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                    selectedCategory === cat.slug
                      ? 'bg-[#EE2D7A] text-white'
                      : 'bg-[#FAF9F6] text-[#464646] hover:bg-[#E6E6E6]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Product Variant Tiles */}
          <div className="max-h-[60vh] overflow-y-auto pr-1 lg:max-h-none lg:min-h-0 lg:flex-1">
            {loadingCatalog ? (
              <div className="rounded-2xl border border-[#E6E6E6] bg-white p-12 text-center text-base text-[#5B5B5B]">
                Loading register catalog...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 pb-2 sm:grid-cols-2 xl:grid-cols-3">
                {visibleVariants.map(({ product, variant }) => {
                  const out = variant.stock <= 0;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      disabled={out}
                      onClick={() => {
                        const res = addItem({
                          variantId: variant.id,
                          productId: product.id,
                          productName: product.name,
                          shadeName: variant.shadeName,
                          sku: variant.sku,
                          barcode: variant.barcode,
                          unitPriceCents: variant.priceCents,
                          maxStock: variant.stock,
                          imageUrl: variant.imageUrl || product.imageUrl,
                        });
                        if (!res.ok && res.error) notifyScan(false, res.error);
                      }}
                      className="flex items-start gap-3 rounded-2xl border border-[#E6E6E6] bg-white p-3.5 text-left transition-all hover:border-[#EE2D7A] hover:shadow-sm disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <img loading="lazy" decoding="async"
                        src={variant.imageUrl || product.imageUrl}
                        alt={product.name}
                        className="h-16 w-16 shrink-0 rounded-xl object-cover border border-[#E6E6E6]"
                        referrerPolicy="no-referrer"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-base font-bold text-[#0C0C0C]">{product.name}</p>
                        <div className="mt-1 flex items-center gap-1.5 text-sm text-[#5B5B5B]">
                          <span
                            className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                            style={{ backgroundColor: variant.shadeHex }}
                          />
                          <span className="truncate">{variant.shadeName}</span>
                        </div>
                        <p className="mt-0.5 font-mono-tabular text-[13px] text-[#5B5B5B]">
                          {variant.sku} · {variant.barcode}
                        </p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-base font-bold text-[#0C0C0C] tabular-nums">
                            {formatCurrency(variant.priceCents)}
                          </span>
                          <span
                            className={`text-sm font-bold tabular-nums ${
                              out
                                ? 'text-red-600'
                                : variant.stock <= 10
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                            }`}
                          >
                            {out ? 'Out of Stock' : `${variant.stock} in stock`}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* RIGHT PANE: Multi-Cart Register & Tender */}
        <aside className="lg:col-span-5 lg:min-h-0 xl:col-span-4">
          <div className="flex flex-col rounded-2xl border border-[#E6E6E6] bg-white shadow-sm lg:max-h-full lg:overflow-y-auto">
            {/* Register Cart Tabs + Park Sale */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E6E6] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {carts.map((cart) => (
                  <div key={cart.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => switchCart(cart.id)}
                      className={`rounded-lg px-2.5 py-1.5 text-sm font-bold transition-colors ${
                        cart.id === activeCart?.id
                          ? 'bg-[#0C0C0C] text-white'
                          : 'bg-[#F5EBE2] text-[#464646] hover:bg-[#E6E6E6]'
                      }`}
                    >
                      {cart.label} ({cart.items.reduce((s, i) => s + i.quantity, 0)})
                    </button>
                    {carts.length > 1 && (
                      <button
                        type="button"
                        aria-label={`Close ${cart.label}`}
                        onClick={() => deleteCart(cart.id)}
                        className="ml-0.5 p-1 text-[#707070] hover:text-red-600"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={parkAndCreateNewCart}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6E6E6] px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                <PauseCircle className="h-3.5 w-3.5" />
                <span>Park / New</span>
              </button>
            </div>

            {/* Walk-in Customer Fields */}
            <div className="grid grid-cols-2 gap-2.5 border-b border-[#F5EBE2] p-4">
              <input
                type="text"
                value={activeCart?.customerName ?? ''}
                onChange={(e) => setCustomer(e.target.value, activeCart?.customerPhone ?? '')}
                placeholder="Walk-in Customer"
                className="rounded-lg border border-[#DADADA] px-3 py-1.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
              />
              <input
                type="tel"
                value={activeCart?.customerPhone ?? ''}
                onChange={(e) =>
                  setCustomer(activeCart?.customerName ?? 'Walk-in Customer', e.target.value)
                }
                placeholder="Phone (optional)"
                className="rounded-lg border border-[#DADADA] px-3 py-1.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
              />
            </div>

            {/* Line Items */}
            <div className="max-h-[360px] overflow-y-auto divide-y divide-[#F5EBE2] px-4">
              {!activeCart || activeCart.items.length === 0 ? (
                <div className="py-12 text-center">
                  <ShoppingBag className="mx-auto h-8 w-8 text-[#DADADA]" />
                  <p className="mt-2 text-sm font-semibold text-[#5B5B5B]">
                    Scan a barcode or tap any product tile to ring up an item.
                  </p>
                </div>
              ) : (
                activeCart.items.map((item) => (
                  <div key={item.variantId} className="py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#0C0C0C]">
                          {item.productName}
                        </p>
                        <p className="text-[13px] text-[#5B5B5B]">
                          {item.shadeName} · {item.sku} ·{' '}
                          <span className="tabular-nums">{formatCurrency(item.unitPriceCents)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        className="text-[#707070] hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-lg border border-[#DADADA]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          className="px-2 py-1 text-[#5B5B5B] hover:text-[#EE2D7A]"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-sm font-bold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          className="px-2 py-1 text-[#5B5B5B] hover:text-[#EE2D7A] disabled:opacity-40"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <div className="flex items-center gap-1.5 text-[13px] text-[#5B5B5B]">
                        <span>Disc GH₵</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          value={item.discountCents > 0 ? (item.discountCents / 100).toString() : ''}
                          placeholder="0"
                          onChange={(e) =>
                            updateItemDiscount(
                              item.variantId,
                              Math.round((Number(e.target.value) || 0) * 100)
                            )
                          }
                          className="w-14 rounded-md border border-[#DADADA] px-1.5 py-0.5 text-right font-mono-tabular text-sm text-[#0C0C0C]"
                        />
                      </div>

                      <span className="text-sm font-bold text-[#0C0C0C] tabular-nums">
                        {formatCurrency(
                          Math.max(0, item.unitPriceCents * item.quantity - item.discountCents)
                        )}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Cart Discount & Notes */}
            <div className="space-y-2.5 border-t border-[#E6E6E6] bg-[#FAF9F6] p-4">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#464646]">Cart Discount:</span>
                <select
                  value={activeCart?.cartDiscountType ?? 'fixed'}
                  onChange={(e) =>
                    setCartDiscount(
                      e.target.value as 'fixed' | 'percentage',
                      activeCart?.cartDiscountValue ?? 0
                    )
                  }
                  className="rounded-lg border border-[#DADADA] bg-white px-2 py-1 text-sm font-semibold"
                >
                  <option value="fixed">GH₵ Fixed</option>
                  <option value="percentage">% Percent</option>
                </select>
                <input
                  type="number"
                  min="0"
                  step={activeCart?.cartDiscountType === 'percentage' ? '1' : '0.5'}
                  value={
                    activeCart?.cartDiscountValue
                      ? activeCart.cartDiscountType === 'fixed'
                        ? (activeCart.cartDiscountValue / 100).toString()
                        : activeCart.cartDiscountValue.toString()
                      : ''
                  }
                  placeholder="0"
                  onChange={(e) => {
                    const num = Number(e.target.value) || 0;
                    const value =
                      activeCart?.cartDiscountType === 'fixed'
                        ? Math.round(num * 100)
                        : Math.min(100, Math.round(num));
                    setCartDiscount(activeCart?.cartDiscountType ?? 'fixed', value);
                  }}
                  className="w-20 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1 text-right font-mono-tabular text-sm font-bold"
                />
              </div>

              <input
                type="text"
                value={activeCart?.notes ?? ''}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order note or gift message..."
                className="w-full rounded-lg border border-[#DADADA] bg-white px-3 py-1.5 text-sm"
              />

              <dl className="space-y-1.5 pt-2 text-sm">
                <div className="flex justify-between text-[#5B5B5B]">
                  <dt>Subtotal</dt>
                  <dd className="tabular-nums font-semibold text-[#0C0C0C]">
                    {formatCurrency(cartTotals.subtotalCents)}
                  </dd>
                </div>
                {cartTotals.totalDiscountsCents > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <dt>Total Discounts</dt>
                    <dd className="tabular-nums font-semibold">
                      -{formatCurrency(cartTotals.totalDiscountsCents)}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between border-t border-[#E6E6E6] pt-2 text-base font-bold text-[#0C0C0C]">
                  <dt>Total Due</dt>
                  <dd className="text-xl text-[#EE2D7A] tabular-nums">
                    {formatCurrency(cartTotals.totalCents)}
                  </dd>
                </div>
              </dl>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={!activeCart || activeCart.items.length === 0}
                  onClick={clearActiveCart}
                  className="rounded-xl border border-[#DADADA] bg-white px-3.5 py-3 text-sm font-bold text-[#5B5B5B] hover:text-red-600 disabled:opacity-40"
                >
                  Clear
                </button>
                <button
                  type="button"
                  disabled={!activeCart || activeCart.items.length === 0}
                  onClick={openCheckoutModal}
                  className="flex-1 rounded-xl bg-[#EE2D7A] py-3 text-base font-bold text-white transition-colors hover:bg-[#0C0C0C] disabled:opacity-40"
                >
                  Charge {formatCurrency(cartTotals.totalCents)}
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* CHECKOUT / TENDER MODAL */}
      {checkoutOpen && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0C0C0C]">Complete Walk-In Sale</h2>
                <p className="text-sm text-[#5B5B5B]">
                  Total Due:{' '}
                  <strong className="text-[#EE2D7A] tabular-nums">
                    {formatCurrency(cartTotals.totalCents)}
                  </strong>
                </p>
              </div>
              <button type="button" onClick={() => setCheckoutOpen(false)}>
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <form onSubmit={handleCompleteSale} className="mt-5 space-y-5">
              <div className="grid grid-cols-4 gap-2">
                {[
                  { id: 'cash' as const, label: 'Cash', icon: DollarSign },
                  { id: 'momo' as const, label: 'MoMo', icon: Smartphone },
                  { id: 'card' as const, label: 'Card', icon: CreditCard },
                  { id: 'split' as const, label: 'Split', icon: Split },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = paymentMethod === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border py-3 text-sm font-bold transition-colors ${
                        active
                          ? 'border-[#EE2D7A] bg-[#FFEFF2] text-[#EE2D7A]'
                          : 'border-[#E6E6E6] text-[#464646]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>

              {paymentMethod === 'cash' && (
                <div className="space-y-3 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setAmountTenderedDollars((cartTotals.totalCents / 100).toFixed(2))
                      }
                      className="rounded-lg border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-bold hover:border-[#EE2D7A]"
                    >
                      Exact
                    </button>
                    {[20, 50, 100, 200].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setAmountTenderedDollars(amt.toFixed(2))}
                        className="rounded-lg border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-bold tabular-nums hover:border-[#EE2D7A]"
                      >
                        GH₵{amt}
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Cash Tendered (GH₵)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={amountTenderedDollars}
                        onChange={(e) => setAmountTenderedDollars(e.target.value)}
                        className="w-full rounded-xl border border-[#DADADA] bg-white px-3 py-2 font-mono-tabular text-base font-bold"
                      />
                    </div>
                    <div className="rounded-xl border border-[#E6E6E6] bg-white p-2.5">
                      <p className="text-[13px] font-bold uppercase text-[#5B5B5B]">Change Due</p>
                      <p className="mt-0.5 text-lg font-bold text-emerald-700 tabular-nums">
                        {formatCurrency(changeDueCents)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {paymentMethod === 'split' && (
                <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
                  <div>
                    <label className="mb-1 block text-sm font-bold text-[#464646]">
                      Cash Portion (GH₵)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={splitCashDollars}
                      onChange={(e) => setSplitCashDollars(e.target.value)}
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-3 py-2 font-mono-tabular text-base font-bold"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-sm font-bold text-[#464646]">
                      MoMo / Card (GH₵)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={splitDigitalDollars}
                      onChange={(e) => setSplitDigitalDollars(e.target.value)}
                      className="w-full rounded-xl border border-[#DADADA] bg-white px-3 py-2 font-mono-tabular text-base font-bold"
                    />
                  </div>
                </div>
              )}

              {(paymentMethod === 'momo' || paymentMethod === 'card') && (
                <div className="rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4 text-sm text-[#464646]">
                  Confirm {paymentMethod.toUpperCase()} terminal approval for{' '}
                  <strong className="text-[#0C0C0C] tabular-nums">
                    {formatCurrency(cartTotals.totalCents)}
                  </strong>
                  . Stock will be deducted atomically upon completion.
                </div>
              )}

              {checkoutError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-700">
                  {checkoutError}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCheckoutOpen(false)}
                  className="rounded-xl border border-[#E6E6E6] px-4 py-2.5 text-sm font-bold text-[#5B5B5B]"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={processingSale || tenderedCents < cartTotals.totalCents}
                  className="rounded-xl bg-[#EE2D7A] px-6 py-2.5 text-base font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  {processingSale ? 'Finalizing...' : 'Complete Sale & Print Receipt'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 80mm THERMAL RECEIPT MODAL */}
      {receiptOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl">
            <div
              id="thermal-receipt-print-area"
              className="mx-auto max-w-[76mm] bg-white font-mono-tabular text-xs text-black"
            >
              <div className="border-b border-dashed border-black pb-3 text-center">
                <p className="text-base font-bold tracking-wide">BEAUTEN BEAUTY BAR</p>
                <p className="text-[11px]">Osu Oxford Street, Accra, Ghana</p>
                <p className="text-[11px]">Tel: +233 30 555 0194</p>
              </div>

              <div className="space-y-1 border-b border-dashed border-black py-2.5 text-[11px]">
                <div className="flex justify-between">
                  <span>Receipt:</span>
                  <span className="font-bold">{receiptOrder.orderNumber}</span>
                </div>
                <div className="flex justify-between">
                  <span>Date:</span>
                  <span>{new Date(receiptOrder.createdAt).toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Cashier:</span>
                  <span>{receiptOrder.cashierName || user?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Customer:</span>
                  <span>{receiptOrder.customerName}</span>
                </div>
              </div>

              <div className="space-y-2 border-b border-dashed border-black py-2.5 text-[11px]">
                {receiptOrder.items.map((item) => (
                  <div key={item.id}>
                    <div className="flex justify-between font-bold">
                      <span>
                        {item.productName} ({item.shadeName})
                      </span>
                      <span>{formatCurrency(item.lineTotalCents)}</span>
                    </div>
                    <div className="flex justify-between text-[10px]">
                      <span>
                        {item.quantity} × {formatCurrency(item.unitPriceCents)}
                      </span>
                      {item.discountCents > 0 && (
                        <span>-{formatCurrency(item.discountCents)}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-b border-dashed border-black py-2.5 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatCurrency(receiptOrder.subtotalCents)}</span>
                </div>
                {receiptOrder.discountCents > 0 && (
                  <div className="flex justify-between">
                    <span>Discounts:</span>
                    <span>-{formatCurrency(receiptOrder.discountCents)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm font-bold">
                  <span>TOTAL:</span>
                  <span>{formatCurrency(receiptOrder.totalCents)}</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span>Method:</span>
                  <span className="uppercase">{receiptOrder.paymentMethod}</span>
                </div>
                <div className="flex justify-between">
                  <span>Tendered:</span>
                  <span>{formatCurrency(receiptOrder.amountTenderedCents)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Change Due:</span>
                  <span>{formatCurrency(receiptOrder.changeDueCents)}</span>
                </div>
              </div>

              <p className="pt-3 text-center text-[11px]">
                Thank you for glowing with BeauTen!
              </p>
            </div>

            <div className="no-print mt-5 flex gap-2 border-t border-[#E6E6E6] pt-4">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0C0C0C] py-2.5 text-xs font-bold text-white hover:bg-[#EE2D7A]"
              >
                <Printer className="h-4 w-4" />
                <span>Print 80mm Receipt</span>
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="flex-1 rounded-xl border border-[#DADADA] py-2.5 text-xs font-bold text-[#0C0C0C]"
              >
                New Sale
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DAILY SHIFT SUMMARY MODAL */}
      {showShiftModal && (
        <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0C0C0C]">
                  {user?.role === 'cashier' ? 'My Shift Summary' : 'Shift Summary'}
                </h2>
                <p className="text-sm text-[#5B5B5B]">
                  {user?.role === 'cashier'
                    ? `Cashier: ${user.name}`
                    : shiftScope === 'overall'
                      ? 'Store-wide POS & Online Totals'
                      : `Cashier: ${
                          cashierSummaries.find((c) => String(c.cashierId) === selectedShiftCashierId)
                            ?.cashierName ??
                          shiftSummary?.cashierName ??
                          'Selected Staff'
                        }`}
                </p>
              </div>
              <button type="button" onClick={() => setShowShiftModal(false)}>
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <input
                type="date"
                value={shiftDate}
                onChange={(e) => {
                  const nextDate = e.target.value;
                  setShiftDate(nextDate);
                  loadShiftSummary(nextDate, selectedShiftCashierId);
                }}
                className="rounded-xl border border-[#DADADA] px-3 py-1.5 text-sm font-semibold text-[#0C0C0C]"
              />
              {user?.role === 'admin' && (
                <select
                  value={selectedShiftCashierId}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setSelectedShiftCashierId(nextVal);
                    loadShiftSummary(shiftDate, nextVal);
                  }}
                  className="flex-1 min-w-[180px] rounded-xl border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-semibold text-[#0C0C0C]"
                >
                  <option value="overall">Overall Store Summary</option>
                  {cashierSummaries.map((cs) => (
                    <option key={cs.cashierId} value={String(cs.cashierId)}>
                      {cs.cashierName} ({cs.role}) — {formatCurrency(cs.totalPosSalesCents)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {loadingShift || !shiftSummary ? (
              <p className="py-8 text-center text-base text-[#5B5B5B]">Loading shift totals...</p>
            ) : (
              <div className="mt-4 space-y-4 text-base">
                <div className={`grid gap-3 ${shiftScope === 'overall' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                  <div className="rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-3">
                    <p className="text-sm text-[#5B5B5B]">
                      {shiftScope === 'overall' ? 'All POS Sales' : 'My POS Sales'} ({shiftSummary.posOrdersCount})
                    </p>
                    <p className="mt-1 text-lg font-bold text-[#EE2D7A] tabular-nums">
                      {formatCurrency(shiftSummary.totalPosSalesCents)}
                    </p>
                  </div>
                  {shiftScope === 'overall' && (
                    <div className="rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-3">
                      <p className="text-sm text-[#5B5B5B]">
                        Online ({shiftSummary.onlineOrdersCount})
                      </p>
                      <p className="mt-1 text-lg font-bold text-[#0C0C0C] tabular-nums">
                        {formatCurrency(shiftSummary.onlineRevenueCents)}
                      </p>
                    </div>
                  )}
                </div>

                <dl className="space-y-2 rounded-xl border border-[#E6E6E6] p-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Cash Drawer Total</dt>
                    <dd className="font-bold tabular-nums">
                      {formatCurrency(shiftSummary.cashTotalCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">MoMo Total</dt>
                    <dd className="font-bold tabular-nums">
                      {formatCurrency(shiftSummary.momoTotalCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Card Total</dt>
                    <dd className="font-bold tabular-nums">
                      {formatCurrency(shiftSummary.cardTotalCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#5B5B5B]">Split Payments</dt>
                    <dd className="font-bold tabular-nums">
                      {formatCurrency(shiftSummary.splitTotalCents)}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#F5EBE2] pt-2 text-emerald-700">
                    <dt>Total POS Discounts</dt>
                    <dd className="font-bold tabular-nums">
                      {formatCurrency(shiftSummary.totalDiscountsCents)}
                    </dd>
                  </div>
                </dl>

                {shiftSummary.recentPosOrders && shiftSummary.recentPosOrders.length > 0 && (
                  <div>
                    <p className="mb-2 text-sm font-bold uppercase tracking-wider text-[#5B5B5B]">
                      Shift Receipts ({shiftSummary.recentPosOrders.length})
                    </p>
                    <div className="max-h-40 overflow-y-auto divide-y divide-[#F5EBE2] rounded-xl border border-[#E6E6E6] text-sm">
                      {shiftSummary.recentPosOrders.map((ord) => (
                        <div key={ord.id} className="flex items-center justify-between px-3 py-2">
                          <div>
                            <p className="font-mono-tabular font-bold text-[#0C0C0C]">
                              {ord.orderNumber}
                            </p>
                            <p className="text-[13px] text-[#5B5B5B]">
                              {ord.customerName} · {ord.paymentMethod.toUpperCase()}
                            </p>
                          </div>
                          <span className="font-bold tabular-nums text-[#0C0C0C]">
                            {formatCurrency(ord.totalCents)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function PosTerminalClient() {
  return (
    <StaffAuthGate
      allowedRoles={['admin', 'cashier']}
      title="BeauTen Mini POS"
      subtitle="Sign in with a Cashier or Admin account to operate the walk-in register."
    >
      <PosTerminalInner />
    </StaffAuthGate>
  );
}
