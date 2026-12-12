import React from 'react';
import { createPortal } from 'react-dom';
import type { OrderDTO } from '@/lib/types';

/** Thermal receipts print "GHS 24.00": the cedi glyph is missing from most printer/monospace fonts. */
function money(cents: number): string {
  return `GHS ${(cents / 100).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Item lines show plain numbers ("1 x 24.00"); the currency appears on the summary amounts. */
function plain(cents: number): string {
  return (cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Row({ label, children, bold }: { label: string; children: React.ReactNode; bold?: boolean }) {
  return (
    <div className={`receipt-row${bold ? ' receipt-bold' : ''}`}>
      <span className="receipt-label">{label}</span>
      <span className="receipt-value">{children}</span>
    </div>
  );
}

/** 58mm-80mm roll receipt (fills the paper width, 48mm minimum). Wraps long values; never wider than its container. */
export function ThermalReceipt({
  order,
  cashierFallback,
  id,
  className = '',
}: {
  order: OrderDTO;
  cashierFallback?: string;
  id?: string;
  className?: string;
}) {
  const cashier = order.cashierName || cashierFallback;
  const method =
    order.channel === 'online' && order.paymentMethod === 'cash' ? 'Cash on Delivery' : order.paymentMethod;
  return (
    <div className="receipt-fit">
    <div id={id} className={`thermal-receipt ${className}`}>
      <div className="receipt-head">
        <p className="receipt-title">BEAUTEN BEAUTY BAR</p>
        <p>Osu Oxford Street, Accra, Ghana</p>
        <p>Adum Boutique, Kumasi</p>
        <p>Tel: +233 30 555 0194</p>
      </div>

      <div className="receipt-section">
        <Row label="Order #:">
          <b>{order.orderNumber}</b>
        </Row>
        <Row label="Date:">{new Date(order.createdAt).toLocaleString()}</Row>
        <Row label="Channel:">
          <b className="uppercase">{order.channel}</b>
        </Row>
        {cashier && <Row label="Cashier:">{cashier}</Row>}
        <Row label="Customer:">{order.customerName}</Row>
        {order.customerPhone && <Row label="Phone:">{order.customerPhone}</Row>}
      </div>

      <div className="receipt-section">
        {order.items.map((item) => (
          <div key={item.id} className="receipt-item">
            <p className="receipt-bold receipt-wrap">{item.productName}</p>
            {item.shadeName && <p className="receipt-wrap">({item.shadeName})</p>}
            <div className="receipt-row">
              <span className="receipt-label">
                {item.quantity} x {plain(item.unitPriceCents)}
              </span>
              <span className="receipt-value receipt-bold">{plain(item.lineTotalCents)}</span>
            </div>
            {item.discountCents > 0 && <Row label="Discount:">-{plain(item.discountCents)}</Row>}
          </div>
        ))}
      </div>

      <div className="receipt-section">
        <Row label="Subtotal:">{money(order.subtotalCents)}</Row>
        {order.discountCents > 0 && (
          <Row label="Discounts:">
            {order.promoCode ? `${order.promoCode} ` : ''}-{money(order.discountCents)}
          </Row>
        )}
        {order.shippingCents > 0 && <Row label="Delivery:">{money(order.shippingCents)}</Row>}
        <div className="receipt-row receipt-total receipt-bold">
          <span className="receipt-label">TOTAL:</span>
          <span className="receipt-value">{money(order.totalCents)}</span>
        </div>
        <Row label="Method:">
          <span className="uppercase">{method}</span>
        </Row>
        <Row label="Status:">
          <span className="uppercase">{order.paymentStatus}</span>
        </Row>
        {order.amountTenderedCents > 0 && <Row label="Tendered:">{money(order.amountTenderedCents)}</Row>}
        {order.changeDueCents > 0 && <Row label="Change Due:">{money(order.changeDueCents)}</Row>}
      </div>

      {order.notes && <p className="receipt-section receipt-wrap">Note: {order.notes}</p>}
      <p className="receipt-foot">Thank you for glowing with BeauTen!</p>
    </div>
    </div>
  );
}

/** Print copy: a direct child of <body> so print CSS can hide the rest of the app (display:none
 *  removes it from layout, so no blank trailing page). Hidden on screen. */
export function ThermalReceiptPrintRoot({ order, cashierFallback }: { order: OrderDTO; cashierFallback?: string }) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <div id="receipt-print-root" className="hidden print:block">
      <ThermalReceipt order={order} cashierFallback={cashierFallback} />
    </div>,
    document.body
  );
}
