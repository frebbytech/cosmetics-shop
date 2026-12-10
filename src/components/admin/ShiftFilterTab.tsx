'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, Filter, Printer, RotateCcw, Search } from 'lucide-react';
import type {
  AdminUserDTO,
  CashierShiftSummaryDTO,
  OrderDTO,
  ShiftSummaryDTO,
} from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

interface ShiftFilterTabProps {
  bearerToken: string | null;
  staffUsers: AdminUserDTO[];
  onSelectOrder: (order: OrderDTO) => void;
}

type ChannelFilter = 'all' | 'pos' | 'online';
type PaymentMethodFilter = 'all' | 'cash' | 'momo' | 'card' | 'split';
type PaymentStatusFilter = 'all' | 'paid' | 'pending' | 'failed';
type OrderStatusFilter =
  | 'all'
  | 'pending'
  | 'paid'
  | 'processing'
  | 'shipped'
  | 'completed'
  | 'cancelled';

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getDefaultDates() {
  const now = new Date();
  const todayStr = formatLocalDate(now);
  const sevenDaysAgoDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
  return {
    todayStr,
    sevenDaysAgoStr: formatLocalDate(sevenDaysAgoDate),
    monthStartStr: `${todayStr.slice(0, 7)}-01`,
    yearStartStr: `${todayStr.slice(0, 4)}-01-01`,
  };
}

export function ShiftFilterTab({
  bearerToken,
  staffUsers,
  onSelectOrder,
}: ShiftFilterTabProps) {
  const defaults = useMemo(() => getDefaultDates(), []);

  const [mode, setMode] = useState<'range' | 'cumulative'>('range');
  const [startDate, setStartDate] = useState(defaults.sevenDaysAgoStr);
  const [endDate, setEndDate] = useState(defaults.todayStr);
  const [channel, setChannel] = useState<ChannelFilter>('all');
  const [cashierId, setCashierId] = useState<string>('all');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodFilter>('all');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatusFilter>('all');
  const [orderStatus, setOrderStatus] = useState<OrderStatusFilter>('all');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [overall, setOverall] = useState<ShiftSummaryDTO | null>(null);
  const [cashiers, setCashiers] = useState<CashierShiftSummaryDTO[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);

  const requestSeqRef = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activePreset = useMemo(() => {
    if (mode === 'cumulative') return 'all';
    const current = getDefaultDates();
    if (startDate === current.todayStr && endDate === current.todayStr) return 'today';
    if (startDate === current.sevenDaysAgoStr && endDate === current.todayStr) return 'week';
    if (startDate === current.monthStartStr && endDate === current.todayStr) return 'month';
    if (startDate === current.yearStartStr && endDate === current.todayStr) return 'year';
    return 'custom';
  }, [mode, startDate, endDate]);

  const executeFilterQuery = useCallback(
    async (signal?: AbortSignal) => {
      const seq = ++requestSeqRef.current;
      setLoading(true);
      setError(null);

      try {
        const headers: HeadersInit = {};
        if (bearerToken) {
          headers.Authorization = `Bearer ${bearerToken}`;
        }

        const params = new URLSearchParams({
          mode,
          channel,
          paymentMethod,
          paymentStatus,
          orderStatus,
          tzOffsetMinutes: String(new Date().getTimezoneOffset()),
        });

        if (mode === 'range') {
          const validStart = /^\d{4}-\d{2}-\d{2}$/.test(startDate)
            ? startDate
            : defaults.todayStr;
          const validEnd = /^\d{4}-\d{2}-\d{2}$/.test(endDate)
            ? endDate
            : defaults.todayStr;
          const [normalizedStart, normalizedEnd] =
            validStart <= validEnd ? [validStart, validEnd] : [validEnd, validStart];
          params.set('startDate', normalizedStart);
          params.set('endDate', normalizedEnd);
        }

        if (channel !== 'online' && cashierId !== 'all') {
          params.set('cashierId', cashierId);
        }

        if (debouncedSearch) {
          params.set('search', debouncedSearch);
        }

        const res = await fetch(`/api/pos/checkout?${params.toString()}`, {
          headers,
          cache: 'no-store',
          signal,
        });
        const data = await res.json();

        if (seq !== requestSeqRef.current) return;

        if (!res.ok || !data.success) {
          setError(data.error || 'Could not load filtered shift report.');
          return;
        }

        setOverall(data.overall ?? data.summary ?? null);
        setCashiers(data.cashierSummaries ?? []);
        setOrders(data.matchingOrders ?? []);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (seq !== requestSeqRef.current) return;
        setError('Network error loading filtered report.');
      } finally {
        if (seq === requestSeqRef.current) {
          setLoading(false);
        }
      }
    },
    [
      bearerToken,
      mode,
      startDate,
      endDate,
      channel,
      cashierId,
      paymentMethod,
      paymentStatus,
      orderStatus,
      debouncedSearch,
      defaults.todayStr,
    ]
  );

  useEffect(() => {
    const controller = new AbortController();
    executeFilterQuery(controller.signal);
    return () => controller.abort();
  }, [executeFilterQuery, refreshTick]);

  const applyPreset = (preset: 'today' | 'week' | 'month' | 'year' | 'all') => {
    const current = getDefaultDates();
    if (preset === 'all') {
      setMode('cumulative');
      return;
    }

    let fromStr = current.todayStr;
    if (preset === 'week') {
      fromStr = current.sevenDaysAgoStr;
    } else if (preset === 'month') {
      fromStr = current.monthStartStr;
    } else if (preset === 'year') {
      fromStr = current.yearStartStr;
    }

    setMode('range');
    setStartDate(fromStr);
    setEndDate(current.todayStr);
  };

  const resetAllFilters = () => {
    const current = getDefaultDates();
    setMode('range');
    setStartDate(current.sevenDaysAgoStr);
    setEndDate(current.todayStr);
    setChannel('all');
    setCashierId('all');
    setPaymentMethod('all');
    setPaymentStatus('all');
    setOrderStatus('all');
    setSearchInput('');
    setDebouncedSearch('');
    setRefreshTick((t) => t + 1);
  };

  const handleChannelChange = (nextChannel: ChannelFilter) => {
    setChannel(nextChannel);
    if (nextChannel === 'online') {
      setCashierId('all');
    }
  };

  const onlineGrossCents = overall?.onlineGrossCents ?? overall?.onlineRevenueCents ?? 0;
  const onlineCollectedCents = overall?.onlineRevenueCents ?? 0;
  const onlinePendingCents = overall?.onlinePendingCents ?? 0;
  const totalMatchingCount = overall?.totalMatchingCount ?? orders.length;

  return (
    <div className="space-y-6">
      {/* Filter Controls Card */}
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Filter className="h-4 w-4 text-[#EE2D7A]" />
            <div>
              <h2 className="text-base font-bold text-[#0F172A]">
                Date-Range Shift &amp; Sales Filter
              </h2>
              <p className="text-xs text-[#64748B]">
                Query store revenue, cashier shifts, payment statuses, and matching receipts across
                any custom date window.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'today', label: 'Today' },
                { id: 'week', label: 'Last 7 Days' },
                { id: 'month', label: 'This Month' },
                { id: 'year', label: 'This Year' },
                { id: 'all', label: 'All Time' },
              ] as const
            ).map((p) => {
              const isActive = activePreset === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyPreset(p.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors ${
                    isActive
                      ? 'border-[#EE2D7A] bg-[#EE2D7A] text-white'
                      : 'border-[#E2E8F0] bg-[#F8FAFC] text-[#0F172A] hover:border-[#EE2D7A] hover:text-[#EE2D7A]'
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === 'range' && startDate && endDate && startDate > endDate) {
              const prevStart = startDate;
              setStartDate(endDate);
              setEndDate(prevStart);
            }
            setDebouncedSearch(searchInput.trim());
            setRefreshTick((t) => t + 1);
          }}
          className="space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">
                From Date {mode === 'cumulative' ? '(All Time active)' : ''}
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setMode('range');
                    setStartDate(e.target.value);
                  }}
                  className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs font-semibold text-[#0F172A] ${
                    mode === 'cumulative'
                      ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">
                To Date {mode === 'cumulative' ? '(All Time active)' : ''}
              </label>
              <div className="relative">
                <Calendar className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    if (!e.target.value) return;
                    setMode('range');
                    setEndDate(e.target.value);
                  }}
                  className={`w-full rounded-xl border py-2 pl-9 pr-3 text-xs font-semibold text-[#0F172A] ${
                    mode === 'cumulative'
                      ? 'border-[#CBD5E1] bg-[#F8FAFC] text-[#64748B]'
                      : 'border-[#CBD5E1] bg-white'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Channel</label>
              <select
                value={channel}
                onChange={(e) => handleChannelChange(e.target.value as ChannelFilter)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="all">All Channels (POS + Online)</option>
                <option value="pos">In-Store POS Only</option>
                <option value="online">Online Storefront Only</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Staff / Cashier</label>
              <select
                value={channel === 'online' ? 'all' : cashierId}
                disabled={channel === 'online'}
                onChange={(e) => setCashierId(e.target.value)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] disabled:bg-slate-100 disabled:text-[#64748B]"
              >
                <option value="all">
                  {channel === 'online' ? 'N/A (Online Storefront)' : 'All Staff Members'}
                </option>
                {staffUsers.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.name} ({s.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as PaymentMethodFilter)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="all">All Payment Methods</option>
                <option value="cash">Cash / Cash on Delivery</option>
                <option value="momo">Mobile Money (MoMo)</option>
                <option value="card">Card</option>
                <option value="split">Split Tender</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as PaymentStatusFilter)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="all">All Payment Statuses</option>
                <option value="paid">Paid / Collected</option>
                <option value="pending">Pending Payment (COD)</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Order Status</label>
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value as OrderStatusFilter)}
                className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A]"
              >
                <option value="all">All Order Statuses</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-[#475569]">Search Orders</label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Order #, customer, phone..."
                  className="w-full rounded-xl border border-[#CBD5E1] bg-white py-2 pl-9 pr-3 text-xs font-semibold text-[#0F172A]"
                />
              </div>
            </div>

            <div className="flex items-end gap-2">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#EE2D7A] px-3 py-2 text-xs font-bold text-white hover:bg-[#0F172A] disabled:opacity-50"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{loading ? 'Filtering...' : 'Apply Filter'}</span>
              </button>
              <button
                type="button"
                onClick={resetAllFilters}
                title="Reset all filters"
                className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#CBD5E1] bg-white px-3 py-2 text-xs font-bold text-[#475569] hover:border-[#0F172A] hover:text-[#0F172A]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-700">
            {error}
          </div>
        )}
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-semibold text-[#64748B]">
            POS Revenue ({overall?.date ?? (mode === 'cumulative' ? 'All Time' : `${startDate} to ${endDate}`)})
          </p>
          <p className="mt-2 text-2xl font-bold text-[#EE2D7A] tabular-nums">
            {formatCurrency(overall?.totalPosSalesCents ?? 0)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {overall?.posOrdersCount ?? 0} POS receipts
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-semibold text-[#64748B]">Cash + MoMo Tenders (POS)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency((overall?.cashTotalCents ?? 0) + (overall?.momoTotalCents ?? 0))}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            Cash {formatCurrency(overall?.cashTotalCents ?? 0)} · MoMo{' '}
            {formatCurrency(overall?.momoTotalCents ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-semibold text-[#64748B]">Card + Split + Discounts (POS)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency((overall?.cardTotalCents ?? 0) + (overall?.splitTotalCents ?? 0))}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            Discounts {formatCurrency(overall?.totalDiscountsCents ?? 0)}
          </p>
        </div>

        <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5">
          <p className="text-xs font-semibold text-[#64748B]">Online Storefront (Range)</p>
          <p className="mt-2 text-2xl font-bold text-[#0F172A] tabular-nums">
            {formatCurrency(onlineGrossCents)}
          </p>
          <p className="mt-1 text-xs text-[#64748B] tabular-nums">
            {overall?.onlineOrdersCount ?? 0} orders · Paid{' '}
            {formatCurrency(onlineCollectedCents)} · Pending COD{' '}
            {formatCurrency(onlinePendingCents)}
          </p>
        </div>
      </div>

      {/* Filtered Cashier Breakdown */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#0F172A]">
            Staff Shift Summary for Filtered Range
          </h3>
        </div>
        {channel === 'online' ? (
          <div className="px-5 py-6 text-xs text-[#64748B]">
            Staff cashier shift breakdown applies to In-Store POS sales only. Switch Channel to{' '}
            <strong className="text-[#0F172A]">All Channels</strong> or{' '}
            <strong className="text-[#0F172A]">In-Store POS Only</strong> to inspect cashier shifts.
          </div>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
              <tr>
                <th className="px-4 py-3 font-semibold">Staff / Cashier</th>
                <th className="px-4 py-3 text-right font-semibold">Orders</th>
                <th className="px-4 py-3 text-right font-semibold">Cash</th>
                <th className="px-4 py-3 text-right font-semibold">MoMo</th>
                <th className="px-4 py-3 text-right font-semibold">Card</th>
                <th className="px-4 py-3 text-right font-semibold">Split</th>
                <th className="px-4 py-3 text-right font-semibold">Discounts</th>
                <th className="px-4 py-3 text-right font-semibold">Total POS</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {cashiers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-[#64748B]">
                    No staff POS records match the current filter.
                  </td>
                </tr>
              ) : (
                cashiers.map((cs) => (
                  <tr key={cs.cashierId} className="hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0F172A]">{cs.cashierName}</p>
                      <p className="text-[#64748B]">{cs.role.toUpperCase()}</p>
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
                    <td className="px-4 py-3 text-right tabular-nums text-[#64748B]">
                      {formatCurrency(cs.totalDiscountsCents)}
                    </td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0F172A]">
                      {formatCurrency(cs.totalPosSalesCents)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {/* Matching Orders in Range */}
      <div className="overflow-x-auto rounded-2xl border border-[#E2E8F0] bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#0F172A]">
            Matching Orders ({totalMatchingCount}
            {totalMatchingCount > orders.length ? `, showing ${orders.length}` : ''})
          </h3>
          <span className="text-xs text-[#64748B]">
            Click any order row to inspect or print receipt/invoice
          </span>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
            <tr>
              <th className="px-4 py-3 font-semibold">Order #</th>
              <th className="px-4 py-3 font-semibold">Channel</th>
              <th className="px-4 py-3 font-semibold">Customer</th>
              <th className="px-4 py-3 font-semibold">Payment</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Total</th>
              <th className="px-4 py-3 text-right font-semibold">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {orders.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#64748B]">
                  No orders found for the selected filter criteria.
                </td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr
                  key={order.id}
                  onClick={() => onSelectOrder(order)}
                  className="cursor-pointer hover:bg-[#F8FAFC]"
                >
                  <td className="px-4 py-3 font-mono-tabular">
                    <p className="font-bold text-[#0F172A]">{order.orderNumber}</p>
                    <p className="text-[#64748B]">
                      {new Date(order.createdAt).toLocaleString()}
                    </p>
                  </td>
                  <td className="px-4 py-3 uppercase font-semibold text-[#0F172A]">
                    {order.channel}
                    {order.cashierName ? ` · ${order.cashierName}` : ''}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#0F172A]">{order.customerName}</p>
                    {(order.customerPhone || order.customerEmail) && (
                      <p className="text-[#64748B]">
                        {order.customerPhone || order.customerEmail}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="uppercase font-semibold text-[#475569]">
                      {order.paymentMethod}
                    </p>
                    <p
                      className={`text-[11px] font-bold uppercase ${
                        order.paymentStatus === 'paid'
                          ? 'text-emerald-600'
                          : order.paymentStatus === 'failed'
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {order.paymentStatus}
                    </p>
                  </td>
                  <td className="px-4 py-3 uppercase font-semibold text-[#64748B]">
                    {order.status}
                  </td>
                  <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0F172A]">
                    {formatCurrency(order.totalCents)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectOrder(order);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1 text-xs font-bold text-[#0F172A] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Details</span>
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
