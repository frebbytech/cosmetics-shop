'use client';

import React, { useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

export function CartDrawer() {
  const isOpen = useCartStore((s) => s.isDrawerOpen);
  const closeDrawer = useCartStore((s) => s.closeDrawer);
  const items = useCartStore((s) => s.items);
  const updateQuantity = useCartStore((s) => s.updateQuantity);
  const removeItem = useCartStore((s) => s.removeItem);

  const subtotalCents = useMemo(
    () => items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0),
    [items]
  );

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeDrawer();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, closeDrawer]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[200] flex justify-end bg-black/50 backdrop-blur-xs"
      onClick={(e) => e.target === e.currentTarget && closeDrawer()}
      role="dialog"
      aria-modal="true"
      aria-label="Cart"
    >
      <div className="flex h-full w-full max-w-md flex-col bg-white shadow-[-20px_0_60px_rgba(0,0,0,0.1)] [animation:drawerIn_0.4s_ease-in-out_both]">
        <div className="flex items-center justify-between border-b border-[#E6E6E6] px-6 py-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-[#EE2D7A]" />
            <h2 className="page-title-sm">Your cart</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close cart"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0C0C0C] text-white transition-all duration-300 hover:rotate-90 hover:bg-[#EE2D7A]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A] mb-4">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="font-display text-xl font-bold text-[#0C0C0C]">Your cart is empty</p>
              <p className="mt-2 text-sm text-[#5B5B5B] max-w-xs">
                Add a product and it will show up here.
              </p>
              <Link
                href="/shop"
                onClick={closeDrawer}
                className="mt-6 beauten-btn-primary"
              >
                Shop all products
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#E6E6E6]">
              {items.map((item) => (
                <li key={item.variantId} className="flex gap-4 py-4">
                  <img loading="lazy" decoding="async"
                    src={item.imageUrl}
                    alt={item.productName}
                    className="h-20 w-20 rounded-lg object-cover bg-[#FFEFF2] shrink-0"
                    referrerPolicy="no-referrer"
                  />
                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          href={`/products/${item.productSlug}`}
                          onClick={closeDrawer}
                          className="block truncate font-display text-base font-medium text-[#0C0C0C] transition-colors hover:text-[#EE2D7A]"
                        >
                          {item.productName}
                        </Link>
                        <div className="mt-1 flex items-center gap-2 text-xs text-[#5B5B5B]">
                          <span
                            className="inline-block h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: item.shadeHex }}
                          />
                          <span>{item.shadeName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.sizeLabel}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem(item.variantId)}
                        aria-label={`Remove ${item.productName}`}
                        className="text-[#5B5B5B] hover:text-[#DC2626] p-1"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="qty-pill !bg-[#FFEFF2] !gap-1 !px-2 !py-1.5">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="qty-btn !h-6 !w-6"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-8 text-center text-sm font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                          disabled={item.quantity >= item.maxStock}
                          aria-label="Increase quantity"
                          className="qty-btn !h-6 !w-6"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-display text-base font-bold text-[#0C0C0C] tabular-nums">
                        {formatCurrency(item.priceCents * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E6E6E6] bg-[#FFEFF2] px-6 py-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#5B5B5B]">Subtotal</span>
              <span className="font-display text-2xl font-bold text-[#EE2D7A] tabular-nums">
                {formatCurrency(subtotalCents)}
              </span>
            </div>
            <p className="text-xs text-[#5B5B5B]">
              {subtotalCents >= 5000
                ? 'You’ve unlocked free shipping.'
                : `Add ${formatCurrency(5000 - subtotalCents)} more to get free shipping.`}
            </p>
            <div className="grid grid-cols-2 gap-3">
              <Link
                href="/cart"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-full border border-[#0C0C0C] bg-white py-3 font-display text-base font-medium text-[#0C0C0C] transition-colors hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                View cart
              </Link>
              <Link
                href="/checkout"
                onClick={closeDrawer}
                className="flex items-center justify-center rounded-full bg-[#0C0C0C] py-3 font-display text-base font-medium text-white transition-colors hover:bg-[#EE2D7A]"
              >
                Checkout
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
