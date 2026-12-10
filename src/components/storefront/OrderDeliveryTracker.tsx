'use client';

import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  Package,
  Phone,
  RefreshCw,
  Store,
  Truck,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { OrderDTO, OrderTrackingEventDTO } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';

interface OrderDeliveryTrackerProps {
  order: OrderDTO;
  defaultExpanded?: boolean;
  onRefresh?: (orderId: number) => Promise<void> | void;
  refreshing?: boolean;
}

const DELIVERY_STEPS = [
  { key: 'placed', label: 'Order Placed', icon: Clock },
  { key: 'processing', label: 'Preparing Order', icon: Package },
  { key: 'shipped', label: 'Out for Delivery', icon: Truck },
  { key: 'completed', label: 'Delivered', icon: CheckCircle2 },
] as const;

function getDeliveryStageIndex(status: OrderDTO['status']): number {
  switch (status) {
    case 'pending':
    case 'paid':
      return 0;
    case 'processing':
      return 1;
    case 'shipped':
      return 2;
    case 'completed':
      return 3;
    case 'cancelled':
      return -1;
  }
}

export function getCustomerDeliveryStatusLabel(order: OrderDTO): string {
  if (order.channel === 'pos' && order.status === 'completed') {
    return 'Picked Up In-Store';
  }
  switch (order.status) {
    case 'pending':
      return 'Order Placed';
    case 'paid':
      return 'Confirmed & Paid';
    case 'processing':
      return 'Preparing Order';
    case 'shipped':
      return 'Out for Delivery';
    case 'completed':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

function getStatusAccentClass(status: OrderDTO['status']): string {
  switch (status) {
    case 'completed':
      return 'text-emerald-700';
    case 'shipped':
      return 'text-[#EE2D7A]';
    case 'processing':
    case 'paid':
      return 'text-[#0C0C0C]';
    case 'cancelled':
      return 'text-red-700';
    default:
      return 'text-[#5B5B5B]';
  }
}

function formatEventTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function OrderDeliveryTracker({
  order,
  defaultExpanded = false,
  onRefresh,
  refreshing = false,
}: OrderDeliveryTrackerProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);

  useEffect(() => {
    if (defaultExpanded) {
      setExpanded(true);
    }
  }, [defaultExpanded, order.id]);

  const stageIndex = getDeliveryStageIndex(order.status);
  const statusLabel = getCustomerDeliveryStatusLabel(order);
  const events: OrderTrackingEventDTO[] =
    order.trackingEvents && order.trackingEvents.length > 0
      ? order.trackingEvents
      : [
          {
            id: 0,
            orderId: order.id,
            status: order.status,
            title: statusLabel,
            note: order.trackingNote ?? null,
            courierName: order.courierName ?? null,
            courierPhone: order.courierPhone ?? null,
            estimatedDelivery: order.estimatedDelivery ?? null,
            createdAt: order.trackingUpdatedAt || order.createdAt,
          },
        ];

  const isOnlineDelivery = order.channel === 'online';
  const isCancelled = order.status === 'cancelled';

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E5E2DC] bg-white">
      {/* Order Summary Header */}
      <div className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <p className="font-mono-tabular text-sm font-bold text-[#0C0C0C]">
                {order.orderNumber}
              </p>
              <span className="text-xs text-[#C8C3BA]">·</span>
              <span className={`text-xs font-bold uppercase tracking-wide ${getStatusAccentClass(order.status)}`}>
                {statusLabel}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#5B5B5B]">
              {formatEventTimestamp(order.createdAt)} ·{' '}
              {order.channel === 'online' ? 'Online Delivery' : 'In-Store POS'} ·{' '}
              {order.paymentMethod === 'cash' && order.channel === 'online'
                ? 'Cash on Delivery'
                : order.paymentMethod.toUpperCase()}{' '}
              ({order.paymentStatus === 'paid' ? 'Paid' : 'Due on Delivery'})
            </p>
            {order.estimatedDelivery && !isCancelled && isOnlineDelivery && (
              <p className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0C0C0C]">
                <CalendarClock className="h-3.5 w-3.5 text-[#EE2D7A]" />
                <span>Est. Delivery: {order.estimatedDelivery}</span>
              </p>
            )}
          </div>

          <div className="flex flex-col items-end gap-2">
            <p className="text-base font-bold text-[#EE2D7A] tabular-nums">
              {formatCurrency(order.totalCents)}
            </p>
            <div className="flex items-center gap-2">
              {onRefresh && (
                <button
                  type="button"
                  disabled={refreshing}
                  onClick={() => onRefresh(order.id)}
                  aria-label={`Refresh status for ${order.orderNumber}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E2DC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#5B5B5B] transition-colors hover:border-[#0C0C0C] hover:text-[#0C0C0C] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>Refresh</span>
                </button>
              )}
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C0C0C] px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#EE2D7A]"
              >
                <span>{expanded ? 'Hide Tracking' : 'Track Delivery'}</span>
                {expanded ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Compact Ordered Items Preview */}
        <ul className="mt-4 space-y-1.5 border-t border-[#EFECE6] pt-3">
          {order.items.map((item) => (
            <li key={item.id} className="flex justify-between gap-4 text-xs text-[#5B5B5B]">
              <span className="truncate">
                {item.productName} ({item.shadeName}) × {item.quantity}
              </span>
              <span className="shrink-0 font-semibold text-[#0C0C0C] tabular-nums">
                {formatCurrency(item.lineTotalCents)}
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Expandable Delivery Stepper, Courier Info & Activity Timeline */}
      {expanded && (
        <div className="border-t border-[#E5E2DC] bg-[#FAF9F6] p-5 sm:p-6">
          {/* Progress Stepper / Channel Status */}
          {isCancelled ? (
            <div className="flex items-start gap-3 border-b border-[#E5E2DC] pb-5">
              <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-700" />
              <div>
                <p className="text-sm font-bold text-[#0C0C0C]">Order Cancelled</p>
                <p className="mt-0.5 text-xs text-[#5B5B5B]">
                  {order.trackingNote ||
                    'This order has been cancelled. Contact our boutique concierge if you need assistance.'}
                </p>
              </div>
            </div>
          ) : !isOnlineDelivery ? (
            <div className="flex items-start gap-3 border-b border-[#E5E2DC] pb-5">
              <Store className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
              <div>
                <p className="text-sm font-bold text-[#0C0C0C]">Completed In-Store Purchase</p>
                <p className="mt-0.5 text-xs text-[#5B5B5B]">
                  {order.trackingNote || 'Purchased directly at the BeauTen Boutique register.'}
                </p>
              </div>
            </div>
          ) : (
            <div className="border-b border-[#E5E2DC] pb-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
                  Delivery Progress
                </p>
                {order.trackingUpdatedAt && (
                  <p className="text-xs text-[#5B5B5B]">
                    Updated {formatEventTimestamp(order.trackingUpdatedAt)}
                  </p>
                )}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
                {DELIVERY_STEPS.map((step, idx) => {
                  const Icon = step.icon;
                  const isCompleted = stageIndex > idx || (stageIndex === 3 && idx === 3);
                  const isCurrent = stageIndex === idx && stageIndex < 3;
                  const isActive = isCompleted || isCurrent;

                  return (
                    <div key={step.key} className="relative flex flex-col items-start">
                      <div className="flex w-full items-center gap-2">
                        <div
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            isCompleted
                              ? 'border-[#0C0C0C] bg-[#0C0C0C] text-white'
                              : isCurrent
                                ? 'border-[#EE2D7A] bg-[#EE2D7A] text-white'
                                : 'border-[#D9D4CB] bg-white text-[#9A958E]'
                          }`}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Icon className="h-4 w-4" />
                          )}
                        </div>
                        {idx < DELIVERY_STEPS.length - 1 && (
                          <div
                            className={`hidden h-0.5 flex-1 sm:block ${
                              stageIndex > idx ? 'bg-[#0C0C0C]' : 'bg-[#E5E2DC]'
                            }`}
                          />
                        )}
                      </div>
                      <p
                        className={`mt-2.5 text-xs font-bold ${
                          isCurrent
                            ? 'text-[#EE2D7A]'
                            : isActive
                              ? 'text-[#0C0C0C]'
                              : 'text-[#8C8780]'
                        }`}
                      >
                        {step.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#5B5B5B]">
                        {idx === 0 && order.status === 'paid'
                          ? 'Confirmed & paid'
                          : isCurrent
                            ? 'Current stage'
                            : isCompleted
                              ? 'Completed'
                              : 'Pending'}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Courier, ETA & Delivery Address Grid */}
          {isOnlineDelivery && (
            <div className="grid gap-4 border-b border-[#E5E2DC] py-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                  <UserCheck className="h-3.5 w-3.5 text-[#EE2D7A]" />
                  <span>Courier / Rider</span>
                </p>
                <p className="mt-1 text-sm font-bold text-[#0C0C0C]">
                  {order.courierName || 'Being assigned'}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                  <Phone className="h-3.5 w-3.5 text-[#EE2D7A]" />
                  <span>Courier Phone</span>
                </p>
                {order.courierPhone ? (
                  <a
                    href={`tel:${order.courierPhone.replace(/[^0-9+\-()]/g, '')}`}
                    className="mt-1 inline-block font-mono-tabular text-sm font-bold text-[#0C0C0C] underline decoration-[#E5E2DC] underline-offset-4 hover:text-[#EE2D7A]"
                  >
                    {order.courierPhone}
                  </a>
                ) : (
                  <p className="mt-1 text-sm text-[#5B5B5B]">Shared on dispatch</p>
                )}
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                  <CalendarClock className="h-3.5 w-3.5 text-[#EE2D7A]" />
                  <span>Estimated Delivery</span>
                </p>
                <p className="mt-1 text-sm font-bold text-[#0C0C0C]">
                  {order.estimatedDelivery || 'Confirmed when dispatched'}
                </p>
              </div>

              <div>
                <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                  <MapPin className="h-3.5 w-3.5 text-[#EE2D7A]" />
                  <span>Delivery Address</span>
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[#0C0C0C]">
                  {order.shippingAddress || 'Accra / Kumasi delivery'}
                </p>
              </div>
            </div>
          )}

          {/* Latest Courier / Store Delivery Note */}
          {order.trackingNote && isOnlineDelivery && !isCancelled && (
            <div className="border-b border-[#E5E2DC] py-4">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#5B5B5B]">
                Latest Delivery Update
              </p>
              <p className="mt-1 text-sm text-[#0C0C0C]">{order.trackingNote}</p>
            </div>
          )}

          {/* Chronological Tracking Activity Log */}
          <div className="pt-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#5B5B5B]">
              Tracking History
            </p>
            <ol className="mt-4 space-y-4">
              {events.map((ev, index) => {
                const isLatest = index === 0;
                return (
                  <li key={`${ev.id}-${index}`} className="relative flex gap-3.5">
                    <div className="flex flex-col items-center">
                      <span
                        className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${
                          isLatest ? 'bg-[#EE2D7A]' : 'bg-[#C8C3BA]'
                        }`}
                      />
                      {index < events.length - 1 && (
                        <span className="mt-1.5 w-px flex-1 bg-[#E5E2DC]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 pb-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p
                          className={`text-xs font-bold ${
                            isLatest ? 'text-[#0C0C0C]' : 'text-[#5B5B5B]'
                          }`}
                        >
                          {ev.title}
                        </p>
                        <time className="font-mono-tabular text-[11px] text-[#5B5B5B]">
                          {formatEventTimestamp(ev.createdAt)}
                        </time>
                      </div>
                      {ev.note && (
                        <p className="mt-1 text-xs text-[#5B5B5B]">{ev.note}</p>
                      )}
                      {(ev.courierName || ev.estimatedDelivery) && (
                        <p className="mt-1 text-[11px] text-[#5B5B5B]">
                          {ev.courierName
                            ? `Courier: ${ev.courierName}${ev.courierPhone ? ` (${ev.courierPhone})` : ''}`
                            : ''}
                          {ev.courierName && ev.estimatedDelivery ? ' · ' : ''}
                          {ev.estimatedDelivery ? `ETA: ${ev.estimatedDelivery}` : ''}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        </div>
      )}
    </article>
  );
}
