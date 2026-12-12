'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, RefreshCw, TrendingDown, TrendingUp } from 'lucide-react';
import type { SalesAnalyticsDTO } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

interface SalesAnalyticsPanelProps {
  analytics: SalesAnalyticsDTO | null;
  loading: boolean;
  onRefresh: () => void;
  bearerToken?: string | null;
}

export function SalesAnalyticsPanel({
  analytics,
  loading,
  onRefresh,
  bearerToken,
}: SalesAnalyticsPanelProps) {
  const [hoveredWeekIdx, setHoveredWeekIdx] = useState<number | null>(null);
  const [hoveredMonthIdx, setHoveredMonthIdx] = useState<number | null>(null);
  const [exportChannel, setExportChannel] = useState<'all' | 'pos' | 'online'>('all');
  const [exportingFormat, setExportingFormat] = useState<'csv' | 'xlsx' | null>(null);
  const [exportFeedback, setExportFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleExportOrders = async (format: 'csv' | 'xlsx') => {
    setExportingFormat(format);
    setExportFeedback(null);
    try {
      const headers: HeadersInit = {};
      if (bearerToken) {
        headers.Authorization = `Bearer ${bearerToken}`;
      }
      const res = await fetch(
        `/api/admin/orders/export?format=${format}&channel=${exportChannel}`,
        { headers, cache: 'no-store' }
      );
      if (!res.ok) {
        const errData = await res.json().catch(() => null);
        setExportFeedback({
          ok: false,
          text: errData?.error || 'Could not export orders.',
        });
        return;
      }

      const blob = await res.blob();
      const disposition = res.headers.get('Content-Disposition') || '';
      const filenameMatch = disposition.match(/filename="([^"]+)"/i);
      const fallbackExt = format === 'xlsx' ? 'xlsx' : 'csv';
      const filename =
        filenameMatch?.[1] ||
        `beauten-orders-${exportChannel}-${new Date().toISOString().slice(0, 10)}.${fallbackExt}`;

      const objectUrl = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(objectUrl);

      setExportFeedback({
        ok: true,
        text: `Downloaded ${filename}.`,
      });
    } catch {
      setExportFeedback({
        ok: false,
        text: 'Network error while exporting orders.',
      });
    } finally {
      setExportingFormat(null);
    }
  };

  const weeklyMaxCents = useMemo(() => {
    if (!analytics) return 10000;
    const peak = Math.max(...analytics.weeklySeries.map((d) => d.totalCents), 0);
    return peak > 0 ? peak : 10000;
  }, [analytics]);

  const monthlyMaxCents = useMemo(() => {
    if (!analytics) return 10000;
    const peak = Math.max(...analytics.monthlySeries.map((m) => m.totalCents), 0);
    return peak > 0 ? peak : 10000;
  }, [analytics]);

  if (loading && !analytics) {
    return (
      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-12 text-center text-base text-[#5B5B5B]">
        Computing weekly growth, yearly monthly trends, and product analytics...
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="rounded-2xl border border-[#E6E6E6] bg-white p-10 text-center">
        <p className="text-base text-[#5B5B5B]">Analytics data is unavailable right now.</p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-3 rounded-xl bg-[#0C0C0C] px-4 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A]"
        >
          Retry Analytics
        </button>
      </div>
    );
  }

  const activeWeekPoint =
    hoveredWeekIdx !== null
      ? analytics.weeklySeries[hoveredWeekIdx]
      : analytics.weeklySeries.reduce(
          (best, cur) => (cur.totalCents > best.totalCents ? cur : best),
          analytics.weeklySeries[0]
        );

  const activeMonthPoint =
    hoveredMonthIdx !== null
      ? analytics.monthlySeries[hoveredMonthIdx]
      : analytics.monthlySeries.reduce(
          (best, cur) => (cur.totalCents > best.totalCents ? cur : best),
          analytics.monthlySeries[new Date().getUTCMonth()] ?? analytics.monthlySeries[0]
        );

  const { channelSplit, paymentBreakdown, topProducts, topCategories } = analytics;
  const posSharePct =
    channelSplit.totalRevenueCents > 0
      ? Math.round((channelSplit.posRevenueCents / channelSplit.totalRevenueCents) * 1000) / 10
      : 0;
  const onlineSharePct =
    channelSplit.totalRevenueCents > 0
      ? Math.round((100 - posSharePct) * 10) / 10
      : 0;

  const topProductPeak = Math.max(...topProducts.map((p) => p.revenueCents), 1);
  const topCategoryPeak = Math.max(...topCategories.map((c) => c.revenueCents), 1);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="rounded-2xl border border-[#E6E6E6] bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#0C0C0C]">
              Sales Growth &amp; Channel Performance Analytics
            </h3>
            <p className="text-sm text-[#5B5B5B]">
              Current week ({analytics.currentWeekStart} to {analytics.currentWeekEnd}) and{' '}
              {analytics.currentYear} monthly revenue momentum across POS and online storefront.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Export order channel"
              value={exportChannel}
              onChange={(e) => setExportChannel(e.target.value as 'all' | 'pos' | 'online')}
              className="rounded-xl border border-[#DADADA] bg-white px-3 py-2 text-sm font-bold text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
            >
              <option value="all">All Orders (POS + Online)</option>
              <option value="pos">POS Orders Only</option>
              <option value="online">Online Orders Only</option>
            </select>
            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExportOrders('csv')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6E6E6] bg-white px-3.5 py-2 text-sm font-bold text-[#0C0C0C] transition-colors hover:border-[#EE2D7A] hover:text-[#EE2D7A] disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportingFormat === 'csv' ? 'Exporting...' : 'Export CSV'}</span>
            </button>
            <button
              type="button"
              disabled={exportingFormat !== null}
              onClick={() => handleExportOrders('xlsx')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EE2D7A] px-3.5 py-2 text-sm font-bold text-white transition-colors hover:bg-[#0C0C0C] disabled:opacity-50"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              <span>{exportingFormat === 'xlsx' ? 'Exporting...' : 'Export Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0C0C0C] px-3.5 py-2 text-sm font-bold text-white hover:bg-[#EE2D7A] disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Refreshing...' : 'Refresh Analytics'}</span>
            </button>
          </div>
        </div>
        {exportFeedback && (
          <p
            className={`mt-2.5 text-sm font-semibold ${
              exportFeedback.ok ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {exportFeedback.text}
          </p>
        )}
      </div>

      {/* Charts Row: Current Week Daily + Current Year Monthly */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekly Sales Growth Chart (Mon - Sun) */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#5B5B5B]">
                Current Week Sales Growth (Mon–Sun)
              </p>
              <p className="mt-1 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                {formatCurrency(analytics.currentWeekTotalCents)}
              </p>
            </div>
            <div className="text-right">
              {analytics.weekGrowthPct !== null ? (
                <span
                  className={`inline-flex items-center gap-1 text-sm font-bold tabular-nums ${
                    analytics.weekGrowthPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                  }`}
                >
                  {analytics.weekGrowthPct >= 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" />
                  ) : (
                    <TrendingDown className="h-3.5 w-3.5" />
                  )}
                  {analytics.weekGrowthPct >= 0 ? '+' : ''}
                  {analytics.weekGrowthPct}% vs prior week
                </span>
              ) : (
                <span className="text-sm font-semibold text-[#5B5B5B]">
                  Prior week: {formatCurrency(analytics.previousWeekTotalCents)}
                </span>
              )}
              <div className="mt-1 flex items-center justify-end gap-3 text-[13px] text-[#5B5B5B]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#EE2D7A]" /> POS
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#0C0C0C]" /> Online
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox="0 0 360 185"
              className="h-52 w-full overflow-visible"
              role="img"
              aria-label="Current week daily sales bar chart"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 148 - ratio * 124;
                return (
                  <g key={ratio}>
                    <line
                      x1="6"
                      y1={y}
                      x2="354"
                      y2={y}
                      stroke="#F5EBE2"
                      strokeWidth="1"
                    />
                  </g>
                );
              })}

              {analytics.weeklySeries.map((pt, idx) => {
                const slotWidth = 344 / 7;
                const x = 10 + idx * slotWidth + (slotWidth - 26) / 2;
                const totalHeight = Math.round((pt.totalCents / weeklyMaxCents) * 124);
                const posHeight =
                  pt.totalCents > 0
                    ? Math.round((pt.posCents / pt.totalCents) * totalHeight)
                    : 0;
                const onlineHeight = Math.max(0, totalHeight - posHeight);
                const yOnline = 148 - totalHeight;
                const yPos = 148 - posHeight;
                const isActive = hoveredWeekIdx === idx;

                return (
                  <g
                    key={pt.date}
                    onMouseEnter={() => setHoveredWeekIdx(idx)}
                    onMouseLeave={() => setHoveredWeekIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 5}
                      y={20}
                      width={36}
                      height={150}
                      fill={isActive ? '#FAF9F6' : 'transparent'}
                      rx="6"
                    />
                    {onlineHeight > 0 && (
                      <rect
                        x={x}
                        y={yOnline}
                        width={26}
                        height={onlineHeight}
                        fill="#0C0C0C"
                        rx={posHeight === 0 ? 4 : 0}
                      />
                    )}
                    {posHeight > 0 && (
                      <rect
                        x={x}
                        y={yPos}
                        width={26}
                        height={posHeight}
                        fill="#EE2D7A"
                        rx="2"
                      />
                    )}
                    {pt.totalCents === 0 && (
                      <rect x={x} y={145} width={26} height={3} fill="#E6E6E6" rx="1.5" />
                    )}
                    <text
                      x={x + 13}
                      y={166}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isActive ? '700' : '600'}
                      fill={isActive ? '#EE2D7A' : '#5B5B5B'}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activeWeekPoint && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] px-3.5 py-2.5 text-sm">
              <span className="font-bold text-[#0C0C0C]">
                {activeWeekPoint.label} ({activeWeekPoint.date})
              </span>
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="text-[#EE2D7A] font-semibold">
                  POS: {formatCurrency(activeWeekPoint.posCents)}
                </span>
                <span className="text-[#0C0C0C] font-semibold">
                  Online: {formatCurrency(activeWeekPoint.onlineCents)}
                </span>
                <span className="font-bold text-[#0C0C0C]">
                  Total: {formatCurrency(activeWeekPoint.totalCents)} ({activeWeekPoint.ordersCount})
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Monthly Sales Growth Chart (Current Year Jan - Dec) */}
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-[#5B5B5B]">
                {analytics.currentYear} Monthly Sales Growth (Jan–Dec)
              </p>
              <p className="mt-1 text-2xl font-bold text-[#0C0C0C] tabular-nums">
                {formatCurrency(analytics.currentYearTotalCents)}
              </p>
            </div>
            <div className="text-right text-sm text-[#5B5B5B]">
              <p className="font-semibold text-[#0C0C0C]">
                Hover any month for MoM growth &amp; split
              </p>
              <div className="mt-1 flex items-center justify-end gap-3 text-[13px]">
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#EE2D7A]" /> POS
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-xs bg-[#0C0C0C]" /> Online
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4">
            <svg
              viewBox="0 0 560 185"
              className="h-52 w-full overflow-visible"
              role="img"
              aria-label="Current year monthly sales growth chart"
            >
              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = 148 - ratio * 124;
                return (
                  <line
                    key={ratio}
                    x1="8"
                    y1={y}
                    x2="552"
                    y2={y}
                    stroke="#F5EBE2"
                    strokeWidth="1"
                  />
                );
              })}

              {analytics.monthlySeries.map((pt, idx) => {
                const slotWidth = 536 / 12;
                const x = 12 + idx * slotWidth + (slotWidth - 24) / 2;
                const totalHeight = Math.round((pt.totalCents / monthlyMaxCents) * 124);
                const posHeight =
                  pt.totalCents > 0
                    ? Math.round((pt.posCents / pt.totalCents) * totalHeight)
                    : 0;
                const onlineHeight = Math.max(0, totalHeight - posHeight);
                const yOnline = 148 - totalHeight;
                const yPos = 148 - posHeight;
                const isActive = hoveredMonthIdx === idx;

                return (
                  <g
                    key={pt.monthKey}
                    onMouseEnter={() => setHoveredMonthIdx(idx)}
                    onMouseLeave={() => setHoveredMonthIdx(null)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={x - 5}
                      y={20}
                      width={34}
                      height={150}
                      fill={isActive ? '#FAF9F6' : 'transparent'}
                      rx="6"
                    />
                    {onlineHeight > 0 && (
                      <rect x={x} y={yOnline} width={24} height={onlineHeight} fill="#0C0C0C" />
                    )}
                    {posHeight > 0 && (
                      <rect x={x} y={yPos} width={24} height={posHeight} fill="#EE2D7A" rx="2" />
                    )}
                    {pt.totalCents === 0 && (
                      <rect x={x} y={145} width={24} height={3} fill="#E6E6E6" rx="1.5" />
                    )}
                    <text
                      x={x + 12}
                      y={166}
                      textAnchor="middle"
                      fontSize="10"
                      fontWeight={isActive ? '700' : '600'}
                      fill={isActive ? '#EE2D7A' : '#5B5B5B'}
                    >
                      {pt.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {activeMonthPoint && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] px-3.5 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <span className="font-bold text-[#0C0C0C]">
                  {activeMonthPoint.label} {analytics.currentYear}
                </span>
                {activeMonthPoint.momGrowthPct !== null && (
                  <span
                    className={`font-bold tabular-nums ${
                      activeMonthPoint.momGrowthPct >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    ({activeMonthPoint.momGrowthPct >= 0 ? '+' : ''}
                    {activeMonthPoint.momGrowthPct}% MoM)
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3 tabular-nums">
                <span className="text-[#EE2D7A] font-semibold">
                  POS: {formatCurrency(activeMonthPoint.posCents)}
                </span>
                <span className="text-[#0C0C0C] font-semibold">
                  Online: {formatCurrency(activeMonthPoint.onlineCents)}
                </span>
                <span className="font-bold text-[#0C0C0C]">
                  Total: {formatCurrency(activeMonthPoint.totalCents)} (
                  {activeMonthPoint.ordersCount} orders)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Online vs POS Revenue Split + Payment Method Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#0C0C0C]">Online vs POS Revenue Split</h3>
            <span className="text-sm font-bold text-[#5B5B5B] tabular-nums">
              {channelSplit.totalOrdersCount} orders ·{' '}
              {formatCurrency(channelSplit.totalRevenueCents)}
            </span>
          </div>

          <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-[#F5EBE2] flex">
            <div
              className="h-full bg-[#EE2D7A] transition-all"
              style={{ width: `${posSharePct}%` }}
            />
            <div
              className="h-full bg-[#0C0C0C] transition-all"
              style={{ width: `${onlineSharePct}%` }}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#EE2D7A]">In-Store POS Register</span>
                <span className="font-bold text-[#0C0C0C] tabular-nums">{posSharePct}%</span>
              </div>
              <p className="mt-2 text-xl font-bold text-[#0C0C0C] tabular-nums">
                {formatCurrency(channelSplit.posRevenueCents)}
              </p>
              <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                {channelSplit.posOrdersCount} sales · Avg{' '}
                {formatCurrency(channelSplit.posAvgOrderCents)}
              </p>
            </div>

            <div className="rounded-xl border border-[#E6E6E6] bg-[#FAF9F6] p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="font-bold text-[#0C0C0C]">Online Storefront</span>
                <span className="font-bold text-[#0C0C0C] tabular-nums">{onlineSharePct}%</span>
              </div>
              <p className="mt-2 text-xl font-bold text-[#0C0C0C] tabular-nums">
                {formatCurrency(channelSplit.onlineRevenueCents)}
              </p>
              <p className="mt-1 text-sm text-[#5B5B5B] tabular-nums">
                {channelSplit.onlineOrdersCount} orders · Avg{' '}
                {formatCurrency(channelSplit.onlineAvgOrderCents)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0C0C0C]">
            Payment Method Breakdown (Cash, MoMo, Card, Split)
          </h3>
          <div className="mt-4 space-y-3.5">
            {paymentBreakdown.map((pm) => (
              <div key={pm.method} className="space-y-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-bold text-[#0C0C0C]">
                    {pm.label}{' '}
                    <span className="font-normal text-[#5B5B5B] tabular-nums">
                      ({pm.ordersCount} orders)
                    </span>
                  </span>
                  <span className="font-bold text-[#0C0C0C] tabular-nums">
                    {formatCurrency(pm.totalCents)}{' '}
                    <span className="font-semibold text-[#5B5B5B]">({pm.sharePct}%)</span>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#F5EBE2]">
                  <div
                    className={`h-full rounded-full ${
                      pm.method === 'momo'
                        ? 'bg-[#EE2D7A]'
                        : pm.method === 'cash'
                          ? 'bg-emerald-600'
                          : pm.method === 'card'
                            ? 'bg-[#0C0C0C]'
                            : 'bg-amber-600'
                    }`}
                    style={{ width: `${Math.min(100, pm.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Top-Selling Products & Top Categories */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0C0C0C]">Top-Selling Products</h3>
          {topProducts.length === 0 ? (
            <p className="mt-4 text-sm text-[#5B5B5B]">
              No completed product sales recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {topProducts.map((prod, idx) => (
                <div key={prod.productName} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-bold text-[#0C0C0C]">
                      {idx + 1}. {prod.productName}
                    </span>
                    <span className="shrink-0 font-bold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(prod.revenueCents)}{' '}
                      <span className="font-normal text-[#5B5B5B]">
                        ({prod.unitsSold} units)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5EBE2]">
                    <div
                      className="h-full rounded-full bg-[#EE2D7A]"
                      style={{
                        width: `${Math.max(4, Math.round((prod.revenueCents / topProductPeak) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-[#E6E6E6] bg-white p-5 lg:col-span-6">
          <h3 className="text-base font-bold text-[#0C0C0C]">Top-Selling Categories</h3>
          {topCategories.length === 0 ? (
            <p className="mt-4 text-sm text-[#5B5B5B]">
              No category sales recorded yet.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {topCategories.map((cat, idx) => (
                <div key={cat.categoryName} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-bold text-[#0C0C0C]">
                      {idx + 1}. {cat.categoryName}
                    </span>
                    <span className="shrink-0 font-bold text-[#0C0C0C] tabular-nums">
                      {formatCurrency(cat.revenueCents)}{' '}
                      <span className="font-normal text-[#5B5B5B]">
                        ({cat.unitsSold} units)
                      </span>
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#F5EBE2]">
                    <div
                      className="h-full rounded-full bg-[#0C0C0C]"
                      style={{
                        width: `${Math.max(4, Math.round((cat.revenueCents / topCategoryPeak) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
