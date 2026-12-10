# CLAUDE.md — BeauTen E-Commerce & In-Store Mini POS

This file provides architectural guidance, coding standards, workflow rules, and domain invariants for Claude Code when refactoring and building the **BeauTen** Beauty & Cosmetics platform.

---

## 1. Project Overview & Goals

We are refactoring the static **BeauTen** HTML/CSS/JS beauty & cosmetics template into a full-featured, production-ready **Next.js (App Router) + TypeScript** application featuring:
1. **Customer Storefront:** Pixel-accurate migration of the original BeauTen design with dynamic catalog filtering, shade/variant selection, persistent cart/wishlist, customer accounts, and online checkout.
2. **Admin Store Dashboard (`/admin`):** Product/variant catalog management, stock control, promo codes, and online order fulfillment.
3. **In-Store Mini POS (`/admin/pos`):** A fast, keyboard- and barcode-scanner-friendly Point of Sale register for walk-in shop customers, sharing the **exact same real-time inventory pool** as the online store.

---

## 2. Tech Stack & Conventions

- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
- **Styling:** Tailwind CSS + CSS Modules / `globals.css` (preserving original theme CSS custom properties, typography, keyframes, and `@media print` thermal receipt styles)
- **Database & ORM:** PostgreSQL + Drizzle ORM (`src/db/schema.ts`, `src/db/index.ts`)
- **State Management:** Zustand with `localStorage` persistence for customer cart (`useCartStore`) and multi-cart register sessions (`usePosStore`)
- **Validation:** Zod for all Server Actions, API route payloads, and form inputs
- **Authentication & RBAC:** Auth.js (NextAuth) with three roles: `'customer' | 'cashier' | 'admin'`
- **Payments:** Paystack (Mobile Money & cards, Ghana/Africa) and/or Stripe, verified via server-side webhooks
- **Transactional Email:** Resend + React Email

---

## 3. Target Directory Structure

```text
src/
├── app/
│   ├── (storefront)/              # Public e-commerce routes (shared Navbar/Footer)
│   │   ├── page.tsx               # Home (migrated from index.html)
│   │   ├── shop/
│   │   │   ├── page.tsx           # Full catalog + filters
│   │   │   └── [category]/page.tsx
│   │   ├── products/[slug]/page.tsx
│   │   ├── about/page.tsx
│   │   ├── blog/page.tsx
│   │   ├── cart/page.tsx
│   │   ├── checkout/page.tsx
│   │   ├── contact/page.tsx
│   │   └── account/               # Customer order history & addresses
│   ├── admin/                     # Protected by admin/cashier middleware
│   │   ├── layout.tsx
│   │   ├── page.tsx               # Store KPIs & overview
│   │   ├── products/page.tsx      # Products, shades, SKUs, barcodes & stock
│   │   ├── orders/page.tsx        # Unified online + POS order log
│   │   └── pos/
│   │       └── page.tsx           # In-Store Mini POS Terminal
│   ├── api/
│   │   └── webhooks/
│   │       └── paystack/route.ts  # Verified payment webhook
│   ├── globals.css                # Legacy CSS variables, keyframes & @media print
│   └── layout.tsx                 # Root HTML, fonts, providers
├── components/
│   ├── layout/                    # Navbar, MobileDrawer, SearchOverlay, Footer
│   ├── storefront/                # HeroSection, ProductCard, VideoModal, CartDrawer
│   ├── pos/                       # PosCatalog, PosCart, CheckoutModal, ThermalReceipt, ShiftSummary
│   └── ui/                        # Reusable primitives
├── data/                          # Typed mock seed data extracted from static HTML
├── db/
│   ├── index.ts                   # Drizzle client
│   ├── schema.ts                  # Normalized PostgreSQL tables
│   └── seed.ts                    # Idempotent DB seeder
├── lib/
│   ├── actions/                   # Zod-validated Server Actions (checkout, POS sale, stock)
│   ├── auth.ts                    # Auth.js config & role helpers
│   └── utils.ts                   # Currency formatting, SKU/barcode helpers
└── store/
    ├── cart-store.ts              # Customer persistent cart
    └── pos-store.ts               # POS active + parked carts & split payments
```

---

## 4. Phased Execution Rules (Follow Strictly)

### Phase 1: Static HTML/CSS/JS -> Next.js UI Refactor
1. **Audit First:** Before writing code, inspect all legacy `.html`, `.css`, `.js`, and asset folders. Inventory every third-party library (e.g., Bootstrap, Owl Carousel, Slick, Magnific Popup, FontAwesome) and interactive widget.
2. **Zero Visual Regression:** Preserve exact typography, spacing, colors, responsive breakpoints, hover states, SVG shapes, and custom CSS animations.
3. **Asset Migration:** Move all static images, icons, and fonts into `public/`. Use `next/image` where safe without breaking custom CSS positioning or aspect ratios.
4. **No jQuery or Direct DOM Manipulation:** Replace legacy jQuery/vanilla JS (carousels, mobile menu drawer, search overlay, video lightbox modal, sticky header, cart badge) with clean, accessible React state/hooks or lightweight React equivalents (e.g., Embla/Swiper).
5. **Parity Verification:** After migrating each page (`index.html` first, then secondary pages), verify all sections, links, modals, and responsive breakpoints against the original template.

### Phase 2: E-Commerce Backend & Storefront Wiring
1. **Database & Seeding:** Implement normalized Drizzle schemas (`users`, `categories`, `collections`, `products`, `product_variants`, `orders`, `order_items`, `reviews`) and seed from `src/data/`.
2. **Cart & Search:** Connect `useCartStore` (`localStorage` + logged-in DB sync) to `CartDrawer` and navbar counters; wire predictive search across product names, categories, and shades.
3. **Checkout & Webhooks:** Validate checkout forms with Zod. Never mark an online order `paid` from the client—only confirm payment inside verified server-side webhooks (`/api/webhooks/paystack`) using HMAC signature verification.

### Phase 3: In-Store Mini POS (`/admin/pos`)
1. **Keyboard & Barcode Scanner UX:** Keep the catalog search input auto-focused (when no modal is open) so USB/Bluetooth HID barcode scanners immediately match `product_variants.barcode` or `sku` and add to cart on `Enter`.
2. **Register Features:**
   - Support item-level and cart-level discounts (fixed amount or percentage).
   - Default customer to `"Walk-in Customer"` with optional phone/name lookup.
   - Support **Park / Hold Sale** so cashiers can pause a cart and serve the next customer.
   - Support **Cash** (with quick denomination buttons and live `change_due`), **Mobile Money / Card**, and **Split Payments**.
3. **Thermal Receipt Printing (`80mm`):**
   - Provide a post-checkout receipt modal styled with `@media print` for **80mm thermal paper** (store header, order #, timestamp, cashier name, itemized lines, discount, total, payment method, change due) with one-click print and instant "New Sale" reset.
4. **Shift Reconciliation:** Include a daily shift summary showing POS sales totals broken down by Cash vs. MoMo/Card.

---

## 5. Critical Database & Business Invariants

- **Single Inventory Pool:** Online orders and `/admin/pos` sales read and decrement the **same** `product_variants.stock` column.
- **Atomic Stock Deduction:** Every checkout (online webhook or POS Server Action) **must** execute inside a database transaction (`db.transaction(...)`), verify `stock >= requestedQty` before decrementing, and abort with a clear error if stock is insufficient.
- **Channel & Audit Tracking:** Every row in `orders` must record:
  - `channel`: `'online' | 'pos'`
  - `payment_method`: `'cash' | 'momo' | 'card' | 'split'`
  - `cashier_id`: nullable FK to `users.id` (required when `channel === 'pos'`)
  - `amount_tendered` & `change_due`: recorded for cash/split POS transactions
- **Variant Identifiers:** `product_variants` must maintain a unique `sku` and indexed `barcode` for instant POS lookup.
- **Role Protection:** `/admin` routes require `admin` or `cashier` roles; destructive catalog/settings mutations require `admin`.

---

## 6. Coding & Quality Standards

- **Type Safety:** Never use `any`. Infer database types directly from Drizzle (`typeof products.$inferSelect`, `typeof products.$inferInsert`).
- **Server vs. Client Boundaries:** Default to React Server Components for data fetching; isolate `'use client'` to interactive leaves (drawers, modals, carousels, POS terminal controls).
- **Input Validation:** Validate every Server Action and API route body with Zod before touching the database.
- **Error Handling:** Return structured `{ success: boolean; error?: string; data?: T }` responses from Server Actions so UI components can display clear toast/inline feedback.
