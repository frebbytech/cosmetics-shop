'use client';

import React, { useState } from 'react';
import { Banknote, CheckCircle2, FileText, Printer, Receipt, Truck, X } from 'lucide-react';
import type { OrderDTO } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

export interface SaveDeliveryTrackingPayload {
  orderId: number;
  status: OrderDTO['status'];
  courierName: string | null;
  courierPhone: string | null;
  estimatedDelivery: string | null;
  trackingNote: string | null;
  notifyCustomer: boolean;
}

interface OrderDetailPrintModalProps {
  order: OrderDTO | null;
  onClose: () => void;
  onStatusChange?: (orderId: number, status: OrderDTO['status']) => Promise<void> | void;
  onCollectCodPayment?: (orderId: number) => Promise<void> | void;
  onSaveDeliveryTracking?: (
    payload: SaveDeliveryTrackingPayload
  ) => Promise<{ ok: boolean; message?: string } | void>;
  collectingCodId?: number | null;
  savingTracking?: boolean;
  initialView?: 'receipt' | 'invoice' | 'tracking';
}

export function OrderDetailPrintModal({
  order,
  onClose,
  onStatusChange,
  onCollectCodPayment,
  onSaveDeliveryTracking,
  collectingCodId,
  savingTracking = false,
  initialView,
}: OrderDetailPrintModalProps) {
  const resolveDefaultView = (ord: OrderDTO | null): 'receipt' | 'invoice' | 'tracking' => {
    if (initialView) return initialView;
    return ord?.channel === 'pos' ? 'receipt' : 'invoice';
  };

  const [format, setFormat] = useState<'receipt' | 'invoice' | 'tracking'>(() =>
    resolveDefaultView(order)
  );
  const [prevOrderId, setPrevOrderId] = useState<number | null>(order?.id ?? null);
  const [prevTrackingUpdatedAt, setPrevTrackingUpdatedAt] = useState<string | null>(
    order?.trackingUpdatedAt ?? null
  );

  const [trackStatus, setTrackStatus] = useState<OrderDTO['status']>(order?.status ?? 'pending');
  const [courierName, setCourierName] = useState(order?.courierName ?? '');
  const [courierPhone, setCourierPhone] = useState(order?.courierPhone ?? '');
  const [estimatedDelivery, setEstimatedDelivery] = useState(order?.estimatedDelivery ?? '');
  const [trackingNote, setTrackingNote] = useState(order?.trackingNote ?? '');
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [trackingFeedback, setTrackingFeedback] = useState<{ ok: boolean; text: string } | null>(
    null
  );

  if (!order && prevOrderId !== null) {
    setPrevOrderId(null);
    setPrevTrackingUpdatedAt(null);
    setTrackingFeedback(null);
  }

  if (
    order &&
    (order.id !== prevOrderId || (order.trackingUpdatedAt ?? null) !== prevTrackingUpdatedAt)
  ) {
    if (order.id !== prevOrderId) {
      setPrevOrderId(order.id);
      setFormat(resolveDefaultView(order));
      setTrackingFeedback(null);
      setNotifyCustomer(order.channel === 'online');
    }
    setPrevTrackingUpdatedAt(order.trackingUpdatedAt ?? null);
    setTrackStatus(order.status);
    setCourierName(order.courierName ?? '');
    setCourierPhone(order.courierPhone ?? '');
    setEstimatedDelivery(order.estimatedDelivery ?? '');
    setTrackingNote(order.trackingNote ?? '');
  }

  if (!order) return null;

  const handlePrint = () => {
    const printMode = format === 'receipt' ? 'receipt' : 'invoice';
    const html = document.documentElement;
    html.dataset.printMode = printMode;

    const cleanup = () => {
      delete html.dataset.printMode;
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  };

  const handleSaveTrackingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveDeliveryTracking) return;
    setTrackingFeedback(null);
    const res = await onSaveDeliveryTracking({
      orderId: order.id,
      status: trackStatus,
      courierName: courierName.trim() || null,
      courierPhone: courierPhone.trim() || null,
      estimatedDelivery: estimatedDelivery.trim() || null,
      trackingNote: trackingNote.trim() || null,
      notifyCustomer,
    });
    if (res) {
      setTrackingFeedback({
        ok: res.ok,
        text:
          res.message ||
          (res.ok ? 'Delivery tracking updated.' : 'Could not update delivery tracking.'),
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Order ${order.orderNumber} details`}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Modal Header (Hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-base font-bold text-[#0F172A] font-mono-tabular">
                {order.orderNumber}
              </h2>
              <span className="text-xs font-bold uppercase text-[#EE2D7A]">
                {order.channel}
              </span>
              <span className="text-xs font-semibold uppercase text-[#64748B]">
                · {order.paymentMethod} ({order.paymentStatus})
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {new Date(order.createdAt).toLocaleString()}
              {order.cashierName ? ` · Cashier: ${order.cashierName}` : ''}
              {order.courierName ? ` · Courier: ${order.courierName}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            {onStatusChange && (
              <select
                aria-label="Order status"
                value={order.status}
                onChange={(e) => onStatusChange(order.id, e.target.value as OrderDTO['status'])}
                className="rounded-lg border border-[#CBD5E1] bg-white px-2.5 py-1.5 text-xs font-bold text-[#0F172A] focus:border-[#EE2D7A] focus:outline-none"
              >
                <option value="pending">pending</option>
                <option value="paid">paid</option>
                <option value="processing">processing</option>
                <option value="shipped">shipped</option>
                <option value="completed">completed</option>
                <option value="cancelled">cancelled</option>
              </select>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A]"
              aria-label="Close order details"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Format Toggle + Action Bar (Hidden on print) */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-3">
          <div className="inline-flex flex-wrap rounded-xl border border-[#E2E8F0] bg-white p-1">
            {onSaveDeliveryTracking && (
              <button
                type="button"
                onClick={() => setFormat('tracking')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                  format === 'tracking'
                    ? 'bg-[#EE2D7A] text-white'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Truck className="h-3.5 w-3.5" />
                <span>Delivery Tracking</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setFormat('receipt')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                format === 'receipt'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Thermal Receipt (80mm)</span>
            </button>
            <button
              type="button"
              onClick={() => setFormat('invoice')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                format === 'invoice'
                  ? 'bg-[#0F172A] text-white'
                  : 'text-[#64748B] hover:text-[#0F172A]'
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Full A4 Invoice</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onCollectCodPayment &&
              order.paymentMethod === 'cash' &&
              order.paymentStatus === 'pending' && (
                <button
                  type="button"
                  disabled={collectingCodId === order.id}
                  onClick={() => onCollectCodPayment(order.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                >
                  <Banknote className="h-4 w-4" />
                  <span>
                    {collectingCodId === order.id ? 'Updating...' : 'Mark Cash Collected'}
                  </span>
                </button>
              )}
            {format !== 'tracking' && (
              <button
                type="button"
                onClick={handlePrint}
                className="inline-flex items-center gap-2 rounded-xl bg-[#EE2D7A] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#0F172A]"
              >
                <Printer className="h-4 w-4" />
                <span>{format === 'receipt' ? 'Print 80mm Receipt' : 'Print A4 Invoice'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Document Preview / Delivery Tracking Editor */}
        <div className="flex-1 overflow-y-auto bg-[#F1F5F9] p-6">
          {format === 'tracking' && onSaveDeliveryTracking ? (
            <div className="no-print mx-auto max-w-2xl space-y-5">
              <form
                onSubmit={handleSaveTrackingSubmit}
                className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-4">
                  <div>
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      Customer Delivery &amp; Courier Tracking
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Updates immediately appear on {order.customerName}&apos;s Account tracker.
                    </p>
                  </div>
                  {order.shippingAddress && (
                    <p className="max-w-xs text-right text-xs text-[#475569]">
                      Destination: <strong className="text-[#0F172A]">{order.shippingAddress}</strong>
                    </p>
                  )}
                </div>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Delivery Stage
                    </label>
                    <select
                      value={trackStatus}
                      onChange={(e) => setTrackStatus(e.target.value as OrderDTO['status'])}
                      className="w-full rounded-xl border border-[#CBD5E1] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] focus:border-[#EE2D7A] focus:outline-none"
                    >
                      <option value="pending">Order Placed (pending)</option>
                      <option value="paid">Confirmed &amp; Paid (paid)</option>
                      <option value="processing">Preparing Order (processing)</option>
                      <option value="shipped">Out for Delivery (shipped)</option>
                      <option value="completed">Delivered (completed)</option>
                      <option value="cancelled">Cancelled (cancelled)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Estimated Delivery (ETA)
                    </label>
                    <input
                      type="text"
                      value={estimatedDelivery}
                      onChange={(e) => setEstimatedDelivery(e.target.value)}
                      placeholder="Today, 3:00 PM – 5:00 PM"
                      className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Courier / Rider Name
                    </label>
                    <input
                      type="text"
                      value={courierName}
                      onChange={(e) => setCourierName(e.target.value)}
                      placeholder="Kwame Boateng (SpeedRider)"
                      className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Courier Phone
                    </label>
                    <input
                      type="tel"
                      value={courierPhone}
                      onChange={(e) => setCourierPhone(e.target.value)}
                      placeholder="+233 24 000 0000"
                      className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 font-mono-tabular text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-bold text-[#475569]">
                      Customer Delivery Note
                    </label>
                    <textarea
                      rows={2}
                      value={trackingNote}
                      onChange={(e) => setTrackingNote(e.target.value)}
                      placeholder="Package packed at Osu boutique and handed to dispatch rider."
                      className="w-full rounded-xl border border-[#CBD5E1] px-3.5 py-2 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-4">
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#0F172A]">
                    <input
                      type="checkbox"
                      checked={notifyCustomer}
                      onChange={(e) => setNotifyCustomer(e.target.checked)}
                      className="h-4 w-4 accent-[#EE2D7A]"
                    />
                    <span>Notify customer via Email &amp; SMS</span>
                  </label>

                  <button
                    type="submit"
                    disabled={savingTracking}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#EE2D7A] px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-[#0F172A] disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>{savingTracking ? 'Saving Update...' : 'Save Delivery Update'}</span>
                  </button>
                </div>

                {trackingFeedback && (
                  <p
                    className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                      trackingFeedback.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-red-200 bg-red-50 text-red-700'
                    }`}
                  >
                    {trackingFeedback.text}
                  </p>
                )}
              </form>

              {/* Tracking History */}
              <div className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Customer-Visible Tracking Timeline ({order.trackingEvents?.length ?? 0})
                </h4>
                <ol className="mt-4 space-y-3 divide-y divide-[#F1F5F9]">
                  {(order.trackingEvents ?? []).map((ev) => (
                    <li key={ev.id} className="pt-3 first:pt-0 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A]">{ev.title}</span>
                        <span className="font-mono-tabular text-[#64748B]">
                          {new Date(ev.createdAt).toLocaleString()}
                        </span>
                      </div>
                      {ev.note && <p className="mt-1 text-[#475569]">{ev.note}</p>}
                      {(ev.courierName || ev.estimatedDelivery) && (
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          {ev.courierName
                            ? `Courier: ${ev.courierName}${ev.courierPhone ? ` (${ev.courierPhone})` : ''}`
                            : ''}
                          {ev.courierName && ev.estimatedDelivery ? ' · ' : ''}
                          {ev.estimatedDelivery ? `ETA: ${ev.estimatedDelivery}` : ''}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            </div>
          ) : format === 'receipt' ? (
            <div className="mx-auto w-fit rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div
                id="thermal-receipt-print-area"
                className="mx-auto w-[76mm] max-w-[76mm] bg-white font-mono-tabular text-xs text-black"
              >
                <div className="border-b border-dashed border-black pb-3 text-center">
                  <p className="text-base font-bold tracking-wide">BEAUTEN BEAUTY BAR</p>
                  <p className="text-[11px]">Osu Oxford Street, Accra, Ghana</p>
                  <p className="text-[11px]">Adum Boutique, Kumasi · Tel: +233 30 555 0194</p>
                </div>

                <div className="space-y-1 border-b border-dashed border-black py-2.5 text-[11px]">
                  <div className="flex justify-between">
                    <span>Order #:</span>
                    <span className="font-bold">{order.orderNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date:</span>
                    <span>{new Date(order.createdAt).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Channel:</span>
                    <span className="uppercase font-bold">{order.channel}</span>
                  </div>
                  {order.cashierName && (
                    <div className="flex justify-between">
                      <span>Cashier:</span>
                      <span>{order.cashierName}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Customer:</span>
                    <span>{order.customerName}</span>
                  </div>
                  {order.customerPhone && (
                    <div className="flex justify-between">
                      <span>Phone:</span>
                      <span>{order.customerPhone}</span>
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-b border-dashed border-black py-2.5 text-[11px]">
                  {order.items.map((item) => (
                    <div key={item.id}>
                      <div className="flex justify-between gap-2 font-bold">
                        <span>
                          {item.productName} ({item.shadeName})
                        </span>
                        <span className="shrink-0">{formatCurrency(item.lineTotalCents)}</span>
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
                    <span>{formatCurrency(order.subtotalCents)}</span>
                  </div>
                  {order.discountCents > 0 && (
                    <div className="flex justify-between">
                      <span>Discounts{order.promoCode ? ` (${order.promoCode})` : ''}:</span>
                      <span>-{formatCurrency(order.discountCents)}</span>
                    </div>
                  )}
                  {order.shippingCents > 0 && (
                    <div className="flex justify-between">
                      <span>Delivery:</span>
                      <span>{formatCurrency(order.shippingCents)}</span>
                    </div>
                  )}
                  <div className="flex justify-between pt-0.5 text-sm font-bold">
                    <span>TOTAL:</span>
                    <span>{formatCurrency(order.totalCents)}</span>
                  </div>
                  <div className="flex justify-between pt-1">
                    <span>Method:</span>
                    <span className="uppercase">
                      {order.channel === 'online' && order.paymentMethod === 'cash'
                        ? 'Cash on Delivery'
                        : order.paymentMethod}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Status:</span>
                    <span className="uppercase">{order.paymentStatus}</span>
                  </div>
                  {order.amountTenderedCents > 0 && (
                    <div className="flex justify-between">
                      <span>Tendered:</span>
                      <span>{formatCurrency(order.amountTenderedCents)}</span>
                    </div>
                  )}
                  {order.changeDueCents > 0 && (
                    <div className="flex justify-between">
                      <span>Change Due:</span>
                      <span>{formatCurrency(order.changeDueCents)}</span>
                    </div>
                  )}
                </div>

                {order.notes && (
                  <p className="border-b border-dashed border-black py-2 text-[10px]">
                    Note: {order.notes}
                  </p>
                )}

                <p className="pt-3 text-center text-[11px]">Thank you for glowing with BeauTen!</p>
              </div>
            </div>
          ) : (
            <div
              id="order-invoice-print-area"
              className="mx-auto max-w-2xl rounded-xl border border-[#E2E8F0] bg-white p-8 text-[#0F172A] shadow-sm"
            >
              {/* Invoice Header */}
              <div className="flex flex-wrap items-start justify-between gap-6 border-b border-[#E2E8F0] pb-6">
                <div>
                  <img loading="lazy" decoding="async"
                    src="/assets/imgs/logo/logo.png"
                    alt="BeauTen"
                    className="h-7 w-auto object-contain"
                    referrerPolicy="no-referrer"
                  />
                  <p className="mt-3 text-xs font-bold uppercase tracking-wider text-[#64748B]">
                    BeauTen Cosmetics Ghana
                  </p>
                  <p className="mt-1 text-xs text-[#475569]">
                    Osu Oxford Street, Accra · Adum Boutique, Kumasi
                  </p>
                  <p className="text-xs text-[#475569]">
                    hello@beauten.com · +233 30 555 0194
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-xs font-bold uppercase tracking-widest text-[#EE2D7A]">
                    Tax & Sales Invoice
                  </p>
                  <p className="mt-1 font-mono-tabular text-lg font-bold text-[#0F172A]">
                    {order.orderNumber}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    Issued: {new Date(order.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-0.5 text-xs font-semibold uppercase text-[#475569]">
                    Channel: {order.channel} · Status: {order.status}
                  </p>
                </div>
              </div>

              {/* Billing & Fulfillment Details */}
              <div className="mt-6 grid gap-6 sm:grid-cols-2">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Customer Details
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-[#0F172A]">{order.customerName}</p>
                  {order.customerEmail && (
                    <p className="mt-0.5 text-xs text-[#475569]">{order.customerEmail}</p>
                  )}
                  {order.customerPhone && (
                    <p className="mt-0.5 text-xs text-[#475569]">{order.customerPhone}</p>
                  )}
                  {order.shippingAddress && (
                    <p className="mt-1.5 text-xs text-[#475569]">
                      Delivery: {order.shippingAddress}
                    </p>
                  )}
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                    Payment & Staff Record
                  </p>
                  <dl className="mt-1.5 space-y-1 text-xs">
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Method</dt>
                      <dd className="font-bold uppercase text-[#0F172A]">{order.paymentMethod}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-[#64748B]">Payment Status</dt>
                      <dd className="font-bold uppercase text-[#0F172A]">{order.paymentStatus}</dd>
                    </div>
                    {order.paymentReference && (
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Reference</dt>
                        <dd className="font-mono-tabular font-semibold text-[#0F172A]">
                          {order.paymentReference}
                        </dd>
                      </div>
                    )}
                    {order.cashierName && (
                      <div className="flex justify-between">
                        <dt className="text-[#64748B]">Processed By</dt>
                        <dd className="font-semibold text-[#0F172A]">{order.cashierName}</dd>
                      </div>
                    )}
                  </dl>
                </div>
              </div>

              {/* Line Items Table */}
              <div className="mt-6 overflow-x-auto rounded-xl border border-[#E2E8F0]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B]">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Item & Shade</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Qty</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Unit Price</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Discount</th>
                      <th className="px-4 py-2.5 text-right font-semibold">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {order.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-4 py-3">
                          <p className="font-bold text-[#0F172A]">{item.productName}</p>
                          <p className="text-[#64748B]">{item.shadeName}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-semibold tabular-nums">
                          {item.quantity}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatCurrency(item.unitPriceCents)}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#64748B]">
                          {item.discountCents > 0 ? `-${formatCurrency(item.discountCents)}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-[#0F172A]">
                          {formatCurrency(item.lineTotalCents)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Summary */}
              <div className="mt-6 flex flex-wrap items-end justify-between gap-6">
                <div className="max-w-xs text-xs text-[#64748B]">
                  {order.notes ? (
                    <div>
                      <p className="font-bold uppercase text-[#475569]">Order Notes</p>
                      <p className="mt-1">{order.notes}</p>
                    </div>
                  ) : (
                    <p>
                      Thank you for choosing BeauTen Cosmetics. Retain this invoice for exchange
                      or boutique support within 14 days.
                    </p>
                  )}
                </div>

                <dl className="w-full max-w-xs space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
                  <div className="flex justify-between text-[#475569]">
                    <dt>Subtotal</dt>
                    <dd className="font-semibold tabular-nums">
                      {formatCurrency(order.subtotalCents)}
                    </dd>
                  </div>
                  {order.discountCents > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <dt>Discount{order.promoCode ? ` (${order.promoCode})` : ''}</dt>
                      <dd className="font-semibold tabular-nums">
                        -{formatCurrency(order.discountCents)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between text-[#475569]">
                    <dt>Shipping / Delivery</dt>
                    <dd className="font-semibold tabular-nums">
                      {order.shippingCents > 0 ? formatCurrency(order.shippingCents) : 'Free'}
                    </dd>
                  </div>
                  <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-bold text-[#0F172A]">
                    <dt>
                      {order.paymentMethod === 'cash' && order.paymentStatus === 'pending'
                        ? 'Due on Delivery (GH₵)'
                        : 'Total (GH₵)'}
                    </dt>
                    <dd className="tabular-nums text-[#EE2D7A]">
                      {formatCurrency(order.totalCents)}
                    </dd>
                  </div>
                  {order.channel === 'pos' && (
                    <>
                      <div className="flex justify-between pt-1 text-[#64748B]">
                        <dt>Amount Tendered</dt>
                        <dd className="tabular-nums">{formatCurrency(order.amountTenderedCents)}</dd>
                      </div>
                      <div className="flex justify-between text-[#64748B]">
                        <dt>Change Due</dt>
                        <dd className="tabular-nums">{formatCurrency(order.changeDueCents)}</dd>
                      </div>
                    </>
                  )}
                </dl>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
