'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface PosCartItem {
  variantId: number;
  productId: number;
  productName: string;
  shadeName: string;
  sku: string;
  barcode: string;
  unitPriceCents: number;
  quantity: number;
  maxStock: number;
  discountCents: number;
  imageUrl: string;
}

export interface PosCartSession {
  id: string;
  label: string;
  customerName: string;
  customerPhone: string;
  items: PosCartItem[];
  cartDiscountType: 'fixed' | 'percentage';
  cartDiscountValue: number;
  notes: string;
  createdAt: string;
}

function createEmptySession(index: number): PosCartSession {
  return {
    id: `pos-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    label: `Register #${index}`,
    customerName: 'Walk-in Customer',
    customerPhone: '',
    items: [],
    cartDiscountType: 'fixed',
    cartDiscountValue: 0,
    notes: '',
    createdAt: new Date().toISOString(),
  };
}

interface PosState {
  carts: PosCartSession[];
  activeCartId: string;
  addItem: (item: Omit<PosCartItem, 'quantity' | 'discountCents'>) => { ok: boolean; error?: string };
  updateQuantity: (variantId: number, quantity: number) => void;
  updateItemDiscount: (variantId: number, discountCents: number) => void;
  removeItem: (variantId: number) => void;
  setCustomer: (name: string, phone: string) => void;
  setCartDiscount: (type: 'fixed' | 'percentage', value: number) => void;
  setNotes: (notes: string) => void;
  parkAndCreateNewCart: () => void;
  switchCart: (cartId: string) => void;
  deleteCart: (cartId: string) => void;
  clearActiveCart: () => void;
}

const initialSession = createEmptySession(1);

export const usePosStore = create<PosState>()(
  persist(
    (set, get) => ({
      carts: [initialSession],
      activeCartId: initialSession.id,

      addItem: (item) => {
        const state = get();
        const active = state.carts.find((c) => c.id === state.activeCartId) ?? state.carts[0];
        if (!active) return { ok: false, error: 'No active register cart.' };
        if (item.maxStock <= 0) {
          return { ok: false, error: `${item.productName} (${item.shadeName}) is out of stock.` };
        }

        const existing = active.items.find((i) => i.variantId === item.variantId);
        if (existing && existing.quantity >= item.maxStock) {
          return {
            ok: false,
            error: `Only ${item.maxStock} in stock for ${item.productName} (${item.shadeName}).`,
          };
        }

        const nextItems = existing
          ? active.items.map((i) =>
              i.variantId === item.variantId
                ? { ...i, quantity: Math.min(item.maxStock, i.quantity + 1), maxStock: item.maxStock }
                : i
            )
          : [...active.items, { ...item, quantity: 1, discountCents: 0 }];

        set({
          carts: state.carts.map((c) => (c.id === active.id ? { ...c, items: nextItems } : c)),
        });
        return { ok: true };
      },

      updateQuantity: (variantId, quantity) =>
        set((state) => ({
          carts: state.carts.map((c) => {
            if (c.id !== state.activeCartId) return c;
            if (quantity <= 0) {
              return { ...c, items: c.items.filter((i) => i.variantId !== variantId) };
            }
            return {
              ...c,
              items: c.items.map((i) =>
                i.variantId === variantId
                  ? { ...i, quantity: Math.min(i.maxStock, Math.max(1, quantity)) }
                  : i
              ),
            };
          }),
        })),

      updateItemDiscount: (variantId, discountCents) =>
        set((state) => ({
          carts: state.carts.map((c) => {
            if (c.id !== state.activeCartId) return c;
            return {
              ...c,
              items: c.items.map((i) =>
                i.variantId === variantId
                  ? {
                      ...i,
                      discountCents: Math.min(
                        i.unitPriceCents * i.quantity,
                        Math.max(0, discountCents)
                      ),
                    }
                  : i
              ),
            };
          }),
        })),

      removeItem: (variantId) =>
        set((state) => ({
          carts: state.carts.map((c) =>
            c.id === state.activeCartId
              ? { ...c, items: c.items.filter((i) => i.variantId !== variantId) }
              : c
          ),
        })),

      setCustomer: (customerName, customerPhone) =>
        set((state) => ({
          carts: state.carts.map((c) =>
            c.id === state.activeCartId ? { ...c, customerName, customerPhone } : c
          ),
        })),

      setCartDiscount: (cartDiscountType, cartDiscountValue) =>
        set((state) => ({
          carts: state.carts.map((c) =>
            c.id === state.activeCartId
              ? { ...c, cartDiscountType, cartDiscountValue: Math.max(0, cartDiscountValue) }
              : c
          ),
        })),

      setNotes: (notes) =>
        set((state) => ({
          carts: state.carts.map((c) => (c.id === state.activeCartId ? { ...c, notes } : c)),
        })),

      parkAndCreateNewCart: () =>
        set((state) => {
          const fresh = createEmptySession(state.carts.length + 1);
          return {
            carts: [...state.carts, fresh],
            activeCartId: fresh.id,
          };
        }),

      switchCart: (cartId) => set({ activeCartId: cartId }),

      deleteCart: (cartId) =>
        set((state) => {
          const remaining = state.carts.filter((c) => c.id !== cartId);
          if (remaining.length === 0) {
            const fresh = createEmptySession(1);
            return { carts: [fresh], activeCartId: fresh.id };
          }
          return {
            carts: remaining,
            activeCartId:
              state.activeCartId === cartId ? remaining[0].id : state.activeCartId,
          };
        }),

      clearActiveCart: () =>
        set((state) => ({
          carts: state.carts.map((c) =>
            c.id === state.activeCartId
              ? {
                  ...c,
                  customerName: 'Walk-in Customer',
                  customerPhone: '',
                  items: [],
                  cartDiscountType: 'fixed',
                  cartDiscountValue: 0,
                  notes: '',
                }
              : c
          ),
        })),
    }),
    {
      name: 'beauten-pos-carts-v1',
    }
  )
);
