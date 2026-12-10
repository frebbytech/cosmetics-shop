'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface CartItem {
  variantId: number;
  productId: number;
  productSlug: string;
  productName: string;
  shadeName: string;
  shadeHex: string;
  sizeLabel: string;
  sku: string;
  priceCents: number;
  imageUrl: string;
  quantity: number;
  maxStock: number;
}

interface CartState {
  items: CartItem[];
  wishlistSlugs: string[];
  isDrawerOpen: boolean;
  promoCode: string | null;
  promoDiscountCents: number;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: Omit<CartItem, 'quantity'>, qty?: number, openDrawerOnAdd?: boolean) => void;
  updateQuantity: (variantId: number, quantity: number) => void;
  removeItem: (variantId: number) => void;
  clearCart: () => void;
  setPromo: (code: string | null, discountCents: number) => void;
  toggleWishlist: (slug: string) => void;
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      wishlistSlugs: [],
      isDrawerOpen: false,
      promoCode: null,
      promoDiscountCents: 0,

      openDrawer: () => set({ isDrawerOpen: true }),
      closeDrawer: () => set({ isDrawerOpen: false }),

      addItem: (item, qty = 1, openDrawerOnAdd = true) =>
        set((state) => {
          const existing = state.items.find((i) => i.variantId === item.variantId);
          let nextItems: CartItem[];
          if (existing) {
            const nextQty = Math.min(item.maxStock, existing.quantity + qty);
            nextItems = state.items.map((i) =>
              i.variantId === item.variantId ? { ...i, quantity: nextQty, maxStock: item.maxStock } : i
            );
          } else {
            const clamped = Math.min(item.maxStock, Math.max(1, qty));
            if (clamped <= 0) return state;
            nextItems = [...state.items, { ...item, quantity: clamped }];
          }
          return {
            items: nextItems,
            isDrawerOpen: openDrawerOnAdd ? true : state.isDrawerOpen,
          };
        }),

      updateQuantity: (variantId, quantity) =>
        set((state) => {
          if (quantity <= 0) {
            return {
              items: state.items.filter((i) => i.variantId !== variantId),
            };
          }
          return {
            items: state.items.map((i) =>
              i.variantId === variantId
                ? { ...i, quantity: Math.min(i.maxStock, Math.max(1, quantity)) }
                : i
            ),
          };
        }),

      removeItem: (variantId) =>
        set((state) => ({
          items: state.items.filter((i) => i.variantId !== variantId),
        })),

      clearCart: () =>
        set({
          items: [],
          promoCode: null,
          promoDiscountCents: 0,
        }),

      setPromo: (promoCode, promoDiscountCents) =>
        set({ promoCode, promoDiscountCents }),

      toggleWishlist: (slug) =>
        set((state) => {
          const exists = state.wishlistSlugs.includes(slug);
          return {
            wishlistSlugs: exists
              ? state.wishlistSlugs.filter((s) => s !== slug)
              : [...state.wishlistSlugs, slug],
          };
        }),
    }),
    {
      name: 'beauten-cart-v1',
      partialize: (state) => ({
        items: state.items,
        wishlistSlugs: state.wishlistSlugs,
        promoCode: state.promoCode,
        promoDiscountCents: state.promoDiscountCents,
      }),
    }
  )
);
