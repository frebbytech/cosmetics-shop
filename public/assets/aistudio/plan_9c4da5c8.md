# BeauTen E-Commerce & Mini POS — AI Build Prompts & Roadmap

This guide consolidates the step-by-step AI prompts and production architecture plan to refactor the **BeauTen** static HTML/CSS/JS template into a full-featured, production-ready **Next.js (App Router) + TypeScript** e-commerce store with an integrated in-store **Mini POS (Point of Sale)** system.

---

## Prompt 1: Refactor Static HTML/CSS/JS to Next.js (Zero Visual Regression)

Copy and paste this prompt into your AI coding assistant (Cursor, Claude Code, Windsurf, or Gemini) inside your project workspace first:

```markdown
Act as a Senior Full-Stack Next.js Architect. I want to refactor my existing static HTML/CSS/JS e-commerce template (BeauTen) into a modern, pixel-accurate Next.js (App Router) + TypeScript application without losing a single visual detail, animation, asset, or interactive behavior.

### Rules & Constraints
1. **Zero Visual Regression:** Preserve exact typography, spacing, colors, responsive breakpoints, hover states, SVG shapes, and custom CSS animations.
2. **Asset Migration:** Move all images, icons, fonts, and media into `public/` and reference them cleanly. Upgrade images to `next/image` where appropriate without breaking custom CSS positioning or aspect ratios.
3. **CSS Strategy:** Migrate existing stylesheets systematically into modular CSS / Tailwind CSS (or keep base theme variables/keyframes intact in `globals.css`) so no legacy class rules or cascade behaviors are accidentally dropped.
4. **JavaScript Interactivity:** Replace jQuery/vanilla DOM manipulation (sliders, mobile drawer menu, search overlay, video lightbox modal, cart badge/drawer, sticky headers) with clean, accessible React state and hooks (`useState`, `useEffect`, or lightweight React equivalents like Swiper/Embla if sliders exist).
5. **Component Architecture:** Break each HTML page into clean, typed, reusable components (`Navbar`, `HeroSection`, `ProductCard`, `VideoModal`, `CartDrawer`, `Footer`, etc.) with mock data extracted into `src/data/` TypeScript files so the UI is ready for a database.

### Execution Workflow (Follow Step-by-Step)
- **Step 1: Audit.** Inspect all HTML files, CSS stylesheets, JS scripts, and asset folders in this project. List every page, third-party JS/CSS library (e.g., Bootstrap, Owl Carousel, Slick, Magnific Popup, FontAwesome), and interactive widget found.
- **Step 2: Scaffold & Theme Setup.** Initialize the Next.js App Router + TypeScript structure, configure Google/local fonts, migrate CSS variables/base styles, and set up the root layout (`app/layout.tsx`) with shared header/footer.
- **Step 3: Section-by-Section Migration.** Convert `index.html` first, verifying every section against the original markup. Then convert all secondary pages (Shop, Product Details, About, Blog, Cart, Checkout, Contact).
- **Step 4: Parity Checklist.** At the end of each page migration, provide a checklist confirming every section, link, modal, and responsive state matches the original template.

Begin with **Step 1 (Audit)** now and show me the full inventory before writing code.
```

---

## Prompt 2: Full-Featured E-Commerce Backend & Storefront Logic

Once the visual UI migration in Prompt 1 is complete, use this prompt to wire up the database, persistent cart, checkout, payments, and admin management:

```markdown
Act as a Senior Full-Stack Next.js Architect. Upgrade our refactored BeauTen Next.js (App Router) + TypeScript storefront into a complete, production-ready e-commerce application.

### Core Deliverables
1. **Database & ORM Setup (PostgreSQL + Drizzle ORM):**
   - Design normalized schemas for `users`, `categories`, `collections`, `products`, `product_variants` (shades, sizes, prices, stock counts, SKU, barcode), `orders`, `order_items`, and `reviews`.
   - Seed the database with initial product and category data migrated from `src/data/`.

2. **Persistent Shopping Cart & Wishlist:**
   - Build a typed Zustand cart store with `localStorage` persistence (and server sync for authenticated customers).
   - Connect the slide-over `CartDrawer`, navbar item counter, quantity steppers, promo/discount code input, and subtotal calculator.

3. **Live Search, Filtering & Dynamic Routes:**
   - Replace the static search overlay with instant predictive search across product names, categories, and shades.
   - Implement dynamic routes for `/shop`, `/shop/[category]`, and `/products/[slug]` with shade swatch selectors, stock availability indicators, and verified customer reviews.

4. **Authentication & Customer Accounts:**
   - Set up Auth.js (NextAuth) with role-based access control (`customer` vs. `cashier` vs. `admin`).
   - Build `/account` pages for order history, order tracking, saved shipping addresses, and wishlist items.

5. **Checkout, Payments & Transactional Emails:**
   - Build a validated multi-step `/checkout` flow (Zod + React Hook Form) calculating shipping fees and discounts.
   - Integrate **Paystack** (for Mobile Money & local cards) and/or **Stripe**, including a secure server-side webhook (`/api/webhooks/paystack`) that verifies payment signatures, marks orders as paid, and decrements stock atomically.
   - Trigger automated order confirmation emails via Resend + React Email.

6. **Admin Store Dashboard (`/admin`):**
   - Build protected CRUD views for managing products, shade variants, stock adjustments, discount codes, and online order fulfillment statuses.

Implement this phase by phase, starting with the Drizzle database schema and seed script.
```

---

## Prompt 3: In-Store Mini POS (Point of Sale) System (`/admin/pos`)

Use this prompt to add the walk-in shop register inside `/admin/pos`, sharing the exact same real-time inventory pool as the online store:

```markdown
Act as a Senior Full-Stack Next.js Architect. Build a fast, keyboard-friendly Mini POS (Point of Sale) module inside the protected `/admin/pos` route of our BeauTen e-commerce Next.js (App Router) + TypeScript application.

### Core Requirements
1. **Unified Inventory & Orders:**
   - Ensure `product_variants` includes `sku` (unique) and `barcode` (indexed) fields for instant barcode scanner lookup.
   - Extend the `orders` schema with `channel` (`'online' | 'pos'`), `payment_method` (`'cash' | 'momo' | 'card' | 'split'`), `cashier_id`, `amount_tendered`, and `change_due`.
   - Every completed POS sale must atomically decrement variant stock inside a database transaction and prevent checkout if stock is insufficient.

2. **POS Terminal UI (`/admin/pos`):**
   - **Left Pane (Product Catalog & Scanner):** Instant search bar (auto-focused for USB/Bluetooth HID barcode scanners), category filter pills, and a responsive product/shade grid showing live stock badges and prices.
   - **Right Pane (Active Register Cart):** Line items with `+`/`-` quantity controls, item/cart-level discount input (fixed amount or `%`), optional walk-in customer phone/name lookup (defaults to `"Walk-in Customer"`), and a **"Park / Hold Sale"** feature to switch between multiple active carts.
   - **Checkout Modal:**
     - Payment method selector: **Cash** (with quick denomination buttons and live `Change Due` calculation), **Mobile Money / Card**, or **Split Payment**.
     - Submitting calls a validated Server Action / API route to record the `pos` order, deduct stock, and return the receipt payload.

3. **Thermal Receipt Print View:**
   - Include a clean receipt modal after checkout with a `@media print` stylesheet formatted for **80mm thermal receipt printers** (store logo, order #, date/time, cashier, itemized list, discount, total, payment method, change due) plus a one-click **"Print Receipt"** and **"New Sale"** reset button.

4. **Daily POS Shift Summary:**
   - Add a compact shift summary drawer/modal showing today's total POS sales broken down by Cash vs. MoMo/Card so the cashier can reconcile the drawer at closing.

Start by showing the schema updates, the Zustand POS cart store (with parked carts support), and the `/admin/pos` page implementation.
```

---

## Production Launch & Hardware Checklist

### Technical & Security Checklist
- [ ] **SEO:** Dynamic `generateMetadata`, OpenGraph social cards, JSON-LD `Product` structured data, `sitemap.xml`, and `robots.txt`.
- [ ] **Validation & Rate Limiting:** Server-side Zod schema validation on all Server Actions/API routes and rate limiting on auth/checkout endpoints.
- [ ] **Media Optimization:** Product imagery hosted on Cloudinary, UploadThing, or AWS S3 with `next/image` optimization.
- [ ] **Monitoring:** Deployed on Vercel with error tracking (Sentry) and automated database backups.

### Recommended In-Store POS Hardware (Plug-and-Play)
- **Terminal Device:** Any laptop, desktop, or tablet running Google Chrome.
- **Barcode Scanner:** Standard USB or Bluetooth 1D/2D barcode scanner in HID keyboard mode (no extra drivers required).
- **Receipt Printer:** Standard 80mm USB/Bluetooth thermal printer (e.g., Xprinter) using Chrome's `--kiosk-printing` flag for instant one-click receipts.
