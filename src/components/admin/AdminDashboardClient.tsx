'use client';

import { ThemeToggle } from '@/components/layout/ThemeToggle';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  Bell,
  Calendar,
  Check,
  Clock,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  Filter,
  History,
  LogOut,
  MonitorSmartphone,
  Package,
  Plus,
  Power,
  Printer,
  Search,
  ShoppingBag,
  Tag,
  Truck,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AdminAlertsTab } from '@/components/admin/AdminAlertsTab';
import {
  OrderDetailPrintModal,
  type SaveDeliveryTrackingPayload,
} from '@/components/admin/OrderDetailPrintModal';
import { SalesAnalyticsPanel } from '@/components/admin/SalesAnalyticsPanel';
import { ShiftFilterTab } from '@/components/admin/ShiftFilterTab';
import { StaffAuthGate } from '@/components/admin/StaffAuthGate';
import { useAuth } from '@/components/providers/AuthProvider';
import type {
  StockMovementDTO,
  AdminAlertDTO,
  AdminUserDTO,
  CashierShiftSummaryDTO,
  CatalogCategory,
  CatalogProduct,
  CatalogVariant,
  NotificationSettingsDTO,
  OrderDTO,
  PromoCodeDTO,
  SalesAnalyticsDTO,
  ShiftSummaryDTO,
} from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

type AdminTab =
  | 'overview'
  | 'catalog'
  | 'orders'
  | 'shifts'
  | 'alerts'
  | 'promos'
  | 'staff';

/** Shrinks a photo in the browser (max 1200px, JPEG) so uploads stay small and the shop stays fast. */
async function compressPhoto(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not read the photo.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.85)
  );
  if (!blob) throw new Error('Could not process the photo.');
  return blob;
}

/** A photo address box with an Upload button and a small preview. */
function PhotoField({
  label,
  value,
  onChange,
  bearerToken,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (url: string) => void;
  bearerToken?: string | null;
  placeholder?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setErr(null);
    setBusy(true);
    try {
      const blob = await compressPhoto(file);
      const form = new FormData();
      form.append('file', new File([blob], 'photo.jpg', { type: 'image/jpeg' }));
      const headers: HeadersInit = {};
      if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;
      const res = await fetch('/api/admin/upload', { method: 'POST', headers, body: form });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setErr(data?.error || 'Upload failed.');
        return;
      }
      onChange(data.url);
    } catch {
      setErr('Could not upload this photo. Try a smaller JPEG or PNG.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <label className="mb-1 block text-sm font-bold text-[#464646]">{label}</label>
      <div className="flex items-center gap-2">
        {value ? (
          <img
            src={value}
            alt=""
            className="h-10 w-10 shrink-0 rounded-lg border border-[#E6E6E6] object-cover"
            referrerPolicy="no-referrer"
          />
        ) : null}
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 rounded-xl border border-[#DADADA] px-3 py-2 text-base"
        />
        <label
          className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#DADADA] bg-white px-3 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A] ${
            busy ? 'pointer-events-none opacity-50' : ''
          }`}
        >
          <Upload className="h-3.5 w-3.5" />
          <span>{busy ? 'Uploading' : 'Upload'}</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              void handleFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
        </label>
        {value ? (
          <button
            type="button"
            onClick={() => onChange('')}
            className="shrink-0 text-sm font-bold text-[#5B5B5B] hover:text-red-600"
          >
            Clear
          </button>
        ) : null}
      </div>
      {err && <p className="mt-1 text-sm font-semibold text-red-600">{err}</p>}
    </div>
  );
}

function AdminDashboardInner() {
  const { user, bearerToken, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [categories, setCategories] = useState<CatalogCategory[]>([]);
  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [promos, setPromos] = useState<PromoCodeDTO[]>([]);
  const [usersList, setUsersList] = useState<AdminUserDTO[]>([]);
  const [dbConnected, setDbConnected] = useState<boolean>(false);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  const [catalogSearch, setCatalogSearch] = useState('');
  const [catalogStatusFilter, setCatalogStatusFilter] = useState<'all' | 'active' | 'disabled'>('all');
  const [variantDrafts, setVariantDrafts] = useState<
    Record<number, { stock: string; priceDollars: string }>
  >({});
  const [savingVariantId, setSavingVariantId] = useState<number | null>(null);
  const [togglingProductId, setTogglingProductId] = useState<number | null>(null);

  // Edit Product Modal
  const [editingProduct, setEditingProduct] = useState<CatalogProduct | null>(null);
  const [editProdForm, setEditProdForm] = useState({
    name: '',
    brand: 'BeauTen',
    categorySlug: 'lipsticks-balms',
    description: '',
    ingredients: '',
    imageUrl: '',
    featured: false,
    trending: false,
    bestSelling: false,
    active: true,
  });
  const [savingProduct, setSavingProduct] = useState(false);
  const [editProductError, setEditProductError] = useState<string | null>(null);

  const [orderChannelFilter, setOrderChannelFilter] = useState<'all' | 'online' | 'pos'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<OrderDTO | null>(null);
  const [orderModalView, setOrderModalView] = useState<'receipt' | 'invoice' | 'tracking' | undefined>(
    undefined
  );
  const [savingTracking, setSavingTracking] = useState(false);

  // Shift Summary state
  const [shiftSubTab, setShiftSubTab] = useState<'today' | 'cumulative' | 'analytics' | 'filter'>(
    'today'
  );
  const [shiftDate, setShiftDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [overallShift, setOverallShift] = useState<ShiftSummaryDTO | null>(null);
  const [cashierSummaries, setCashierSummaries] = useState<CashierShiftSummaryDTO[]>([]);
  const [selectedCashierId, setSelectedCashierId] = useState<number | null>(null);
  const [selectedCashierShift, setSelectedCashierShift] = useState<ShiftSummaryDTO | null>(null);
  const [loadingShifts, setLoadingShifts] = useState(false);

  // Cumulative Shift Summary state
  const [cumulativeOverall, setCumulativeOverall] = useState<ShiftSummaryDTO | null>(null);
  const [cumulativeCashiers, setCumulativeCashiers] = useState<CashierShiftSummaryDTO[]>([]);
  const [selectedCumulativeCashierId, setSelectedCumulativeCashierId] = useState<number | null>(null);
  const [selectedCumulativeShift, setSelectedCumulativeShift] = useState<ShiftSummaryDTO | null>(
    null
  );
  const [loadingCumulative, setLoadingCumulative] = useState(false);

  // Sales Analytics state
  const [analytics, setAnalytics] = useState<SalesAnalyticsDTO | null>(null);
  const [loadingAnalytics, setLoadingAnalytics] = useState(false);

  // Admin COD Alerts & Notification Settings state
  const [adminAlerts, setAdminAlerts] = useState<AdminAlertDTO[]>([]);
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);
  const [alertSettings, setAlertSettings] = useState<NotificationSettingsDTO | null>(null);
  const [savingAlertSettings, setSavingAlertSettings] = useState(false);
  const [sendingTestAlert, setSendingTestAlert] = useState(false);
  const [collectingCodOrderId, setCollectingCodOrderId] = useState<number | null>(null);

  // New Product Modal
  const [showProductModal, setShowProductModal] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    brand: 'BeauTen',
    categorySlug: 'lipsticks-balms',
    description: '',
    shadeName: 'Rosewood',
    shadeHex: '#EE2D7A',
    sizeLabel: '3.8g',
    priceDollars: '24.00',
    stock: '25',
    sku: '',
    barcode: '',
    imageUrl: '/assets/imgs/trending-product/trending-product-thumb1_1.jpg',
    shadeImageUrl: '',
    featured: false,
    newBadge: true,
    draft: false,
  });
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [productModalError, setProductModalError] = useState<string | null>(null);

  // Bulk Product CSV / Excel Import Modal
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [bulkImportFile, setBulkImportFile] = useState<File | null>(null);
  const [importingBulk, setImportingBulk] = useState(false);
  const [downloadingTemplate, setDownloadingTemplate] = useState<'csv' | 'xlsx' | null>(null);
  const [bulkImportResult, setBulkImportResult] = useState<{
    saved: boolean;
    totalRows: number;
    summary: { newProducts: number; newShades: number; updatedShades: number };
    failedCount: number;
    errors: Array<{ row: number; sku?: string; name?: string; error: string }>;
    preview: Array<{ row: number; action: string; sku: string; label: string }>;
  } | null>(null);
  const [importAsDraft, setImportAsDraft] = useState(true);
  const [bulkImportError, setBulkImportError] = useState<string | null>(null);

  // Promo form
  const [promoForm, setPromoForm] = useState({
    code: '',
    discountType: 'percentage' as 'percentage' | 'fixed',
    discountValue: '15',
    minSubtotalDollars: '25',
  });
  const [creatingPromo, setCreatingPromo] = useState(false);

  // Cashier & User account management
  const [cashierForm, setCashierForm] = useState({ name: '', email: '', password: '' });
  const [creatingCashier, setCreatingCashier] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'cashier' | 'admin' | 'customer'>(
    'all'
  );
  const [togglingUserId, setTogglingUserId] = useState<number | null>(null);
  const [editingUser, setEditingUser] = useState<AdminUserDTO | null>(null);
  const [editUserForm, setEditUserForm] = useState({
    name: '',
    email: '',
    phone: '',
    role: 'cashier' as 'customer' | 'cashier' | 'admin',
    active: true,
    password: '',
  });
  const [savingUser, setSavingUser] = useState(false);
  const [editUserError, setEditUserError] = useState<string | null>(null);

  const authHeaders = useCallback((): HeadersInit => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (bearerToken) {
      headers.Authorization = `Bearer ${bearerToken}`;
    }
    return headers;
  }, [bearerToken]);

  const showNotice = (ok: boolean, text: string) => {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadShiftSummaries = useCallback(
    async (targetDate: string, cashierId?: number | null) => {
      setLoadingShifts(true);
      try {
        const headers: HeadersInit = {};
        if (bearerToken) {
          headers.Authorization = `Bearer ${bearerToken}`;
        }
        const query = new URLSearchParams({ date: targetDate });
        if (cashierId) {
          query.set('cashierId', String(cashierId));
        }
        const res = await fetch(`/api/pos/checkout?${query.toString()}`, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json();
        if (data.success) {
          if (data.overall) setOverallShift(data.overall);
          if (Array.isArray(data.cashierSummaries)) setCashierSummaries(data.cashierSummaries);
          if (cashierId && data.summary) {
            setSelectedCashierShift(data.summary);
          } else if (!cashierId) {
            setSelectedCashierShift(null);
          }
        }
      } catch {
        showNotice(false, 'Could not load shift summaries.');
      } finally {
        setLoadingShifts(false);
      }
    },
    [bearerToken]
  );

  const loadCumulativeSummaries = useCallback(
    async (cashierId?: number | null) => {
      setLoadingCumulative(true);
      try {
        const headers: HeadersInit = {};
        if (bearerToken) {
          headers.Authorization = `Bearer ${bearerToken}`;
        }
        const query = new URLSearchParams({ mode: 'cumulative' });
        if (cashierId) {
          query.set('cashierId', String(cashierId));
        }
        const res = await fetch(`/api/pos/checkout?${query.toString()}`, {
          headers,
          cache: 'no-store',
        });
        const data = await res.json();
        if (data.success) {
          if (data.overall) setCumulativeOverall(data.overall);
          if (Array.isArray(data.cashierSummaries)) setCumulativeCashiers(data.cashierSummaries);
          if (cashierId && data.summary) {
            setSelectedCumulativeShift(data.summary);
          } else if (!cashierId) {
            setSelectedCumulativeShift(null);
          }
        }
      } catch {
        showNotice(false, 'Could not load cumulative shift summaries.');
      } finally {
        setLoadingCumulative(false);
      }
    },
    [bearerToken]
  );

  const loadSalesAnalytics = useCallback(async () => {
    setLoadingAnalytics(true);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }
      const res = await fetch('/api/admin/analytics', {
        headers,
        cache: 'no-store',
      });
      const data = await res.json();
      if (data.success && data.analytics) {
        setAnalytics(data.analytics);
      }
    } catch {
      showNotice(false, 'Could not load sales analytics.');
    } finally {
      setLoadingAnalytics(false);
    }
  }, [bearerToken]);

  const loadAllData = useCallback(async () => {
    setLoading(true);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }

      const [catRes, ordRes, promoRes, usersRes, shiftRes, alertRes] = await Promise.all([
        fetch('/api/catalog?includeInactive=1', { headers, cache: 'no-store' }),
        fetch('/api/orders', { headers, cache: 'no-store' }),
        fetch('/api/promo', { headers, cache: 'no-store' }),
        fetch('/api/admin/users', { headers, cache: 'no-store' }),
        fetch(`/api/pos/checkout?date=${shiftDate}`, { headers, cache: 'no-store' }),
        fetch('/api/admin/alerts', { headers, cache: 'no-store' }),
      ]);

      const [catData, ordData, promoData, usersData, shiftData, alertData] = await Promise.all([
        catRes.json(),
        ordRes.json(),
        promoRes.json(),
        usersRes.json(),
        shiftRes.json(),
        alertRes.json(),
      ]);

      if (catData.success) {
        const prodList: CatalogProduct[] = catData.products ?? [];
        setCategories(catData.categories ?? []);
        setProducts(prodList);
        setDbConnected(Boolean(catData.dbConnected));

        const drafts: Record<number, { stock: string; priceDollars: string }> = {};
        for (const p of prodList) {
          for (const v of p.variants) {
            drafts[v.id] = {
              stock: String(v.stock),
              priceDollars: (v.priceCents / 100).toFixed(2),
            };
          }
        }
        setVariantDrafts(drafts);
      }

      if (ordData.success) {
        setOrders(ordData.orders ?? []);
      }

      if (promoData.success) {
        setPromos(promoData.promos ?? []);
      }

      if (usersData.success) {
        setUsersList(usersData.users ?? []);
      }

      if (shiftData.success) {
        setOverallShift(shiftData.overall ?? shiftData.summary ?? null);
        setCashierSummaries(shiftData.cashierSummaries ?? []);
      }

      if (alertData.success) {
        setAdminAlerts(alertData.alerts ?? []);
        setUnreadAlertsCount(alertData.unreadCount ?? 0);
        if (alertData.settings) {
          setAlertSettings(alertData.settings);
        }
      }
    } catch {
      showNotice(false, 'Failed to refresh dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [bearerToken, shiftDate]);

  useEffect(() => {
    loadAllData();
  }, [loadAllData]);

  const flatVariants = useMemo(() => {
    return products.flatMap((p) =>
      p.variants.map((v) => ({
        product: p,
        variant: v,
      }))
    );
  }, [products]);

  const filteredVariants = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return flatVariants.filter(({ product, variant }) => {
      if (catalogStatusFilter === 'active' && !product.active) return false;
      if (catalogStatusFilter === 'disabled' && product.active) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.brand.toLowerCase().includes(q) ||
        variant.shadeName.toLowerCase().includes(q) ||
        variant.sku.toLowerCase().includes(q) ||
        variant.barcode.toLowerCase().includes(q)
      );
    });
  }, [flatVariants, catalogSearch, catalogStatusFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      if (userRoleFilter !== 'all' && u.role !== userRoleFilter) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.phone ?? '').toLowerCase().includes(q)
      );
    });
  }, [usersList, userSearch, userRoleFilter]);

  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      if (orderChannelFilter !== 'all' && order.channel !== orderChannelFilter) return false;
      const q = orderSearch.trim().toLowerCase();
      if (!q) return true;
      return (
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        (order.customerEmail ?? '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderChannelFilter, orderSearch]);

  const metrics = useMemo(() => {
    const onlineOrders = orders.filter((o) => o.channel === 'online');
    const posOrders = orders.filter((o) => o.channel === 'pos');
    const totalRevenueCents = orders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalCents, 0);
    const posRevenueCents = posOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalCents, 0);
    const onlineRevenueCents = onlineOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalCents, 0);
    const lowStock = flatVariants.filter(({ variant }) => variant.stock <= 15);
    const totalUnits = flatVariants.reduce((sum, { variant }) => sum + variant.stock, 0);

    return {
      totalRevenueCents,
      posRevenueCents,
      onlineRevenueCents,
      onlineCount: onlineOrders.length,
      posCount: posOrders.length,
      lowStock,
      totalUnits,
    };
  }, [orders, flatVariants]);

  const handleSaveVariant = async (variantId: number) => {
    const draft = variantDrafts[variantId];
    if (!draft) return;
    const stock = Math.max(0, Math.round(Number(draft.stock)));
    const priceCents = Math.max(100, Math.round(Number(draft.priceDollars) * 100));
    if (Number.isNaN(stock) || Number.isNaN(priceCents)) {
      showNotice(false, 'Enter valid stock and price values.');
      return;
    }

    setSavingVariantId(variantId);
    try {
      const res = await fetch('/api/catalog/variant', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ variantId, stock, priceCents }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Could not update variant.');
        return;
      }
      setProducts((prev) =>
        prev.map((p) => ({
          ...p,
          variants: p.variants.map((v) => (v.id === variantId ? { ...v, stock, priceCents } : v)),
        }))
      );
      showNotice(true, 'Inventory & pricing updated.');
    } catch {
      showNotice(false, 'Update failed.');
    } finally {
      setSavingVariantId(null);
    }
  };

  // Add / edit a shade on an existing product
  type ShadeForm = {
    variantId: number | null;
    productId: number;
    productName: string;
    shadeName: string;
    shadeHex: string;
    sizeLabel: string;
    priceDollars: string;
    compareAtDollars: string;
    stock: string;
    sku: string;
    barcode: string;
    imageUrl: string;
    stockNote: string;
  };
  const [shadeForm, setShadeForm] = useState<ShadeForm | null>(null);
  const [shadeError, setShadeError] = useState<string | null>(null);
  const [savingShade, setSavingShade] = useState(false);
  const [confirmDeleteShade, setConfirmDeleteShade] = useState(false);
  const [historyTarget, setHistoryTarget] = useState<{ title: string; variantId: number } | null>(null);
  const [historyRows, setHistoryRows] = useState<StockMovementDTO[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  const openAddShade = (product: CatalogProduct, base?: CatalogVariant) => {
    setShadeError(null);
    setConfirmDeleteShade(false);
    setShadeForm({
      variantId: null,
      productId: product.id,
      productName: product.name,
      shadeName: '',
      shadeHex: base?.shadeHex ?? '#EE2D7A',
      sizeLabel: base?.sizeLabel ?? 'Standard',
      priceDollars: base ? (base.priceCents / 100).toFixed(2) : '',
      compareAtDollars: '',
      stock: '0',
      sku: '',
      barcode: '',
      imageUrl: '',
      stockNote: '',
    });
  };

  const openEditShade = (product: CatalogProduct, v: CatalogVariant) => {
    setShadeError(null);
    setConfirmDeleteShade(false);
    setShadeForm({
      variantId: v.id,
      productId: product.id,
      productName: product.name,
      shadeName: v.shadeName,
      shadeHex: v.shadeHex,
      sizeLabel: v.sizeLabel,
      priceDollars: (v.priceCents / 100).toFixed(2),
      compareAtDollars: v.compareAtPriceCents ? (v.compareAtPriceCents / 100).toFixed(2) : '',
      stock: String(v.stock),
      sku: v.sku,
      barcode: v.barcode,
      imageUrl: v.imageUrl ?? '',
      stockNote: '',
    });
  };

  const handleSubmitShade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shadeForm) return;
    setShadeError(null);

    const priceCents = Math.round(Number(shadeForm.priceDollars) * 100);
    const compareAtCents = shadeForm.compareAtDollars.trim()
      ? Math.round(Number(shadeForm.compareAtDollars) * 100)
      : null;
    const stock = Math.round(Number(shadeForm.stock));

    if (!shadeForm.shadeName.trim()) return setShadeError('Shade name is required.');
    if (!Number.isFinite(priceCents) || priceCents < 100) {
      return setShadeError('Price must be at least GH₵1.00.');
    }
    if (compareAtCents !== null && (!Number.isFinite(compareAtCents) || compareAtCents <= priceCents)) {
      return setShadeError('The "was" price must be higher than the selling price (or leave it empty).');
    }
    if (!Number.isFinite(stock) || stock < 0) return setShadeError('Stock must be 0 or more.');
    if (shadeForm.sku.trim().length < 2) return setShadeError('SKU must be at least 2 characters.');
    if (shadeForm.barcode.trim().length < 4) {
      return setShadeError('Barcode must be at least 4 characters.');
    }

    const payload = {
      shadeName: shadeForm.shadeName.trim(),
      shadeHex: shadeForm.shadeHex,
      sizeLabel: shadeForm.sizeLabel.trim() || 'Standard',
      priceCents,
      compareAtPriceCents: compareAtCents,
      stock,
      sku: shadeForm.sku.trim(),
      barcode: shadeForm.barcode.trim(),
      imageUrl: shadeForm.imageUrl.trim() || null,
    };

    setSavingShade(true);
    try {
      const isEdit = shadeForm.variantId !== null;
      const res = await fetch('/api/catalog/variant', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: authHeaders(),
        body: JSON.stringify(
          isEdit
            ? {
                variantId: shadeForm.variantId,
                ...payload,
                stockNote: shadeForm.stockNote.trim() || undefined,
              }
            : { productId: shadeForm.productId, ...payload }
        ),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const msg = data?.error || 'Could not save the shade.';
        setShadeError(msg);
        return;
      }
      setShadeForm(null);
      await loadAllData();
      showNotice(true, isEdit ? 'Shade updated.' : 'New shade added to the product.');
    } catch {
      setShadeError('Network error. Please try again.');
    } finally {
      setSavingShade(false);
    }
  };

  const handleDeleteShade = async () => {
    if (!shadeForm?.variantId) return;
    setSavingShade(true);
    try {
      const res = await fetch('/api/catalog/variant', {
        method: 'DELETE',
        headers: authHeaders(),
        body: JSON.stringify({ variantId: shadeForm.variantId }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setShadeError(data?.error || 'Could not delete the shade.');
        setConfirmDeleteShade(false);
        return;
      }
      setShadeForm(null);
      await loadAllData();
      showNotice(true, 'Shade deleted.');
    } catch {
      setShadeError('Network error. Please try again.');
    } finally {
      setSavingShade(false);
    }
  };

  const openStockHistory = async (product: CatalogProduct, v: CatalogVariant) => {
    setHistoryTarget({ title: `${product.name} · ${v.shadeName} (${v.sizeLabel})`, variantId: v.id });
    setHistoryRows([]);
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/catalog/variant?variantId=${v.id}&limit=50`, {
        headers: authHeaders(),
      });
      const data = await res.json().catch(() => null);
      setHistoryRows(res.ok && data?.success ? data.history : []);
    } catch {
      setHistoryRows([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setProductModalError(null);

    const name = newProd.name.trim();
    const brand = newProd.brand.trim();
    const description = newProd.description.trim();
    const shadeName = newProd.shadeName.trim();
    const sizeLabel = newProd.sizeLabel.trim() || 'Standard';
    const priceCents = Math.round(Number(newProd.priceDollars) * 100);
    const stock = Math.round(Number(newProd.stock));
    const sku = newProd.sku.trim();
    const barcode = newProd.barcode.trim();

    if (name.length < 2) {
      setProductModalError('Product name must be at least 2 characters.');
      return;
    }
    if (brand.length < 1) {
      setProductModalError('Brand is required.');
      return;
    }
    if (description.length < 5) {
      setProductModalError('Description must be at least 5 characters.');
      return;
    }
    if (shadeName.length < 1) {
      setProductModalError('Shade name is required.');
      return;
    }
    if (!Number.isFinite(priceCents) || priceCents < 100) {
      setProductModalError('Price must be at least GH₵1.00.');
      return;
    }
    if (!Number.isFinite(stock) || stock < 0) {
      setProductModalError('Opening stock must be 0 or greater.');
      return;
    }
    if (sku.length < 2) {
      setProductModalError('SKU must be at least 2 characters.');
      return;
    }
    if (barcode.length < 4) {
      setProductModalError('Barcode (EAN) must be at least 4 characters.');
      return;
    }

    setCreatingProduct(true);
    try {
      const res = await fetch('/api/catalog', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          name,
          brand,
          categorySlug: newProd.categorySlug || categories[0]?.slug || 'lipsticks-balms',
          description,
          shadeName,
          shadeHex: newProd.shadeHex,
          sizeLabel,
          priceCents,
          stock,
          sku,
          barcode,
          imageUrl: newProd.imageUrl.trim(),
          shadeImageUrl: newProd.shadeImageUrl.trim() || null,
          featured: newProd.featured,
          newBadge: newProd.newBadge,
          draft: newProd.draft,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const errMsg = data?.error || 'Failed to create product.';
        setProductModalError(errMsg);
        showNotice(false, errMsg);
        return;
      }
      setShowProductModal(false);
      setProductModalError(null);
      setNewProd({
        ...newProd,
        name: '',
        description: '',
        sku: '',
        barcode: '',
        shadeImageUrl: '',
        draft: false,
      });
      await loadAllData();
      showNotice(true, 'New product & shade variant added to catalog.');
    } catch {
      const errMsg = 'Network error adding product. Please try again.';
      setProductModalError(errMsg);
      showNotice(false, errMsg);
    } finally {
      setCreatingProduct(false);
    }
  };

  const handleDownloadProductTemplate = async (format: 'csv' | 'xlsx') => {
    setDownloadingTemplate(format);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }
      const res = await fetch(`/api/catalog/import?format=${format}`, {
        headers,
        cache: 'no-store',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => null);
        showNotice(false, err?.error || 'Could not download sample template.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `beauten-products-template.${format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showNotice(true, `Downloaded ${format.toUpperCase()} sample product template.`);
    } catch {
      showNotice(false, 'Network error downloading sample template.');
    } finally {
      setDownloadingTemplate(null);
    }
  };

  const handleBulkImportSubmit = async (mode: 'preview' | 'apply') => {
    if (!bulkImportFile) {
      setBulkImportError('Select a .csv or .xlsx file first.');
      return;
    }

    setImportingBulk(true);
    setBulkImportError(null);
    if (mode === 'preview') setBulkImportResult(null);

    try {
      const formData = new FormData();
      formData.append('file', bulkImportFile);
      formData.append('mode', mode);
      formData.append('asDraft', String(importAsDraft));

      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }

      const res = await fetch('/api/catalog/import', {
        method: 'POST',
        headers,
        body: formData,
      });
      const data = await res.json();

      if (data.summary) {
        setBulkImportResult({
          saved: Boolean(data.saved),
          totalRows: data.totalRows ?? 0,
          summary: data.summary,
          failedCount: data.failedCount ?? 0,
          errors: Array.isArray(data.errors) ? data.errors : [],
          preview: Array.isArray(data.preview) ? data.preview : [],
        });
        if (data.saved) {
          await loadAllData();
          showNotice(true, `Import complete: ${data.importedCount} row(s) saved.`);
        } else if (data.error) {
          setBulkImportError(data.error);
        }
      } else {
        setBulkImportError(data.error || 'Bulk import failed.');
        showNotice(false, data.error || 'Bulk import failed.');
      }
    } catch {
      setBulkImportError('Network error uploading product spreadsheet.');
      showNotice(false, 'Network error uploading product spreadsheet.');
    } finally {
      setImportingBulk(false);
    }
  };

  const handleOrderStatusChange = async (orderId: number, status: OrderDTO['status']) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ orderId, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Could not update order status.');
        return;
      }
      if (data.order) {
        const updated: OrderDTO = data.order;
        setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)));
        setSelectedOrder((prev) => (prev && prev.id === orderId ? updated : prev));
      } else {
        setOrders((prev) =>
          prev.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status,
                  paymentStatus: status === 'paid' ? 'paid' : o.paymentStatus,
                  amountTenderedCents: status === 'paid' ? o.totalCents : o.amountTenderedCents,
                }
              : o
          )
        );
        setSelectedOrder((prev) =>
          prev && prev.id === orderId
            ? {
                ...prev,
                status,
                paymentStatus: status === 'paid' ? 'paid' : prev.paymentStatus,
                amountTenderedCents: status === 'paid' ? prev.totalCents : prev.amountTenderedCents,
              }
            : prev
        );
      }
      showNotice(true, `Order status set to ${status}.`);
    } catch {
      showNotice(false, 'Status update failed.');
    }
  };

  const handleSaveDeliveryTracking = async (
    payload: SaveDeliveryTrackingPayload
  ): Promise<{ ok: boolean; message?: string }> => {
    setSavingTracking(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          action: 'update_tracking',
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        const errMsg = data.error || 'Could not save delivery tracking.';
        showNotice(false, errMsg);
        return { ok: false, message: errMsg };
      }

      const updated: OrderDTO = data.order;
      setOrders((prev) => prev.map((o) => (o.id === payload.orderId ? updated : o)));
      setSelectedOrder((prev) => (prev && prev.id === payload.orderId ? updated : prev));

      const notif = data.notification as
        | {
            emailStatus?: string;
            smsStatus?: string;
          }
        | undefined;
      const notifSummary = payload.notifyCustomer
        ? ` Email: ${notif?.emailStatus ?? 'skipped'} · SMS: ${notif?.smsStatus ?? 'skipped'}.`
        : '';
      const message = `Delivery tracking updated for ${updated.orderNumber}.${notifSummary}`;
      showNotice(true, message);
      return { ok: true, message };
    } catch {
      const errMsg = 'Network error saving delivery update.';
      showNotice(false, errMsg);
      return { ok: false, message: errMsg };
    } finally {
      setSavingTracking(false);
    }
  };

  const handleCollectCodPayment = async (orderId: number) => {
    setCollectingCodOrderId(orderId);
    try {
      const res = await fetch('/api/orders', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'collect_cod_payment', orderId }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.order) {
        showNotice(false, data.error || 'Could not record COD cash collection.');
        return;
      }
      const updatedOrder: OrderDTO = data.order;
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updatedOrder : o)));
      setSelectedOrder((prev) => (prev && prev.id === orderId ? updatedOrder : prev));
      showNotice(true, `Cash payment collected for ${updatedOrder.orderNumber}.`);
    } catch {
      showNotice(false, 'Failed recording cash collection.');
    } finally {
      setCollectingCodOrderId(null);
    }
  };

  const handleUpdateAlertSettings = async (patch: {
    emailEnabled?: boolean;
    smsEnabled?: boolean;
    customEmails?: string[];
    customPhones?: string[];
  }) => {
    setSavingAlertSettings(true);
    try {
      const res = await fetch('/api/admin/alerts', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'update_settings', ...patch }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Could not save alert settings.');
        return;
      }
      if (data.settings) {
        setAlertSettings(data.settings);
      }
      showNotice(true, 'Admin alert preferences saved.');
    } catch {
      showNotice(false, 'Failed updating alert preferences.');
    } finally {
      setSavingAlertSettings(false);
    }
  };

  const handleMarkAlertsRead = async (alertId?: number) => {
    try {
      const res = await fetch('/api/admin/alerts', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'mark_read', alertId }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setAdminAlerts(data.alerts ?? []);
        setUnreadAlertsCount(data.unreadCount ?? 0);
      }
    } catch {
      showNotice(false, 'Could not mark alerts read.');
    }
  };

  const handleSendTestAlert = async () => {
    setSendingTestAlert(true);
    try {
      const res = await fetch('/api/admin/alerts', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ action: 'send_test' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Failed sending test alert.');
        return;
      }
      if (data.alerts) setAdminAlerts(data.alerts);
      if (typeof data.unreadCount === 'number') setUnreadAlertsCount(data.unreadCount);
      if (data.settings) setAlertSettings(data.settings);
      showNotice(true, 'Test COD alert processed — inspect Email & SMS statuses below.');
    } catch {
      showNotice(false, 'Failed triggering test alert.');
    } finally {
      setSendingTestAlert(false);
    }
  };

  const handleCreatePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPromo(true);
    try {
      const val =
        promoForm.discountType === 'fixed'
          ? Math.round(Number(promoForm.discountValue) * 100)
          : Math.round(Number(promoForm.discountValue));
      const minSubtotalCents = Math.round(Number(promoForm.minSubtotalDollars) * 100);

      const res = await fetch('/api/promo', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          action: 'create',
          code: promoForm.code.trim().toUpperCase(),
          discountType: promoForm.discountType,
          discountValue: val,
          minSubtotalCents,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Promo creation failed.');
        return;
      }
      setPromos((prev) => [data.promo, ...prev]);
      setPromoForm({ code: '', discountType: 'percentage', discountValue: '15', minSubtotalDollars: '25' });
      showNotice(true, 'Promo code created.');
    } catch {
      showNotice(false, 'Could not create promo code.');
    } finally {
      setCreatingPromo(false);
    }
  };

  const handlePublishProduct = async (product: CatalogProduct) => {
    setTogglingProductId(product.id);
    try {
      const res = await fetch('/api/catalog', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ productId: product.id, draft: false }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Could not publish the product.');
        return;
      }
      setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, draft: false } : p)));
      showNotice(true, `${product.name} is published${product.active ? ' and visible in /shop' : ' (still disabled)'}.`);
    } catch {
      showNotice(false, 'Failed to publish the product.');
    } finally {
      setTogglingProductId(null);
    }
  };

  const handleToggleProductActive = async (product: CatalogProduct) => {
    setTogglingProductId(product.id);
    const nextActive = !product.active;
    try {
      const res = await fetch('/api/catalog', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ productId: product.id, active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showNotice(false, data.error || 'Could not update product status.');
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, active: nextActive } : p))
      );
      showNotice(
        true,
        nextActive
          ? `${product.name} enabled and visible in /shop.`
          : `${product.name} disabled and hidden from /shop.`
      );
    } catch {
      showNotice(false, 'Failed to update product status.');
    } finally {
      setTogglingProductId(null);
    }
  };

  const openEditProductModal = (product: CatalogProduct) => {
    setEditProductError(null);
    setEditingProduct(product);
    setEditProdForm({
      name: product.name,
      brand: product.brand,
      categorySlug: product.categorySlug,
      description: product.description,
      ingredients: product.ingredients,
      imageUrl: product.imageUrl,
      featured: product.featured,
      trending: product.trending,
      bestSelling: product.bestSelling,
      active: product.active,
    });
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setEditProductError(null);

    const name = editProdForm.name.trim();
    const brand = editProdForm.brand.trim();
    const description = editProdForm.description.trim();
    if (name.length < 2) {
      setEditProductError('Product name must be at least 2 characters.');
      return;
    }
    if (brand.length < 1) {
      setEditProductError('Brand is required.');
      return;
    }
    if (description.length < 5) {
      setEditProductError('Description must be at least 5 characters.');
      return;
    }

    setSavingProduct(true);
    try {
      const res = await fetch('/api/catalog', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({
          productId: editingProduct.id,
          name,
          brand,
          categorySlug: editProdForm.categorySlug,
          description,
          ingredients: editProdForm.ingredients.trim(),
          imageUrl: editProdForm.imageUrl.trim(),
          featured: editProdForm.featured,
          trending: editProdForm.trending,
          bestSelling: editProdForm.bestSelling,
          active: editProdForm.active,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        const errMsg = data?.error || 'Could not update product.';
        setEditProductError(errMsg);
        showNotice(false, errMsg);
        return;
      }
      setEditingProduct(null);
      setEditProductError(null);
      await loadAllData();
      showNotice(true, 'Product details updated.');
    } catch {
      const errMsg = 'Failed saving product edits.';
      setEditProductError(errMsg);
      showNotice(false, errMsg);
    } finally {
      setSavingProduct(false);
    }
  };

  const handleCreateCashier = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCashier(true);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          action: 'create_cashier',
          name: cashierForm.name.trim(),
          email: cashierForm.email.trim(),
          password: cashierForm.password,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        showNotice(false, data.error || 'Could not create cashier account.');
        return;
      }
      setCashierForm({ name: '', email: '', password: '' });
      await loadAllData();
      showNotice(true, `Cashier account created for ${data.user.email}.`);
    } catch {
      showNotice(false, 'Request failed.');
    } finally {
      setCreatingCashier(false);
    }
  };

  const handleToggleUserActive = async (targetUser: AdminUserDTO) => {
    setTogglingUserId(targetUser.id);
    const nextActive = !targetUser.active;
    try {
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ userId: targetUser.id, active: nextActive }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.user) {
        showNotice(false, data.error || 'Could not update user status.');
        return;
      }
      setUsersList((prev) => prev.map((u) => (u.id === targetUser.id ? data.user : u)));
      await loadShiftSummaries(shiftDate, selectedCashierId);
      showNotice(
        true,
        nextActive ? `${targetUser.name} account enabled.` : `${targetUser.name} account disabled.`
      );
    } catch {
      showNotice(false, 'Failed updating user status.');
    } finally {
      setTogglingUserId(null);
    }
  };

  const openEditUserModal = (targetUser: AdminUserDTO) => {
    setEditUserError(null);
    setEditingUser(targetUser);
    setEditUserForm({
      name: targetUser.name,
      email: targetUser.email,
      phone: targetUser.phone ?? '',
      role: targetUser.role,
      active: targetUser.active,
      password: '',
    });
  };

  const handleSaveEditedUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditUserError(null);
    setSavingUser(true);
    try {
      const payload: Record<string, unknown> = {
        userId: editingUser.id,
        name: editUserForm.name.trim(),
        email: editUserForm.email.trim(),
        phone: editUserForm.phone.trim() || null,
        role: editUserForm.role,
        active: editUserForm.active,
      };
      if (editUserForm.password.trim().length > 0) {
        payload.password = editUserForm.password.trim();
      }
      const res = await fetch('/api/admin/users', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success || !data.user) {
        const errMsg = data?.error || 'Could not save user changes.';
        setEditUserError(errMsg);
        showNotice(false, errMsg);
        return;
      }
      setUsersList((prev) => prev.map((u) => (u.id === editingUser.id ? data.user : u)));
      setEditingUser(null);
      setEditUserError(null);
      await loadShiftSummaries(shiftDate, selectedCashierId);
      showNotice(true, `Updated account for ${data.user.name}.`);
    } catch {
      const errMsg = 'Failed updating account.';
      setEditUserError(errMsg);
      showNotice(false, errMsg);
    } finally {
      setSavingUser(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] font-sans-ui text-[#0C0C0C]">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6E6E6] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-4">
            <Link href="/" className="shrink-0">
              <img loading="lazy" decoding="async"
                src="/assets/imgs/logo/logo.png"
                alt="BeauTen"
                className="h-7 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </Link>
            <span className="h-5 w-px bg-[#E6E6E6]" />
            <div>
              <p className="text-base font-bold text-[#0C0C0C]">Store Operations Admin</p>
              <p className="text-sm text-[#5B5B5B]">
                <span className="inline-flex items-center gap-1">
                  <Database className="h-3 w-3" />
                  {dbConnected ? 'Supabase PostgreSQL' : 'Preview Store (Set DATABASE_URL for Supabase)'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle className="theme-toggle--bordered" />
            <Link
              href="/admin/pos"
              className="inline-flex items-center gap-2 rounded-xl bg-[#EE2D7A] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0C0C0C] whitespace-nowrap"
            >
              <MonitorSmartphone className="h-4 w-4" />
              <span>Open POS</span>
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E6E6] bg-white px-3.5 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A] whitespace-nowrap"
            >
              <span>Storefront</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E6E6] bg-white px-3.5 py-2 text-sm font-bold text-[#5B5B5B] hover:text-[#DC2626] whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* Tab Strip */}
        <div className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-4 sm:px-6 border-t border-[#F5EBE2]">
          {[
            { id: 'overview' as const, label: 'Overview', icon: BarChart3 },
            { id: 'catalog' as const, label: 'Catalog & Stock', icon: Package },
            { id: 'orders' as const, label: 'Orders', icon: ShoppingBag },
            { id: 'shifts' as const, label: 'Shift Summary', icon: Clock },
            {
              id: 'alerts' as const,
              label: unreadAlertsCount > 0 ? `Alerts (${unreadAlertsCount})` : 'Alerts',
              icon: Bell,
            },
            { id: 'promos' as const, label: 'Promo Codes', icon: Tag },
            { id: 'staff' as const, label: 'Users & Cashiers', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  if (item.id === 'shifts' && shiftSubTab === 'cumulative' && !cumulativeOverall) {
                    loadCumulativeSummaries(selectedCumulativeCashierId);
                  }
                  if (item.id === 'shifts' && shiftSubTab === 'analytics' && !analytics) {
                    loadSalesAnalytics();
                  }
                }}
                className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold whitespace-nowrap transition-colors ${
                  active
                    ? 'border-[#EE2D7A] text-[#EE2D7A]'
                    : 'border-transparent text-[#5B5B5B] hover:text-[#0C0C0C]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {toast && (
        <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-sm font-bold ${
              toast.ok
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-red-200 bg-red-50 text-red-700'
            }`}
          >
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)}>
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      <main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6">
        {loading ? (
          <div className="rounded-2xl border border-[#E6E6E6] bg-white p-12 text-center text-base text-[#5B5B5B]">
            Loading catalog, inventory, and orders...
          </div>
        ) : (
          <>
            {/* OVERVIEW TAB */}
            {tab === 'overview' && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                    <p className="text-sm font-semibold text-[#5B5B5B]">Combined Revenue</p>
                    <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(metrics.totalRevenueCents)}
                    </p>
                    <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                      {orders.length} total orders
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                    <p className="text-sm font-semibold text-[#5B5B5B]">Online Storefront</p>
                    <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(metrics.onlineRevenueCents)}
                    </p>
                    <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                      {metrics.onlineCount} web orders
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                    <p className="text-sm font-semibold text-[#5B5B5B]">In-Store POS Register</p>
                    <p className="mt-2 text-2xl font-bold text-[#EE2D7A] tabular-nums">
                      {formatCurrency(metrics.posRevenueCents)}
                    </p>
                    <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                      {metrics.posCount} walk-in sales
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                    <p className="text-sm font-semibold text-[#5B5B5B]">Shared Stock Pool</p>
                    <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                      {metrics.totalUnits} units
                    </p>
                    <p className="mt-1 text-sm text-amber-700 font-semibold tabular-nums">
                      {metrics.lowStock.length} variants at or below 15 units
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Low stock watch */}
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-5">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0C0C0C]">Low Stock Variants</h2>
                      <button
                        type="button"
                        onClick={() => setTab('catalog')}
                        className="text-sm font-bold text-[#EE2D7A] hover:underline"
                      >
                        Edit Stock
                      </button>
                    </div>
                    {metrics.lowStock.length === 0 ? (
                      <p className="mt-4 text-base text-[#5B5B5B]">All SKUs are well stocked.</p>
                    ) : (
                      <ul className="mt-4 divide-y divide-[#F5EBE2]">
                        {metrics.lowStock.slice(0, 8).map(({ product, variant }) => (
                          <li
                            key={variant.id}
                            className="flex items-center justify-between gap-3 py-3 text-base"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-[#0C0C0C]">
                                {product.name}
                              </p>
                              <p className="text-sm text-[#5B5B5B]">
                                {variant.shadeName} · {variant.sku}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 text-sm font-bold text-amber-700 tabular-nums shrink-0">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {variant.stock} left
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Recent Unified Orders */}
                  <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-7">
                    <div className="flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0C0C0C]">Recent Activity</h2>
                      <button
                        type="button"
                        onClick={() => setTab('orders')}
                        className="text-sm font-bold text-[#EE2D7A] hover:underline"
                      >
                        All Orders
                      </button>
                    </div>
                    {orders.length === 0 ? (
                      <p className="mt-4 text-base text-[#5B5B5B]">
                        No orders yet. Place a storefront checkout or ring a walk-in sale in Mini
                        POS to see unified records here.
                      </p>
                    ) : (
                      <div className="mt-4 overflow-x-auto">
                        <table className="w-full text-left text-sm">
                          <thead className="border-b border-[#E6E6E6] text-[#5B5B5B]">
                            <tr>
                              <th className="py-2 pr-3 font-semibold">Order #</th>
                              <th className="py-2 pr-3 font-semibold">Channel</th>
                              <th className="py-2 pr-3 font-semibold">Customer</th>
                              <th className="py-2 pr-3 font-semibold">Status</th>
                              <th className="py-2 text-right font-semibold">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F5EBE2]">
                            {orders.slice(0, 8).map((o) => (
                              <tr
                                key={o.id}
                                onClick={() => setSelectedOrder(o)}
                                className="cursor-pointer hover:bg-[#FAF9F6]"
                              >
                                <td className="py-2.5 pr-3 font-mono-tabular font-bold text-[#0C0C0C]">
                                  {o.orderNumber}
                                </td>
                                <td className="py-2.5 pr-3 uppercase font-semibold text-[#464646]">
                                  {o.channel}
                                </td>
                                <td className="py-2.5 pr-3 text-[#0C0C0C]">{o.customerName}</td>
                                <td className="py-2.5 pr-3 uppercase font-semibold text-[#5B5B5B]">
                                  {o.status}
                                </td>
                                <td className="py-2.5 text-right font-bold tabular-nums text-[#0C0C0C]">
                                  {formatCurrency(o.totalCents)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* CATALOG TAB */}
            {tab === 'catalog' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E6E6] bg-white p-4">
                  <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[260px]">
                    <div className="relative flex-1 min-w-[220px]">
                      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5B5B]" />
                      <input
                        type="search"
                        value={catalogSearch}
                        onChange={(e) => setCatalogSearch(e.target.value)}
                        placeholder="Filter by product, shade, SKU, or barcode..."
                        className="w-full rounded-xl border border-[#DADADA] py-2 pl-10 pr-4 text-base focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                    <div className="flex items-center gap-1 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-1">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: 'active', label: 'Enabled' },
                          { id: 'disabled', label: 'Disabled' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setCatalogStatusFilter(opt.id)}
                          className={`rounded-lg px-3 py-1.5 text-sm font-bold transition-colors ${
                            catalogStatusFilter === opt.id
                              ? 'bg-[#0C0C0C] text-white'
                              : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={downloadingTemplate !== null}
                      onClick={() => handleDownloadProductTemplate('xlsx')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#DADADA] bg-white px-3.5 py-2.5 text-sm font-bold text-[#0C0C0C] transition-colors hover:border-[#EE2D7A] hover:text-[#EE2D7A] disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>
                        {downloadingTemplate === 'xlsx' ? 'Preparing...' : 'Sample Template'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setBulkImportFile(null);
                        setBulkImportError(null);
                        setBulkImportResult(null);
                        setShowBulkImportModal(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C0C0C] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#EE2D7A]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Bulk Import (CSV / Excel)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProductModalError(null);
                        if (
                          categories.length > 0 &&
                          !categories.some((c) => c.slug === newProd.categorySlug)
                        ) {
                          setNewProd((prev) => ({
                            ...prev,
                            categorySlug: categories[0].slug,
                          }));
                        }
                        setShowProductModal(true);
                      }}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#EE2D7A] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#0C0C0C]"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Add Product &amp; SKU</span>
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E6E6E6] bg-white">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Product & Store Status</th>
                        <th className="px-4 py-3 font-semibold">Shade / Size</th>
                        <th className="px-4 py-3 font-semibold">SKU & Barcode</th>
                        <th className="px-4 py-3 font-semibold">Price (GH₵)</th>
                        <th className="px-4 py-3 font-semibold">Stock</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5EBE2]">
                      {filteredVariants.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-[#5B5B5B]">
                            No products match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredVariants.map(({ product, variant }) => {
                          const draft = variantDrafts[variant.id] ?? {
                            stock: String(variant.stock),
                            priceDollars: (variant.priceCents / 100).toFixed(2),
                          };
                          return (
                            <tr
                              key={variant.id}
                              className={
                                product.active
                                  ? 'hover:bg-[#FAF9F6]'
                                  : 'bg-slate-50/90 opacity-85 hover:bg-slate-100/80'
                              }
                            >
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-3">
                                  <img loading="lazy" decoding="async"
                                    src={variant.imageUrl || product.imageUrl}
                                    alt={product.name}
                                    className={`h-10 w-10 rounded-lg object-cover border border-[#E6E6E6] ${
                                      product.active ? '' : 'grayscale'
                                    }`}
                                    referrerPolicy="no-referrer"
                                  />
                                  <div className="min-w-0">
                                    <p className="font-bold text-[#0C0C0C]">{product.name}</p>
                                    <p className="text-[#5B5B5B]">
                                      {product.brand} · {product.categoryName}
                                    </p>
                                    <p
                                      className={`mt-0.5 text-[13px] font-bold ${
                                        product.draft
                                          ? 'text-amber-700'
                                          : product.active
                                            ? 'text-emerald-700'
                                            : 'text-red-600'
                                      }`}
                                    >
                                      {product.draft
                                        ? 'Draft (hidden until published)'
                                        : product.active
                                          ? 'Enabled (Visible in /shop)'
                                          : 'Disabled (Hidden in /shop)'}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                                    style={{ backgroundColor: variant.shadeHex }}
                                  />
                                  <span className="font-semibold text-[#0C0C0C]">
                                    {variant.shadeName}
                                  </span>
                                  <span className="text-[#5B5B5B]">· {variant.sizeLabel}</span>
                                </div>
                              </td>
                              <td className="px-4 py-3 font-mono-tabular text-[#464646]">
                                <p className="font-semibold text-[#0C0C0C]">{variant.sku}</p>
                                <p>{variant.barcode}</p>
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  step="0.01"
                                  min="1"
                                  value={draft.priceDollars}
                                  onChange={(e) =>
                                    setVariantDrafts((prev) => ({
                                      ...prev,
                                      [variant.id]: { ...draft, priceDollars: e.target.value },
                                    }))
                                  }
                                  className="w-24 rounded-lg border border-[#DADADA] px-2.5 py-1.5 font-mono-tabular text-sm font-semibold focus:border-[#EE2D7A] focus:outline-none"
                                />
                              </td>
                              <td className="px-4 py-3">
                                <input
                                  type="number"
                                  min="0"
                                  value={draft.stock}
                                  onChange={(e) =>
                                    setVariantDrafts((prev) => ({
                                      ...prev,
                                      [variant.id]: { ...draft, stock: e.target.value },
                                    }))
                                  }
                                  className={`w-20 rounded-lg border px-2.5 py-1.5 font-mono-tabular text-sm font-bold focus:border-[#EE2D7A] focus:outline-none ${
                                    Number(draft.stock) <= 15
                                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                                      : 'border-[#DADADA] text-[#0C0C0C]'
                                  }`}
                                />
                              </td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={savingVariantId === variant.id}
                                    onClick={() => handleSaveVariant(variant.id)}
                                    className="inline-flex items-center gap-1 rounded-lg bg-[#0C0C0C] px-2.5 py-1.5 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    <span>{savingVariantId === variant.id ? 'Saving' : 'Save'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditProductModal(product)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    <span>Product</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditShade(product, variant)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                    <span>Shade</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openAddShade(product, variant)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                    <span>Add shade</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openStockHistory(product, variant)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                  >
                                    <History className="h-3.5 w-3.5" />
                                    <span>History</span>
                                  </button>
                                  {product.draft && (
                                    <button
                                      type="button"
                                      disabled={togglingProductId === product.id}
                                      onClick={() => handlePublishProduct(product)}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                                    >
                                      <Check className="h-3.5 w-3.5" />
                                      <span>Publish</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    disabled={togglingProductId === product.id}
                                    onClick={() => handleToggleProductActive(product)}
                                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-sm font-bold border disabled:opacity-50 ${
                                      product.active
                                        ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                        : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                  >
                                    <Power className="h-3.5 w-3.5" />
                                    <span>{product.active ? 'Disable' : 'Enable'}</span>
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* ORDERS TAB */}
            {tab === 'orders' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E6E6] bg-white p-4">
                  <div className="flex gap-2">
                    {(['all', 'online', 'pos'] as const).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setOrderChannelFilter(ch)}
                        className={`rounded-lg px-3.5 py-2 text-sm font-bold uppercase transition-colors ${
                          orderChannelFilter === ch
                            ? 'bg-[#0C0C0C] text-white'
                            : 'bg-[#FAF9F6] text-[#5B5B5B] hover:text-[#0C0C0C]'
                        }`}
                      >
                        {ch === 'all' ? 'All Channels' : ch}
                      </button>
                    ))}
                  </div>
                  <div className="relative min-w-[240px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5B5B5B]" />
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order #, customer..."
                      className="w-full rounded-xl border border-[#DADADA] py-2 pl-9 pr-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-[#E6E6E6] bg-white">
                  <div className="flex items-center justify-between border-b border-[#E6E6E6] px-4 py-2.5 text-sm text-[#5B5B5B]">
                    <span>Showing {filteredOrders.length} orders</span>
                    <span>Click any row to open Order Details &amp; Print (Receipt / Invoice)</span>
                  </div>
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Order #</th>
                        <th className="px-4 py-3 font-semibold">Channel</th>
                        <th className="px-4 py-3 font-semibold">Customer</th>
                        <th className="px-4 py-3 font-semibold">Items</th>
                        <th className="px-4 py-3 font-semibold">Payment</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 text-right font-semibold">Total</th>
                        <th className="px-4 py-3 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F5EBE2]">
                      {filteredOrders.length === 0 ? (
                        <tr>
                          <td colSpan={8} className="px-4 py-10 text-center text-[#5B5B5B]">
                            No orders match your filter.
                          </td>
                        </tr>
                      ) : (
                        filteredOrders.map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedOrder(order)}
                            className="cursor-pointer hover:bg-[#FAF9F6]"
                          >
                            <td className="px-4 py-3 font-mono-tabular">
                              <p className="font-bold text-[#0C0C0C]">{order.orderNumber}</p>
                              <p className="text-[#5B5B5B]">
                                {new Date(order.createdAt).toLocaleString()}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <span className="font-bold uppercase text-[#0C0C0C]">
                                {order.channel}
                              </span>
                              {order.cashierName && (
                                <p className="text-[#5B5B5B]">Cashier: {order.cashierName}</p>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#0C0C0C]">{order.customerName}</p>
                              <p className="text-[#5B5B5B]">
                                {order.customerEmail || order.customerPhone || 'Walk-in'}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-[#464646]">
                              {order.items.map((i) => `${i.productName} ×${i.quantity}`).join(', ')}
                            </td>
                            <td className="px-4 py-3 uppercase font-semibold text-[#464646]">
                              {order.paymentMethod} · {order.paymentStatus}
                            </td>
                            <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  handleOrderStatusChange(
                                    order.id,
                                    e.target.value as OrderDTO['status']
                                  )
                                }
                                className="rounded-lg border border-[#DADADA] bg-white px-2.5 py-1 text-sm font-bold text-[#0C0C0C]"
                              >
                                <option value="pending">pending</option>
                                <option value="paid">paid</option>
                                <option value="processing">processing</option>
                                <option value="shipped">shipped</option>
                                <option value="completed">completed</option>
                                <option value="cancelled">cancelled</option>
                              </select>
                              {order.courierName && (
                                <p className="mt-1 text-[13px] text-[#5B5B5B]">
                                  Rider: {order.courierName}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0C0C0C]">
                              {formatCurrency(order.totalCents)}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                {order.paymentMethod === 'cash' &&
                                  order.paymentStatus === 'pending' && (
                                    <button
                                      type="button"
                                      disabled={collectingCodOrderId === order.id}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleCollectCodPayment(order.id);
                                      }}
                                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                                    >
                                      <Banknote className="h-3.5 w-3.5" />
                                      <span>
                                        {collectingCodOrderId === order.id
                                          ? 'Saving...'
                                          : 'Collect Cash'}
                                      </span>
                                    </button>
                                  )}
                                {order.channel === 'online' && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOrderModalView('tracking');
                                      setSelectedOrder(order);
                                    }}
                                    className="inline-flex items-center gap-1 rounded-lg border border-[#EE2D7A]/40 bg-[#FFF5F8] px-2.5 py-1.5 text-sm font-bold text-[#EE2D7A] hover:bg-[#EE2D7A] hover:text-white"
                                  >
                                    <Truck className="h-3.5 w-3.5" />
                                    <span>Track</span>
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setOrderModalView(undefined);
                                    setSelectedOrder(order);
                                  }}
                                  className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span>Print</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* PROMOS TAB */}
            {tab === 'promos' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-5">
                  <h2 className="text-base font-bold text-[#0C0C0C]">Create Promo Code</h2>
                  <form onSubmit={handleCreatePromo} className="mt-4 space-y-4">
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Code
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={promoForm.code}
                        onChange={(e) =>
                          setPromoForm({ ...promoForm, code: e.target.value.toUpperCase() })
                        }
                        placeholder="ROSE15"
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base uppercase focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-sm font-bold text-[#464646]">
                          Type
                        </label>
                        <select
                          value={promoForm.discountType}
                          onChange={(e) =>
                            setPromoForm({
                              ...promoForm,
                              discountType: e.target.value as 'percentage' | 'fixed',
                            })
                          }
                          className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                        >
                          <option value="percentage">Percentage (%)</option>
                          <option value="fixed">Fixed (GH₵)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-sm font-bold text-[#464646]">
                          {promoForm.discountType === 'percentage' ? 'Percent Off' : 'Amount (GH₵)'}
                        </label>
                        <input
                          type="number"
                          min="1"
                          required
                          value={promoForm.discountValue}
                          onChange={(e) =>
                            setPromoForm({ ...promoForm, discountValue: e.target.value })
                          }
                          className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base tabular-nums"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Minimum Subtotal (GH₵)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={promoForm.minSubtotalDollars}
                        onChange={(e) =>
                          setPromoForm({ ...promoForm, minSubtotalDollars: e.target.value })
                        }
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base tabular-nums"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingPromo}
                      className="w-full rounded-xl bg-[#EE2D7A] py-2.5 text-base font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                    >
                      {creatingPromo ? 'Creating...' : 'Create Promo Code'}
                    </button>
                  </form>
                </div>

                <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-7">
                  <h2 className="text-base font-bold text-[#0C0C0C]">Active Promo Codes</h2>
                  <div className="mt-4 divide-y divide-[#F5EBE2]">
                    {promos.map((p) => (
                      <div key={p.id} className="flex items-center justify-between py-3 text-base">
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0C0C0C]">{p.code}</p>
                          <p className="text-sm text-[#5B5B5B] tabular-nums">
                            Min subtotal {formatCurrency(p.minSubtotalCents)}
                          </p>
                        </div>
                        <span className="font-bold text-[#EE2D7A] tabular-nums">
                          {p.discountType === 'percentage'
                            ? `${p.discountValue}% OFF`
                            : `${formatCurrency(p.discountValue)} OFF`}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* SHIFT SUMMARY TAB */}
            {tab === 'shifts' && (
              <div className="space-y-6">
                {/* Sub-Tabs Navigation: Today's Shift | Cumulative Summary | Sales Analytics | Filter */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6E6E6] bg-white p-3 sm:px-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'today', label: "Today's Shift" },
                        { id: 'cumulative', label: 'Cumulative Summary' },
                        { id: 'analytics', label: 'Sales Analytics' },
                        { id: 'filter', label: 'Filter' },
                      ] as const
                    ).map((sub) => (
                      <button
                        key={sub.id}
                        type="button"
                        onClick={() => {
                          setShiftSubTab(sub.id);
                          if (sub.id === 'cumulative' && !cumulativeOverall) {
                            loadCumulativeSummaries(selectedCumulativeCashierId);
                          }
                          if (sub.id === 'analytics' && !analytics) {
                            loadSalesAnalytics();
                          }
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-bold transition-colors ${
                          shiftSubTab === sub.id
                            ? 'bg-[#0C0C0C] text-white'
                            : 'bg-[#FAF9F6] text-[#5B5B5B] hover:text-[#0C0C0C]'
                        }`}
                      >
                        {sub.id === 'filter' && <Filter className="h-3.5 w-3.5" />}
                        <span>{sub.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* SUB-TAB 1: TODAY'S SHIFT */}
                {shiftSubTab === 'today' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E6E6] bg-white p-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0C0C0C]">
                          Daily Store &amp; Cashier Shift Summary
                        </h2>
                        <p className="text-sm text-[#5B5B5B]">
                          Inspect daily store collections or drill into an individual
                          cashier&apos;s shift receipts.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex items-center gap-2 rounded-xl border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-semibold text-[#0C0C0C]">
                          <Calendar className="h-4 w-4 text-[#5B5B5B]" />
                          <input
                            type="date"
                            value={shiftDate}
                            onChange={(e) => {
                              const nextDate = e.target.value;
                              setShiftDate(nextDate);
                              loadShiftSummaries(nextDate, selectedCashierId);
                            }}
                            className="bg-transparent text-sm font-bold focus:outline-none"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const today = new Date().toISOString().slice(0, 10);
                            setShiftDate(today);
                            loadShiftSummaries(today, selectedCashierId);
                          }}
                          className="rounded-xl border border-[#E6E6E6] px-3 py-2 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                        >
                          Today
                        </button>
                        <button
                          type="button"
                          disabled={loadingShifts}
                          onClick={() => loadShiftSummaries(shiftDate, selectedCashierId)}
                          className="rounded-xl bg-[#0C0C0C] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                        >
                          {loadingShifts ? 'Refreshing...' : 'Refresh'}
                        </button>
                      </div>
                    </div>

                    {/* Overall Summary Cards */}
                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Overall POS Shift Sales ({overallShift?.date ?? shiftDate})
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#EE2D7A] tabular-nums">
                          {formatCurrency(overallShift?.totalPosSalesCents ?? 0)}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          {overallShift?.posOrdersCount ?? 0} POS receipts
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">Cash + MoMo Tenders</p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(
                            (overallShift?.cashTotalCents ?? 0) +
                              (overallShift?.momoTotalCents ?? 0)
                          )}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          Cash {formatCurrency(overallShift?.cashTotalCents ?? 0)} · MoMo{' '}
                          {formatCurrency(overallShift?.momoTotalCents ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Card + Split + Discounts
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(
                            (overallShift?.cardTotalCents ?? 0) +
                              (overallShift?.splitTotalCents ?? 0)
                          )}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          Discounts {formatCurrency(overallShift?.totalDiscountsCents ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Online Storefront (Date)
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(overallShift?.onlineRevenueCents ?? 0)}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          {overallShift?.onlineOrdersCount ?? 0} online orders
                        </p>
                      </div>
                    </div>

                    {/* Individual Cashier Shift Table */}
                    <div className="overflow-x-auto rounded-2xl border border-[#E6E6E6] bg-white">
                      <div className="flex items-center justify-between border-b border-[#E6E6E6] px-5 py-3.5">
                        <h3 className="text-base font-bold text-[#0C0C0C]">
                          Individual Cashier Shift Breakdown
                        </h3>
                        {selectedCashierId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCashierId(null);
                              setSelectedCashierShift(null);
                            }}
                            className="text-sm font-bold text-[#EE2D7A] hover:underline"
                          >
                            Clear Cashier Detail
                          </button>
                        )}
                      </div>
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Staff / Cashier</th>
                            <th className="px-4 py-3 font-semibold">Status</th>
                            <th className="px-4 py-3 text-right font-semibold">Orders</th>
                            <th className="px-4 py-3 text-right font-semibold">Cash</th>
                            <th className="px-4 py-3 text-right font-semibold">MoMo</th>
                            <th className="px-4 py-3 text-right font-semibold">Card</th>
                            <th className="px-4 py-3 text-right font-semibold">Split</th>
                            <th className="px-4 py-3 text-right font-semibold">Discounts</th>
                            <th className="px-4 py-3 text-right font-semibold">Total POS</th>
                            <th className="px-4 py-3 text-right font-semibold">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5EBE2]">
                          {cashierSummaries.length === 0 ? (
                            <tr>
                              <td colSpan={10} className="px-4 py-8 text-center text-[#5B5B5B]">
                                No cashier or admin accounts registered yet.
                              </td>
                            </tr>
                          ) : (
                            cashierSummaries.map((cs) => {
                              const isSelected = selectedCashierId === cs.cashierId;
                              return (
                                <tr
                                  key={cs.cashierId}
                                  className={isSelected ? 'bg-pink-50/60' : 'hover:bg-[#FAF9F6]'}
                                >
                                  <td className="px-4 py-3">
                                    <p className="font-bold text-[#0C0C0C]">{cs.cashierName}</p>
                                    <p className="text-[#5B5B5B]">
                                      {cs.cashierEmail} · {cs.role.toUpperCase()}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3">
                                    <span
                                      className={`font-bold ${
                                        cs.active ? 'text-emerald-700' : 'text-red-600'
                                      }`}
                                    >
                                      {cs.active ? 'Enabled' : 'Disabled'}
                                    </span>
                                  </td>
                                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                    {cs.posOrdersCount}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.cashTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.momoTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.cardTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.splitTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums text-[#5B5B5B]">
                                    {formatCurrency(cs.totalDiscountsCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0C0C0C]">
                                    {formatCurrency(cs.totalPosSalesCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedCashierId(cs.cashierId);
                                        loadShiftSummaries(shiftDate, cs.cashierId);
                                      }}
                                      className={`rounded-lg px-2.5 py-1.5 text-sm font-bold ${
                                        isSelected
                                          ? 'bg-[#EE2D7A] text-white'
                                          : 'border border-[#DADADA] bg-white text-[#0C0C0C] hover:border-[#EE2D7A]'
                                      }`}
                                    >
                                      {isSelected ? 'Selected' : 'View Shift'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Selected Cashier Detail Panel */}
                    {selectedCashierId && selectedCashierShift && (
                      <div className="space-y-4 rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5EBE2] pb-3">
                          <div>
                            <h3 className="text-base font-bold text-[#0C0C0C]">
                              {cashierSummaries.find((c) => c.cashierId === selectedCashierId)
                                ?.cashierName ?? 'Cashier'}{' '}
                              — Shift Detail ({selectedCashierShift.date})
                            </h3>
                            <p className="text-sm text-[#5B5B5B]">
                              {selectedCashierShift.posOrdersCount} POS orders totaling{' '}
                              <strong className="text-[#EE2D7A]">
                                {formatCurrency(selectedCashierShift.totalPosSalesCents)}
                              </strong>
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCashierId(null);
                              setSelectedCashierShift(null);
                            }}
                            className="rounded-lg border border-[#E6E6E6] px-3 py-1.5 text-sm font-bold text-[#5B5B5B] hover:text-[#0C0C0C]"
                          >
                            Close Detail
                          </button>
                        </div>

                        {!selectedCashierShift.recentPosOrders ||
                        selectedCashierShift.recentPosOrders.length === 0 ? (
                          <p className="text-sm text-[#5B5B5B]">
                            No POS receipts recorded for this staff member on{' '}
                            {selectedCashierShift.date}.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                              <thead className="border-b border-[#E6E6E6] text-[#5B5B5B]">
                                <tr>
                                  <th className="py-2 pr-3 font-semibold">Receipt #</th>
                                  <th className="py-2 pr-3 font-semibold">Time</th>
                                  <th className="py-2 pr-3 font-semibold">Customer</th>
                                  <th className="py-2 pr-3 font-semibold">Payment</th>
                                  <th className="py-2 pr-3 font-semibold">Items</th>
                                  <th className="py-2 text-right font-semibold">Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F5EBE2]">
                                {selectedCashierShift.recentPosOrders.map((ord) => (
                                  <tr
                                    key={ord.id}
                                    onClick={() => setSelectedOrder(ord)}
                                    className="cursor-pointer hover:bg-[#FAF9F6]"
                                  >
                                    <td className="py-2.5 pr-3 font-mono-tabular font-bold text-[#0C0C0C]">
                                      {ord.orderNumber}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#5B5B5B]">
                                      {new Date(ord.createdAt).toLocaleTimeString()}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#0C0C0C]">
                                      {ord.customerName}
                                    </td>
                                    <td className="py-2.5 pr-3 uppercase font-semibold text-[#464646]">
                                      {ord.paymentMethod}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#5B5B5B]">
                                      {ord.items
                                        .map((i) => `${i.productName} ×${i.quantity}`)
                                        .join(', ')}
                                    </td>
                                    <td className="py-2.5 text-right font-bold tabular-nums text-[#0C0C0C]">
                                      {formatCurrency(ord.totalCents)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 2: CUMULATIVE SUMMARY */}
                {shiftSubTab === 'cumulative' && (
                  <div className="space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E6E6] bg-white p-4">
                      <div>
                        <h2 className="text-base font-bold text-[#0C0C0C]">
                          Cumulative Store &amp; Cashier Totals (All Time)
                        </h2>
                        <p className="text-sm text-[#5B5B5B]">
                          All-time cumulative revenue, tender totals, and staff lifetime shift
                          performance across POS and online storefront.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={loadingCumulative}
                        onClick={() => loadCumulativeSummaries(selectedCumulativeCashierId)}
                        className="rounded-xl bg-[#0C0C0C] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                      >
                        {loadingCumulative ? 'Refreshing...' : 'Refresh Cumulative'}
                      </button>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Cumulative POS Sales
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#EE2D7A] tabular-nums">
                          {formatCurrency(cumulativeOverall?.totalPosSalesCents ?? 0)}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          {cumulativeOverall?.posOrdersCount ?? 0} total POS sales
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Cumulative Cash + MoMo
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(
                            (cumulativeOverall?.cashTotalCents ?? 0) +
                              (cumulativeOverall?.momoTotalCents ?? 0)
                          )}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          Cash {formatCurrency(cumulativeOverall?.cashTotalCents ?? 0)} · MoMo{' '}
                          {formatCurrency(cumulativeOverall?.momoTotalCents ?? 0)}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Cumulative Card + Split
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(
                            (cumulativeOverall?.cardTotalCents ?? 0) +
                              (cumulativeOverall?.splitTotalCents ?? 0)
                          )}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          Total Discounts{' '}
                          {formatCurrency(cumulativeOverall?.totalDiscountsCents ?? 0)}
                        </p>
                      </div>

                      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <p className="text-sm font-semibold text-[#5B5B5B]">
                          Cumulative Online Revenue
                        </p>
                        <p className="mt-2 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                          {formatCurrency(cumulativeOverall?.onlineRevenueCents ?? 0)}
                        </p>
                        <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                          {cumulativeOverall?.onlineOrdersCount ?? 0} online orders
                        </p>
                      </div>
                    </div>

                    <div className="overflow-x-auto rounded-2xl border border-[#E6E6E6] bg-white">
                      <div className="flex items-center justify-between border-b border-[#E6E6E6] px-5 py-3.5">
                        <h3 className="text-base font-bold text-[#0C0C0C]">
                          Cumulative Cashier Performance Breakdown
                        </h3>
                        {selectedCumulativeCashierId && (
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCumulativeCashierId(null);
                              setSelectedCumulativeShift(null);
                            }}
                            className="text-sm font-bold text-[#EE2D7A] hover:underline"
                          >
                            Clear Cashier Detail
                          </button>
                        )}
                      </div>
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                          <tr>
                            <th className="px-4 py-3 font-semibold">Staff / Cashier</th>
                            <th className="px-4 py-3 text-right font-semibold">Orders</th>
                            <th className="px-4 py-3 text-right font-semibold">Cash</th>
                            <th className="px-4 py-3 text-right font-semibold">MoMo</th>
                            <th className="px-4 py-3 text-right font-semibold">Card</th>
                            <th className="px-4 py-3 text-right font-semibold">Split</th>
                            <th className="px-4 py-3 text-right font-semibold">Discounts</th>
                            <th className="px-4 py-3 text-right font-semibold">Cumulative POS</th>
                            <th className="px-4 py-3 text-right font-semibold">History</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F5EBE2]">
                          {cumulativeCashiers.length === 0 ? (
                            <tr>
                              <td colSpan={9} className="px-4 py-8 text-center text-[#5B5B5B]">
                                Loading cumulative cashier metrics...
                              </td>
                            </tr>
                          ) : (
                            cumulativeCashiers.map((cs) => {
                              const isSelected = selectedCumulativeCashierId === cs.cashierId;
                              return (
                                <tr
                                  key={cs.cashierId}
                                  className={isSelected ? 'bg-pink-50/60' : 'hover:bg-[#FAF9F6]'}
                                >
                                  <td className="px-4 py-3">
                                    <p className="font-bold text-[#0C0C0C]">{cs.cashierName}</p>
                                    <p className="text-[#5B5B5B]">
                                      {cs.cashierEmail} · {cs.role.toUpperCase()}
                                    </p>
                                  </td>
                                  <td className="px-4 py-3 text-right font-semibold tabular-nums">
                                    {cs.posOrdersCount}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.cashTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.momoTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.cardTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums">
                                    {formatCurrency(cs.splitTotalCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right tabular-nums text-[#5B5B5B]">
                                    {formatCurrency(cs.totalDiscountsCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0C0C0C]">
                                    {formatCurrency(cs.totalPosSalesCents)}
                                  </td>
                                  <td className="px-4 py-3 text-right">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSelectedCumulativeCashierId(cs.cashierId);
                                        loadCumulativeSummaries(cs.cashierId);
                                      }}
                                      className={`rounded-lg px-2.5 py-1.5 text-sm font-bold ${
                                        isSelected
                                          ? 'bg-[#EE2D7A] text-white'
                                          : 'border border-[#DADADA] bg-white text-[#0C0C0C] hover:border-[#EE2D7A]'
                                      }`}
                                    >
                                      {isSelected ? 'Selected' : 'View Receipts'}
                                    </button>
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>

                    {selectedCumulativeCashierId && selectedCumulativeShift && (
                      <div className="space-y-4 rounded-2xl border border-[#E6E6E6] bg-white p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F5EBE2] pb-3">
                          <div>
                            <h3 className="text-base font-bold text-[#0C0C0C]">
                              {cumulativeCashiers.find(
                                (c) => c.cashierId === selectedCumulativeCashierId
                              )?.cashierName ?? 'Cashier'}{' '}
                              — All-Time POS Receipts
                            </h3>
                            <p className="text-sm text-[#5B5B5B]">
                              Click any receipt row to open details or print.
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCumulativeCashierId(null);
                              setSelectedCumulativeShift(null);
                            }}
                            className="rounded-lg border border-[#E6E6E6] px-3 py-1.5 text-sm font-bold text-[#5B5B5B] hover:text-[#0C0C0C]"
                          >
                            Close Detail
                          </button>
                        </div>

                        {!selectedCumulativeShift.recentPosOrders ||
                        selectedCumulativeShift.recentPosOrders.length === 0 ? (
                          <p className="text-sm text-[#5B5B5B]">
                            No cumulative POS receipts recorded for this staff member.
                          </p>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                              <thead className="border-b border-[#E6E6E6] text-[#5B5B5B]">
                                <tr>
                                  <th className="py-2 pr-3 font-semibold">Receipt #</th>
                                  <th className="py-2 pr-3 font-semibold">Date &amp; Time</th>
                                  <th className="py-2 pr-3 font-semibold">Customer</th>
                                  <th className="py-2 pr-3 font-semibold">Payment</th>
                                  <th className="py-2 text-right font-semibold">Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#F5EBE2]">
                                {selectedCumulativeShift.recentPosOrders.map((ord) => (
                                  <tr
                                    key={ord.id}
                                    onClick={() => setSelectedOrder(ord)}
                                    className="cursor-pointer hover:bg-[#FAF9F6]"
                                  >
                                    <td className="py-2.5 pr-3 font-mono-tabular font-bold text-[#0C0C0C]">
                                      {ord.orderNumber}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#5B5B5B]">
                                      {new Date(ord.createdAt).toLocaleString()}
                                    </td>
                                    <td className="py-2.5 pr-3 text-[#0C0C0C]">
                                      {ord.customerName}
                                    </td>
                                    <td className="py-2.5 pr-3 uppercase font-semibold text-[#464646]">
                                      {ord.paymentMethod}
                                    </td>
                                    <td className="py-2.5 text-right font-bold tabular-nums text-[#0C0C0C]">
                                      {formatCurrency(ord.totalCents)}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: SALES ANALYTICS */}
                {shiftSubTab === 'analytics' && (
                  <SalesAnalyticsPanel
                    analytics={analytics}
                    loading={loadingAnalytics}
                    onRefresh={loadSalesAnalytics}
                    bearerToken={bearerToken}
                  />
                )}

                {/* SUB-TAB 4: SHIFT & ORDER FILTER */}
                {shiftSubTab === 'filter' && (
                  <ShiftFilterTab
                    bearerToken={bearerToken}
                    staffUsers={usersList.filter((u) => u.role === 'cashier' || u.role === 'admin')}
                    onSelectOrder={(ord) => {
                      setOrderModalView(undefined);
                      setSelectedOrder(ord);
                    }}
                  />
                )}
              </div>
            )}

            {/* ALERTS & NOTIFICATION SETTINGS TAB */}
            {tab === 'alerts' && (
              <AdminAlertsTab
                settings={alertSettings}
                alerts={adminAlerts}
                unreadCount={unreadAlertsCount}
                orders={orders}
                savingSettings={savingAlertSettings}
                sendingTest={sendingTestAlert}
                onUpdateSettings={handleUpdateAlertSettings}
                onMarkRead={handleMarkAlertsRead}
                onSendTestAlert={handleSendTestAlert}
                onOpenOrder={(ord) => setSelectedOrder(ord)}
              />
            )}

            {/* STAFF / USER ACCOUNTS TAB */}
            {tab === 'staff' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-4 h-fit">
                  <div className="flex items-center gap-2">
                    <UserPlus className="h-4 w-4 text-[#EE2D7A]" />
                    <h2 className="text-base font-bold text-[#0C0C0C]">Create Cashier Login</h2>
                  </div>
                  <p className="mt-1 text-sm text-[#5B5B5B]">
                    Cashier accounts operate the In-Store Mini POS register and inspect their own
                    shift summary.
                  </p>
                  <form onSubmit={handleCreateCashier} className="mt-4 space-y-4">
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Cashier Full Name
                      </label>
                      <input
                        type="text"
                        required
                        minLength={2}
                        value={cashierForm.name}
                        onChange={(e) => setCashierForm({ ...cashierForm, name: e.target.value })}
                        placeholder="Ama Mensah"
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Cashier Email
                      </label>
                      <input
                        type="email"
                        required
                        value={cashierForm.email}
                        onChange={(e) => setCashierForm({ ...cashierForm, email: e.target.value })}
                        placeholder="ama.pos@beauten.store"
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-bold text-[#464646]">
                        Initial Password
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={cashierForm.password}
                        onChange={(e) =>
                          setCashierForm({ ...cashierForm, password: e.target.value })
                        }
                        placeholder="Minimum 6 characters"
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2 text-base"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={creatingCashier}
                      className="w-full rounded-xl bg-[#0C0C0C] py-2.5 text-base font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
                    >
                      {creatingCashier ? 'Creating Cashier...' : 'Create Cashier Account'}
                    </button>
                  </form>
                </div>

                <div className="rounded-2xl border border-[#E6E6E6] bg-white p-6 lg:col-span-8 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold text-[#0C0C0C]">
                        User & Cashier Account Management
                      </h2>
                      <p className="text-sm text-[#5B5B5B]">
                        Edit profile details, switch roles, reset passwords, or enable/disable
                        access.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative min-w-[200px]">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5B5B5B]" />
                        <input
                          type="search"
                          value={userSearch}
                          onChange={(e) => setUserSearch(e.target.value)}
                          placeholder="Search name or email..."
                          className="w-full rounded-xl border border-[#DADADA] py-1.5 pl-8 pr-3 text-sm focus:border-[#EE2D7A] focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-1 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-1">
                        {(['all', 'cashier', 'admin', 'customer'] as const).map((roleOpt) => (
                          <button
                            key={roleOpt}
                            type="button"
                            onClick={() => setUserRoleFilter(roleOpt)}
                            className={`rounded-lg px-2.5 py-1 text-sm font-bold capitalize transition-colors ${
                              userRoleFilter === roleOpt
                                ? 'bg-[#0C0C0C] text-white'
                                : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
                            }`}
                          >
                            {roleOpt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[#E6E6E6] bg-[#FAF9F6] text-[#5B5B5B]">
                        <tr>
                          <th className="px-3 py-2.5 font-semibold">User</th>
                          <th className="px-3 py-2.5 font-semibold">Phone</th>
                          <th className="px-3 py-2.5 font-semibold">Role</th>
                          <th className="px-3 py-2.5 font-semibold">Status</th>
                          <th className="px-3 py-2.5 text-right font-semibold">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F5EBE2]">
                        {filteredUsers.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="px-3 py-8 text-center text-[#5B5B5B]">
                              No user accounts match your filter.
                            </td>
                          </tr>
                        ) : (
                          filteredUsers.map((account) => {
                            const isSelf = account.id === user?.id;
                            return (
                              <tr
                                key={account.id}
                                className={
                                  account.active ? 'hover:bg-[#FAF9F6]' : 'bg-slate-50 opacity-85'
                                }
                              >
                                <td className="px-3 py-3">
                                  <p className="font-bold text-[#0C0C0C]">
                                    {account.name}{' '}
                                    {isSelf && (
                                      <span className="text-[13px] font-semibold text-[#EE2D7A]">
                                        (You)
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[#5B5B5B]">{account.email}</p>
                                </td>
                                <td className="px-3 py-3 text-[#464646]">
                                  {account.phone || '—'}
                                </td>
                                <td className="px-3 py-3 uppercase font-bold text-[#0C0C0C]">
                                  {account.role}
                                </td>
                                <td className="px-3 py-3">
                                  <span
                                    className={`font-bold ${
                                      account.active ? 'text-emerald-700' : 'text-red-600'
                                    }`}
                                  >
                                    {account.active ? 'Enabled' : 'Disabled'}
                                  </span>
                                </td>
                                <td className="px-3 py-3 text-right">
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => openEditUserModal(account)}
                                      className="inline-flex items-center gap-1 rounded-lg border border-[#DADADA] bg-white px-2.5 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                                    >
                                      <Edit3 className="h-3.5 w-3.5" />
                                      <span>Edit</span>
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSelf || togglingUserId === account.id}
                                      onClick={() => handleToggleUserActive(account)}
                                      title={
                                        isSelf
                                          ? 'You cannot disable your active session'
                                          : undefined
                                      }
                                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-sm font-bold disabled:opacity-40 ${
                                        account.active
                                          ? 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                          : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                      }`}
                                    >
                                      <Power className="h-3.5 w-3.5" />
                                      <span>{account.active ? 'Disable' : 'Enable'}</span>
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Add Product Modal */}
      {showProductModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <h2 className="text-lg font-bold text-[#0C0C0C]">Add New Product & Shade Variant</h2>
              <button
                type="button"
                onClick={() => {
                  setProductModalError(null);
                  setShowProductModal(false);
                }}
              >
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <form
              noValidate
              onSubmit={handleCreateProduct}
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[#464646]">Product Name</label>
                <input
                  type="text"
                  required
                  value={newProd.name}
                  onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
                  placeholder="Velvet Rose Cheek Tint"
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Brand</label>
                <input
                  type="text"
                  required
                  value={newProd.brand}
                  onChange={(e) => setNewProd({ ...newProd, brand: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Category</label>
                <select
                  value={newProd.categorySlug}
                  onChange={(e) => setNewProd({ ...newProd, categorySlug: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[#464646]">Description</label>
                <textarea
                  rows={2}
                  required
                  value={newProd.description}
                  onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Shade Name</label>
                <input
                  type="text"
                  required
                  value={newProd.shadeName}
                  onChange={(e) => setNewProd({ ...newProd, shadeName: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Shade Hex</label>
                <input
                  type="color"
                  value={newProd.shadeHex}
                  onChange={(e) => setNewProd({ ...newProd, shadeHex: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#DADADA] p-1"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Price (GH₵)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={newProd.priceDollars}
                  onChange={(e) => setNewProd({ ...newProd, priceDollars: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">
                  Opening Stock
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={newProd.stock}
                  onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base tabular-nums"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">SKU</label>
                <input
                  type="text"
                  required
                  value={newProd.sku}
                  onChange={(e) => setNewProd({ ...newProd, sku: e.target.value.toUpperCase() })}
                  placeholder="BT-CHK-001"
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base font-mono-tabular"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Barcode (EAN)</label>
                <input
                  type="text"
                  required
                  value={newProd.barcode}
                  onChange={(e) => setNewProd({ ...newProd, barcode: e.target.value })}
                  placeholder="8901001000998"
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base font-mono-tabular"
                />
              </div>

              <div className="sm:col-span-2">
                <PhotoField
                  label="Main product photo"
                  value={newProd.imageUrl}
                  onChange={(url) => setNewProd({ ...newProd, imageUrl: url })}
                  bearerToken={bearerToken}
                  placeholder="Photo address, or use Upload"
                />
              </div>
              <div className="sm:col-span-2">
                <PhotoField
                  label="Shade photo (optional)"
                  value={newProd.shadeImageUrl}
                  onChange={(url) => setNewProd({ ...newProd, shadeImageUrl: url })}
                  bearerToken={bearerToken}
                  placeholder="Empty = use the main product photo"
                />
              </div>

              <div className="sm:col-span-2 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-[#464646]">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newProd.featured}
                    onChange={(e) => setNewProd({ ...newProd, featured: e.target.checked })}
                  />
                  Show on the home page (Featured)
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newProd.newBadge}
                    onChange={(e) => setNewProd({ ...newProd, newBadge: e.target.checked })}
                  />
                  Show &quot;New&quot; badge
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={newProd.draft}
                    onChange={(e) => setNewProd({ ...newProd, draft: e.target.checked })}
                  />
                  Save as draft (hidden until published)
                </label>
              </div>

              {productModalError && (
                <div
                  role="alert"
                  className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{productModalError}</span>
                </div>
              )}

              <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setProductModalError(null);
                    setShowProductModal(false);
                  }}
                  className="rounded-xl border border-[#E6E6E6] px-4 py-2 text-sm font-bold text-[#5B5B5B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingProduct}
                  className="rounded-xl bg-[#EE2D7A] px-5 py-2 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  {creatingProduct ? 'Saving...' : 'Save Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Shade Modal */}
      {shadeForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0C0C0C]">
                  {shadeForm.variantId ? 'Edit shade' : 'Add a shade or size'}
                </h2>
                <p className="text-sm text-[#5B5B5B]">{shadeForm.productName}</p>
              </div>
              <button type="button" onClick={() => setShadeForm(null)} aria-label="Close">
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <form onSubmit={handleSubmitShade} className="mt-4 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Shade name</label>
                <input
                  type="text"
                  required
                  value={shadeForm.shadeName}
                  onChange={(e) => setShadeForm({ ...shadeForm, shadeName: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Swatch color</label>
                <input
                  type="color"
                  value={shadeForm.shadeHex}
                  onChange={(e) => setShadeForm({ ...shadeForm, shadeHex: e.target.value })}
                  className="h-10 w-full rounded-xl border border-[#DADADA] p-1"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Size</label>
                <input
                  type="text"
                  value={shadeForm.sizeLabel}
                  onChange={(e) => setShadeForm({ ...shadeForm, sizeLabel: e.target.value })}
                  placeholder="30ml"
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Price (GH₵)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  required
                  value={shadeForm.priceDollars}
                  onChange={(e) => setShadeForm({ ...shadeForm, priceDollars: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">
                  &quot;Was&quot; price (GH₵, optional)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={shadeForm.compareAtDollars}
                  onChange={(e) => setShadeForm({ ...shadeForm, compareAtDollars: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">
                  {shadeForm.variantId ? 'Stock (units)' : 'Opening stock'}
                </label>
                <input
                  type="number"
                  min="0"
                  required
                  value={shadeForm.stock}
                  onChange={(e) => setShadeForm({ ...shadeForm, stock: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base tabular-nums"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">SKU</label>
                <input
                  type="text"
                  required
                  value={shadeForm.sku}
                  onChange={(e) => setShadeForm({ ...shadeForm, sku: e.target.value.toUpperCase() })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base font-mono-tabular"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Barcode (EAN)</label>
                <input
                  type="text"
                  required
                  value={shadeForm.barcode}
                  onChange={(e) => setShadeForm({ ...shadeForm, barcode: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base font-mono-tabular"
                />
              </div>
              <div className="sm:col-span-2">
                <PhotoField
                  label="Shade photo (optional)"
                  value={shadeForm.imageUrl}
                  onChange={(url) => setShadeForm({ ...shadeForm, imageUrl: url })}
                  bearerToken={bearerToken}
                  placeholder="Empty = use the product's main photo"
                />
              </div>
              {shadeForm.variantId !== null && (
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-sm font-bold text-[#464646]">
                    Reason for stock change (optional)
                  </label>
                  <input
                    type="text"
                    value={shadeForm.stockNote}
                    onChange={(e) => setShadeForm({ ...shadeForm, stockNote: e.target.value })}
                    placeholder="Delivery received, damaged, recount..."
                    className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                  />
                </div>
              )}

              {shadeError && (
                <div
                  role="alert"
                  className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{shadeError}</span>
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2">
                <div>
                  {shadeForm.variantId !== null &&
                    (confirmDeleteShade ? (
                      <span className="inline-flex items-center gap-2 text-sm font-bold text-red-700">
                        Delete this shade?
                        <button
                          type="button"
                          disabled={savingShade}
                          onClick={handleDeleteShade}
                          className="rounded-lg bg-red-600 px-3 py-1.5 text-white disabled:opacity-50"
                        >
                          Yes, delete
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteShade(false)}
                          className="rounded-lg border border-[#DADADA] px-3 py-1.5 text-[#5B5B5B]"
                        >
                          No
                        </button>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteShade(true)}
                        className="text-sm font-bold text-red-600 hover:underline"
                      >
                        Delete shade
                      </button>
                    ))}
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => setShadeForm(null)}
                    className="rounded-xl border border-[#E6E6E6] px-4 py-2 text-sm font-bold text-[#5B5B5B]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingShade}
                    className="rounded-xl bg-[#EE2D7A] px-5 py-2 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                  >
                    {savingShade ? 'Saving...' : shadeForm.variantId ? 'Save shade' : 'Add shade'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock History Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0C0C0C]">Stock history</h2>
                <p className="text-sm text-[#5B5B5B]">{historyTarget.title}</p>
              </div>
              <button type="button" onClick={() => setHistoryTarget(null)} aria-label="Close">
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>
            {historyLoading ? (
              <p className="py-8 text-center text-[#5B5B5B]">Loading...</p>
            ) : historyRows.length === 0 ? (
              <p className="py-8 text-center text-[#5B5B5B]">No stock changes recorded yet.</p>
            ) : (
              <table className="mt-3 w-full text-left text-sm">
                <thead className="text-[#5B5B5B]">
                  <tr>
                    <th className="py-2 font-semibold">When</th>
                    <th className="py-2 font-semibold">Change</th>
                    <th className="py-2 font-semibold">Left</th>
                    <th className="py-2 font-semibold">What happened</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F5EBE2]">
                  {historyRows.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2 pr-3 whitespace-nowrap text-[#464646]">
                        {new Date(row.createdAt).toLocaleString()}
                      </td>
                      <td
                        className={`py-2 pr-3 font-bold tabular-nums ${
                          row.delta < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {row.delta > 0 ? `+${row.delta}` : row.delta}
                      </td>
                      <td className="py-2 pr-3 tabular-nums">{row.stockAfter}</td>
                      <td className="py-2 text-[#464646]">
                        {{
                          sale: 'Sold',
                          restock_cancel: 'Returned (order cancelled)',
                          manual: 'Manual change',
                          created: 'Created',
                          deleted: 'Deleted',
                        }[row.reason]}
                        {row.note ? ` · ${row.note}` : ''}
                        {row.userName ? ` · ${row.userName}` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Bulk Product Import (CSV / Excel) Modal */}
      {showBulkImportModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#0C0C0C]">
                  Bulk Import Products (CSV / Excel)
                </h2>
                <p className="mt-0.5 text-sm text-[#5B5B5B]">
                  Rows with the same product name become one product with several shades. A SKU that
                  already exists is updated (empty cells keep the current value). The file is checked
                  first, and nothing is saved unless every row is valid.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkImportModal(false)}
                aria-label="Close bulk import modal"
              >
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#0C0C0C]">
                    Need the column layout? Download a sample template
                  </p>
                  <p className="mt-0.5 text-[13px] text-[#5B5B5B]">
                    Columns: name, brand, categorySlug, description, shadeName, shadeHex,
                    sizeLabel, price (GH₵), stock, sku, barcode, imageUrl, shadeImageUrl, compareAtPrice
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={downloadingTemplate !== null}
                    onClick={() => handleDownloadProductTemplate('csv')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A] disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{downloadingTemplate === 'csv' ? 'Preparing...' : 'CSV Template'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={downloadingTemplate !== null}
                    onClick={() => handleDownloadProductTemplate('xlsx')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DADADA] bg-white px-3 py-1.5 text-sm font-bold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A] disabled:opacity-50"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-700" />
                    <span>
                      {downloadingTemplate === 'xlsx' ? 'Preparing...' : 'Excel Template (.xlsx)'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleBulkImportSubmit(bulkImportResult && bulkImportResult.errors.length === 0 && !bulkImportResult.saved ? 'apply' : 'preview');
              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1.5 block text-sm font-bold text-[#464646]">
                  Select Spreadsheet (.csv or .xlsx, max 5 MB / 1,000 rows)
                </label>
                <input
                  type="file"
                  accept=".csv,.xlsx"
                  onChange={(e) => {
                    const picked = e.target.files?.[0] ?? null;
                    setBulkImportFile(picked);
                    setBulkImportError(null);
                    setBulkImportResult(null);
                  }}
                  className="block w-full rounded-xl border border-[#DADADA] bg-white px-3 py-2.5 text-sm text-[#0C0C0C] file:mr-3 file:rounded-lg file:border-0 file:bg-[#0C0C0C] file:px-3 file:py-1.5 file:text-sm file:font-bold file:text-white hover:file:bg-[#EE2D7A]"
                />
                {bulkImportFile && (
                  <p className="mt-1.5 text-sm text-[#464646]">
                    Selected: <strong>{bulkImportFile.name}</strong> (
                    {(bulkImportFile.size / 1024).toFixed(1)} KB)
                  </p>
                )}
              </div>

              {bulkImportError && (
                <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700">
                  {bulkImportError}
                </p>
              )}

              <label className="flex items-center gap-2 text-sm font-semibold text-[#464646]">
                <input
                  type="checkbox"
                  checked={importAsDraft}
                  onChange={(e) => {
                    setImportAsDraft(e.target.checked);
                    setBulkImportResult((r) => (r?.saved ? r : null));
                  }}
                />
                Save new products as drafts (hidden until you publish them)
              </label>

              {bulkImportResult && (
                <div className="space-y-3 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
                  <div className="flex flex-wrap items-center gap-4 text-sm font-bold">
                    <span className="text-[#0C0C0C]">Rows read: {bulkImportResult.totalRows}</span>
                    <span className="text-emerald-700">
                      New products: {bulkImportResult.summary.newProducts}
                    </span>
                    <span className="text-emerald-700">
                      Shades added: {bulkImportResult.summary.newShades}
                    </span>
                    <span className="text-[#0C0C0C]">
                      Shades updated: {bulkImportResult.summary.updatedShades}
                    </span>
                    {bulkImportResult.failedCount > 0 && (
                      <span className="text-red-600">Problems: {bulkImportResult.failedCount}</span>
                    )}
                  </div>

                  {bulkImportResult.saved ? (
                    <p className="text-sm font-bold text-emerald-700">
                      Saved. {importAsDraft ? 'New products are drafts: publish them from the catalog.' : ''}
                    </p>
                  ) : bulkImportResult.errors.length === 0 ? (
                    <p className="text-sm font-bold text-emerald-700">
                      The file is valid. Click &quot;Import now&quot; to save it.
                    </p>
                  ) : (
                    <p className="text-sm font-bold text-red-700">
                      Fix the problems below and upload again. Nothing is saved until every row is valid.
                    </p>
                  )}

                  {bulkImportResult.errors.length > 0 && (
                    <div className="max-h-48 overflow-y-auto rounded-lg border border-red-200 bg-white p-3">
                      <ul className="space-y-1.5 text-sm text-[#464646]">
                        {bulkImportResult.errors.map((errItem, idx) => (
                          <li key={`${errItem.row}-${idx}`}>
                            <strong className="text-[#0C0C0C]">Row {errItem.row}</strong>
                            {errItem.sku ? ` (${errItem.sku})` : ''}
                            {errItem.name ? ` — ${errItem.name}` : ''}: {errItem.error}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {bulkImportResult.preview.length > 0 && bulkImportResult.errors.length === 0 && (
                    <div className="max-h-40 overflow-y-auto rounded-lg border border-[#E6E6E6] bg-white p-3">
                      <ul className="space-y-1 text-sm text-[#464646]">
                        {bulkImportResult.preview.map((p) => (
                          <li key={`${p.row}-${p.sku}`}>
                            <strong className="text-[#0C0C0C]">Row {p.row}</strong> ·{' '}
                            {{
                              create_product: 'New product',
                              add_shade: 'New shade',
                              update_shade: 'Update',
                            }[p.action] ?? p.action}{' '}
                            · {p.label} ({p.sku})
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBulkImportModal(false)}
                  className="rounded-xl border border-[#E6E6E6] px-4 py-2 text-sm font-bold text-[#5B5B5B]"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={importingBulk || !bulkImportFile}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#EE2D7A] px-5 py-2 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>
                    {importingBulk
                      ? 'Working...'
                      : bulkImportResult && bulkImportResult.errors.length === 0 && !bulkImportResult.saved
                        ? 'Import now'
                        : 'Check file'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Product Modal */}
      {editingProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <h2 className="text-lg font-bold text-[#0C0C0C]">Edit Product Details</h2>
              <button
                type="button"
                onClick={() => {
                  setEditProductError(null);
                  setEditingProduct(null);
                }}
              >
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            <form
              noValidate
              onSubmit={handleSaveEditedProduct}
              className="mt-4 grid gap-4 sm:grid-cols-2"
            >
              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[#464646]">Product Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editProdForm.name}
                  onChange={(e) => setEditProdForm({ ...editProdForm, name: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Brand</label>
                <input
                  type="text"
                  required
                  value={editProdForm.brand}
                  onChange={(e) => setEditProdForm({ ...editProdForm, brand: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Category</label>
                <select
                  value={editProdForm.categorySlug}
                  onChange={(e) =>
                    setEditProdForm({ ...editProdForm, categorySlug: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.slug}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <PhotoField
                  label="Main product photo"
                  value={editProdForm.imageUrl}
                  onChange={(url) => setEditProdForm({ ...editProdForm, imageUrl: url })}
                  bearerToken={bearerToken}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[#464646]">Description</label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={editProdForm.description}
                  onChange={(e) =>
                    setEditProdForm({ ...editProdForm, description: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-sm font-bold text-[#464646]">Ingredients</label>
                <textarea
                  rows={2}
                  value={editProdForm.ingredients}
                  onChange={(e) =>
                    setEditProdForm({ ...editProdForm, ingredients: e.target.value })
                  }
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div className="sm:col-span-2 grid grid-cols-2 gap-3 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-3 text-sm font-semibold text-[#0C0C0C]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editProdForm.active}
                    onChange={(e) => setEditProdForm({ ...editProdForm, active: e.target.checked })}
                    className="h-4 w-4 accent-[#EE2D7A]"
                  />
                  <span>Enabled (Visible in /shop)</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editProdForm.featured}
                    onChange={(e) =>
                      setEditProdForm({ ...editProdForm, featured: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#EE2D7A]"
                  />
                  <span>Featured</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editProdForm.trending}
                    onChange={(e) =>
                      setEditProdForm({ ...editProdForm, trending: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#EE2D7A]"
                  />
                  <span>Trending</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editProdForm.bestSelling}
                    onChange={(e) =>
                      setEditProdForm({ ...editProdForm, bestSelling: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#EE2D7A]"
                  />
                  <span>Best Selling</span>
                </label>
              </div>

              {editProductError && (
                <div
                  role="alert"
                  className="sm:col-span-2 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{editProductError}</span>
                </div>
              )}

              <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditProductError(null);
                    setEditingProduct(null);
                  }}
                  className="rounded-xl border border-[#E6E6E6] px-4 py-2 text-sm font-bold text-[#5B5B5B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="rounded-xl bg-[#EE2D7A] px-5 py-2 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  {savingProduct ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6E6E6] pb-3">
              <h2 className="text-lg font-bold text-[#0C0C0C]">Edit Account</h2>
              <button
                type="button"
                onClick={() => {
                  setEditUserError(null);
                  setEditingUser(null);
                }}
              >
                <X className="h-5 w-5 text-[#5B5B5B]" />
              </button>
            </div>

            {editUserError && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-semibold text-red-700"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{editUserError}</span>
              </div>
            )}

            <form onSubmit={handleSaveEditedUser} className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Full Name</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={editUserForm.name}
                  onChange={(e) => setEditUserForm({ ...editUserForm, name: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Email</label>
                <input
                  type="email"
                  required
                  value={editUserForm.email}
                  onChange={(e) => setEditUserForm({ ...editUserForm, email: e.target.value })}
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Phone</label>
                <input
                  type="text"
                  value={editUserForm.phone}
                  onChange={(e) => setEditUserForm({ ...editUserForm, phone: e.target.value })}
                  placeholder="+233..."
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">Role</label>
                <select
                  value={editUserForm.role}
                  disabled={editingUser.id === user?.id}
                  onChange={(e) =>
                    setEditUserForm({
                      ...editUserForm,
                      role: e.target.value as 'customer' | 'cashier' | 'admin',
                    })
                  }
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base disabled:bg-slate-100"
                >
                  <option value="cashier">Cashier</option>
                  <option value="admin">Admin</option>
                  <option value="customer">Customer</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-sm font-bold text-[#464646]">
                  New Password (optional)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={editUserForm.password}
                  onChange={(e) => setEditUserForm({ ...editUserForm, password: e.target.value })}
                  placeholder="Leave blank to keep existing password"
                  className="w-full rounded-xl border border-[#DADADA] px-3 py-2 text-base"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm font-bold text-[#0C0C0C]">
                <input
                  type="checkbox"
                  disabled={editingUser.id === user?.id}
                  checked={editUserForm.active}
                  onChange={(e) => setEditUserForm({ ...editUserForm, active: e.target.checked })}
                  className="h-4 w-4 accent-[#EE2D7A]"
                />
                <span>Account Enabled</span>
              </label>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="rounded-xl border border-[#E6E6E6] px-4 py-2 text-sm font-bold text-[#5B5B5B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="rounded-xl bg-[#EE2D7A] px-5 py-2 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  {savingUser ? 'Saving...' : 'Save Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Order Details, Delivery Tracking & Dual Print Modal */}
      <OrderDetailPrintModal
        order={selectedOrder}
        initialView={orderModalView}
        onClose={() => {
          setSelectedOrder(null);
          setOrderModalView(undefined);
        }}
        onStatusChange={handleOrderStatusChange}
        onCollectCodPayment={handleCollectCodPayment}
        onSaveDeliveryTracking={handleSaveDeliveryTracking}
        collectingCodId={collectingCodOrderId}
        savingTracking={savingTracking}
      />
    </div>
  );
}

export function AdminDashboardClient() {
  return (
    <StaffAuthGate
      allowedRoles={['admin']}
      title="BeauTen Admin Console"
      subtitle="Manage catalog inventory, online & POS orders, promotions, and cashier accounts."
    >
      <AdminDashboardInner />
    </StaffAuthGate>
  );
}
