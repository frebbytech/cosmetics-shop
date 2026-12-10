'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Heart, Menu, Search, ShoppingBag, User, X } from 'lucide-react';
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
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  const items = useCartStore((s) => s.items);
  const wishlistSlugs = useCartStore((s) => s.wishlistSlugs);
  const openDrawer = useCartStore((s) => s.openDrawer);

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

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
        className={`sticky top-0 z-40 transition-colors duration-200 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md border-b border-[#E5E2DC] shadow-sm'
            : 'bg-[#FAF9F6]/95 backdrop-blur-sm border-b border-transparent'
        }`}
      >
        <div className="mx-auto flex max-w-[1350px] items-center justify-between gap-8 px-4 py-4 sm:px-6">
          {/* Zone 1: Brand Logo */}
          <Link href="/" className="shrink-0 whitespace-nowrap flex items-center gap-2">
            <img
              src="/assets/imgs/logo/logo.png"
              alt="BeauTen"
              className="h-9 w-auto object-contain"
              referrerPolicy="no-referrer"
            />
          </Link>

          {/* Zone 2: Single-line Primary Navigation */}
          <nav className="hidden lg:flex items-center gap-8">
            {navLinks.map((link) => {
              const active =
                link.href === '/' ? pathname === '/' : pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`whitespace-nowrap shrink-0 text-[15px] font-semibold transition-colors ${
                    active
                      ? 'text-[#EE2D7A]'
                      : 'text-[#0C0C0C] hover:text-[#EE2D7A]'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Utility Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Open product search"
              className="flex h-10 w-10 items-center justify-center rounded-full text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
            >
              <Search className="h-5 w-5" />
            </button>

            <Link
              href="/account"
              aria-label="Customer account"
              className="hidden sm:flex h-10 w-10 items-center justify-center rounded-full text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
            >
              <User className="h-5 w-5" />
            </Link>

            <Link
              href="/wishlist"
              aria-label="Wishlist"
              className="relative hidden md:flex h-10 w-10 items-center justify-center rounded-full text-[#0C0C0C] transition-colors hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
            >
              <Heart className="h-5 w-5" />
              {wishlistSlugs.length > 0 && (
                <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0C0C0C] px-1 text-[10px] font-bold text-white tabular-nums">
                  {wishlistSlugs.length}
                </span>
              )}
            </Link>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open shopping cart"
              className="relative flex h-10 items-center gap-2 rounded-full bg-[#0C0C0C] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#EE2D7A] whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="tabular-nums">{totalCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open mobile menu"
              className="flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[#E5E2DC] text-[#0C0C0C]"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Predictive Search Overlay */}
      {searchOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-xs pt-20 px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Search BeauTen catalog"
        >
          <div className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-2xl border border-[#E5E2DC]">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
              <span className="font-display text-xl font-bold text-[#0C0C0C]">
                Search Beauty & Skincare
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
                placeholder="Search lipsticks, cushions, shades, or brands..."
                className="flex-1 rounded-xl border border-[#DADADA] px-4 py-3 text-sm text-[#0C0C0C] focus:border-[#EE2D7A] focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#EE2D7A] px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-[#0C0C0C] whitespace-nowrap"
              >
                Search
              </button>
            </form>

            {query.trim().length > 0 && (
              <div className="mt-5 divide-y divide-[#F1EFEA]">
                {searchResults.length === 0 ? (
                  <p className="py-6 text-center text-sm text-[#5B5B5B]">
                    No products matched &ldquo;{query}&rdquo;.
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
                          <img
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
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs lg:hidden">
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
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMobileOpen(false)}
                    className="rounded-lg px-3 py-2.5 text-base font-semibold text-[#0C0C0C] hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  href="/wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-base font-semibold text-[#0C0C0C] hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  Wishlist ({wishlistSlugs.length})
                </Link>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-base font-semibold text-[#0C0C0C] hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  My Account
                </Link>
                <Link
                  href="/cart"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-base font-semibold text-[#0C0C0C] hover:bg-[#FFEFF2] hover:text-[#EE2D7A]"
                >
                  Shopping Cart ({totalCount})
                </Link>
              </nav>
            </div>

            <div className="border-t border-[#E5E2DC] pt-4">
              <Link
                href="/admin"
                onClick={() => setMobileOpen(false)}
                className="block rounded-lg border border-[#E5E2DC] px-4 py-2.5 text-center text-sm font-semibold text-[#0C0C0C] hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
              >
                Staff Portal & Mini POS
              </Link>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
