'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { ChevronDown, Heart, Search, ShoppingBag, User, X } from 'lucide-react';
import type { CatalogProduct } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

interface NavbarProps {
  products?: CatalogProduct[];
}

export function Navbar({ products = [] }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  const items = useCartStore((s) => s.items);
  const wishlistSlugs = useCartStore((s) => s.wishlistSlugs);
  const openDrawer = useCartStore((s) => s.openDrawer);

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);

  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 18);
      // Original behaviour: slide away while scrolling down past 500px, return on scroll up
      if (y > last && y > 500) setHidden(true);
      else if (y < last) setHidden(false);
      last = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!searchOpen && !mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [searchOpen, mobileOpen]);

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.variants.some((v) => v.shadeName.toLowerCase().includes(q))
      )
      .slice(0, 6);
  }, [products, query]);

  const shopCategories = useMemo(() => {
    const seen = new Map<string, string>();
    products.forEach((p) => seen.set(p.categorySlug, p.categoryName));
    return Array.from(seen, ([slug, name]) => ({ slug, name }));
  }, [products]);

  const navLinks = [
    { href: '/', label: 'Home' },
    { href: '/shop', label: 'Shop' },
    { href: '/about', label: 'About Us' },
    { href: '/blog', label: 'Blog' },
    { href: '/contact', label: 'Contact' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchOpen(false);
    const trimmed = query.trim();
    router.push(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : '/shop');
  };

  return (
    <>
      <header
        className={`header-area no-print ${scrolled ? 'is-stuck' : ''} ${
          hidden && !searchOpen && !mobileOpen ? 'is-hidden' : ''
        }`}
      >
        <div className="rr-container flex items-center justify-between gap-8 py-4 max-sm:py-3">
          <Link href="/" className="shrink-0">
            <img
              src="/assets/imgs/logo/logo.png"
              alt="BeauTen home"
              className="h-auto w-[120px] object-contain max-md:w-[100px] max-sm:w-[90px]"
              referrerPolicy="no-referrer"
            />
          </Link>

          <nav aria-label="Primary" className="hidden xl:flex items-center gap-10 2xl:gap-10">
            {navLinks.map((link) => {
              const active = link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              const hasMenu = link.href === '/shop' && shopCategories.length > 0;
              return (
                <div key={link.href} className={hasMenu ? 'menu-item-has-children' : 'relative'}>
                  <Link
                    href={link.href}
                    aria-current={active ? 'page' : undefined}
                    aria-haspopup={hasMenu ? 'true' : undefined}
                    className={`main-menu-link ${active ? 'is-active' : ''}`}
                  >
                    {link.label}
                    {hasMenu && <ChevronDown className="menu-caret h-3.5 w-3.5" aria-hidden="true" />}
                  </Link>
                  {hasMenu && (
                    <ul className="dp-menu">
                      <li><Link href="/shop">All products</Link></li>
                      {shopCategories.map((c) => (
                        <li key={c.slug}><Link href={`/shop/${c.slug}`}>{c.name}</Link></li>
                      ))}
                      <li><Link href="/wishlist">Wishlist</Link></li>
                      <li><Link href="/cart">Cart</Link></li>
                    </ul>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="flex items-center gap-[18px] shrink-0 max-md:gap-3">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search products"
              className="action-btn"
            >
              <Search className="h-5 w-5" />
            </button>

            <ThemeToggle className="action-btn" />

            <Link href="/account" aria-label="My account" className="action-btn hidden md:inline-flex">
              <User className="h-5 w-5" />
            </Link>

            <Link
              href="/wishlist"
              aria-label={`Wishlist, ${wishlistSlugs.length} saved`}
              className="action-btn hidden lg:inline-flex"
            >
              <Heart className="h-5 w-5" />
              {wishlistSlugs.length > 0 && <span className="action-badge tabular-nums">{wishlistSlugs.length}</span>}
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label={`Open cart, ${totalCount} ${totalCount === 1 ? 'item' : 'items'}`}
              className="action-btn"
            >
              <ShoppingBag className="h-5 w-5" />
              {totalCount > 0 && <span className="action-badge tabular-nums">{totalCount}</span>}
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="bar-icon xl:hidden"
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </header>

      {/* Predictive Search Overlay */}
      {searchOpen && (
        <div
          className="search-veil fixed inset-0 z-[200] flex items-start justify-center pt-20 px-4"
          onClick={(e) => e.target === e.currentTarget && setSearchOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Search BeauTen catalog"
        >
          <div className="search-field-holder w-full max-w-2xl rounded-[20px] bg-white p-6 shadow-[0_10px_40px_rgba(0,0,0,0.08)] border border-[#E5E2DC]">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
              <span className="font-display text-xl font-bold text-[#0C0C0C]">
                Search BeauTen
              </span>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#5B5B5B] hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSearchSubmit} className="mt-4 flex gap-3">
              <input
                type="search"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by product, shade or brand"
                className="flex-1 rounded-full border border-[#DADADA] px-4 py-3 text-sm text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
              />
              <button
                type="submit"
                className="rr-btn-button4 !px-6 !py-3 !text-sm"
              >
                Search
              </button>
            </form>

            {query.trim().length > 0 && (
              <div className="mt-5 divide-y divide-[#F1EFEA]">
                {searchResults.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5B5B5B]">
                    No results for &ldquo;{query}&rdquo;. Try a shade name, a brand, or a category like lipstick.
                  </p>
                ) : (
                  searchResults.map((p) => {
                    const price = p.variants[0]?.priceCents ?? 0;
                    return (
                      <Link
                        key={p.id}
                        href={`/products/${p.slug}`}
                        onClick={() => setSearchOpen(false)}
                        className="flex items-center justify-between gap-4 py-3 hover:bg-[#FAF9F6] px-2 rounded-lg transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img loading="lazy" decoding="async"
                            src={p.imageUrl}
                            alt={p.name}
                            className="h-12 w-12 rounded-lg object-cover shrink-0 bg-[#FAF9F6]"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0C0C0C] text-sm">
                              {p.name}
                            </p>
                            <p className="truncate text-xs text-[#5B5B5B]">
                              {p.brand} · {p.categoryName} · {p.variants.length} shade
                              {p.variants.length === 1 ? '' : 's'}
                            </p>
                          </div>
                        </div>
                        <span className="text-sm font-bold text-[#EE2D7A] tabular-nums shrink-0">
                          {formatCurrency(price)}
                        </span>
                      </Link>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-[200] flex justify-end bg-black/50 backdrop-blur-xs xl:hidden" onClick={(e) => e.target === e.currentTarget && setMobileOpen(false)}>
          <div className="flex h-full w-80 max-w-full flex-col justify-between bg-white p-6 shadow-xl">
            <div>
              <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
                <img
                  src="/assets/imgs/logo/logo.png"
                  alt="BeauTen"
                  className="h-8 w-auto object-contain"
                  referrerPolicy="no-referrer"
                />
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <nav className="mt-6 flex flex-col gap-2">
                {navLinks.map((link) => (
                  <React.Fragment key={link.href}>
                  <Link
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 font-display text-base font-medium text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                  >
                    {link.label}
                  </Link>
                  {link.href === '/shop' &&
                    shopCategories.map((c) => (
                      <Link
                        key={c.slug}
                        href={`/shop/${c.slug}`}
                        onClick={() => setMobileOpen(false)}
                        className="ml-4 rounded-lg px-3 py-1.5 text-sm text-[#5B5B5B] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                      >
                        {c.name}
                      </Link>
                    ))}
                  </React.Fragment>
                ))}
                <Link
                  href="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 font-display text-base font-medium text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  Wishlist ({wishlistSlugs.length})
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 font-display text-base font-medium text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  My Account
                </Link>
                <Link
                  href="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 font-display text-base font-medium text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  Cart ({totalCount})
                </Link>
              </nav>
            </div>

            <div className="border-t border-[#E5E2DC] pt-4">
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg border border-[#E5E2DC] px-4 py-2.5 text-center text-sm font-semibold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                Staff portal & POS
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
