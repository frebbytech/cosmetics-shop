'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { LayoutGrid, List, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import type { CatalogCategory, CatalogProduct } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';
import { ProductCard } from './ProductCard';

const SORT_LABELS = {
  featured: 'Featured',
  alphabetical: 'Name: A to Z',
  'price-low': 'Price: low to high',
  'price-high': 'Price: high to low',
  rating: 'Highest rated',
} as const;

interface ShopCatalogClientProps {
  categories: CatalogCategory[];
  products: CatalogProduct[];
  initialCategory?: string;
  initialSearch?: string;
}

export function ShopCatalogClient({
  categories,
  products,
  initialCategory = 'all',
  initialSearch = '',
}: ShopCatalogClientProps) {
  const [search, setSearch] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [selectedBrand, setSelectedBrand] = useState('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'in-stock' | 'on-sale'>('all');
  const [maxPriceDollars, setMaxPriceDollars] = useState(60);
  const [sortBy, setSortBy] = useState<'featured' | 'alphabetical' | 'price-low' | 'price-high' | 'rating'>('featured');
  const [sortOpen, setSortOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const addItem = useCartStore((s) => s.addItem);

  const brands = useMemo(
    () => Array.from(new Set(products.map((p) => p.brand))).sort(),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      const basePrice = p.variants[0]?.priceCents ?? 0;
      const totalStock = p.variants.reduce((acc, v) => acc + v.stock, 0);
      const hasDiscount = p.variants.some((v) => v.compareAtPriceCents !== null);

      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (selectedBrand !== 'all' && p.brand !== selectedBrand) return false;
      if (basePrice > maxPriceDollars * 100) return false;
      if (statusFilter === 'in-stock' && totalStock <= 0) return false;
      if (statusFilter === 'on-sale' && !hasDiscount) return false;

      if (q) {
        const match =
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.tag.toLowerCase().includes(q) ||
          p.variants.some((v) => v.shadeName.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      const aPrice = a.variants[0]?.priceCents ?? 0;
      const bPrice = b.variants[0]?.priceCents ?? 0;
      if (sortBy === 'alphabetical') return a.name.localeCompare(b.name);
      if (sortBy === 'price-low') return aPrice - bPrice;
      if (sortBy === 'price-high') return bPrice - aPrice;
      if (sortBy === 'rating') return b.rating - a.rating;
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }, [products, search, selectedCategory, selectedBrand, maxPriceDollars, statusFilter, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategory('all');
    setSelectedBrand('all');
    setStatusFilter('all');
    setMaxPriceDollars(60);
    setSortBy('featured');
  };

  const sidebarContent = (
    <div className="space-y-6">
      {/* Search */}
      <div className="panel">
        <h3 className="panel-title">Search</h3>
        <div className="relative">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search products or shades"
            className="field !py-3 !pr-11"
          />
          <Search className="pointer-events-none absolute right-3 top-3 h-4 w-4 text-[#5B5B5B]" />
        </div>
      </div>

      {/* Price */}
      <div className="panel">
        <div className="mb-5 flex items-center justify-between">
          <h3 className="panel-title !mb-0">Price</h3>
          <button
            type="button"
            onClick={resetFilters}
            className="text-xs font-semibold text-[#EE2D7A] hover:underline"
          >
            Reset filters
          </button>
        </div>
        <input
          type="range"
          min={10}
          max={60}
          value={maxPriceDollars}
          onChange={(e) => setMaxPriceDollars(Number(e.target.value))}
          className="w-full accent-[#EE2D7A]"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-[#5B5B5B] tabular-nums">
          <span>GH₵10.00</span>
          <span className="font-bold text-[#0C0C0C]">Up to GH₵{maxPriceDollars}.00</span>
        </div>
      </div>

      {/* Categories */}
      <div className="panel">
        <h3 className="panel-title">Categories</h3>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              selectedCategory === 'all'
                ? 'bg-white font-bold text-[#EE2D7A] shadow-sm'
                : 'text-[#464646] hover:bg-white hover:text-[#EE2D7A]'
            }`}
          >
            <span>All categories</span>
            <span className="text-xs tabular-nums">{products.length}</span>
          </button>
          {categories.map((cat) => {
            const count = products.filter((p) => p.categorySlug === cat.slug).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.slug)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                  selectedCategory === cat.slug
                    ? 'bg-white font-bold text-[#EE2D7A] shadow-sm'
                    : 'text-[#464646] hover:bg-white hover:text-[#EE2D7A]'
                }`}
              >
                <span>{cat.name}</span>
                <span className="text-xs tabular-nums">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Status */}
      <div className="panel">
        <h3 className="panel-title">Availability</h3>
        <div className="flex flex-wrap gap-2">
          {([
            { id: 'all', label: 'All' },
            { id: 'in-stock', label: 'In stock' },
            { id: 'on-sale', label: 'On sale' },
          ] as const).map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStatusFilter(st.id)}
              className={`rounded-full px-4 py-1.5 text-sm font-medium border transition-colors ${
                statusFilter === st.id
                  ? 'border-[#EE2D7A] bg-[#EE2D7A] text-white'
                  : 'border-[#DADADA] bg-white text-[#464646] hover:border-[#EE2D7A] hover:text-[#EE2D7A]'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Brand */}
      <div className="panel">
        <h3 className="panel-title">Brand</h3>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setSelectedBrand('all')}
            className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm ${
              selectedBrand === 'all'
                ? 'bg-white font-bold text-[#EE2D7A] shadow-sm'
                : 'text-[#464646] hover:bg-white hover:text-[#EE2D7A]'
            }`}
          >
            All brands
          </button>
          {brands.map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => setSelectedBrand(b)}
              className={`block w-full rounded-lg px-3 py-1.5 text-left text-sm ${
                selectedBrand === b
                  ? 'bg-white font-bold text-[#EE2D7A] shadow-sm'
                  : 'text-[#464646] hover:bg-white hover:text-[#EE2D7A]'
              }`}
            >
              {b}
            </button>
          ))}
        </div>
      </div>
    </div>
  );

  return (
    <section className="py-12 lg:py-16 bg-white">
      <div className="rr-container">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3">
            <div className="sticky top-24">
              {sidebarContent}
            </div>
          </aside>

          {/* Main Product Area */}
          <div className="lg:col-span-9">
            <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileFiltersOpen(true)}
                  className="filter-btn lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" />
                  Filters
                </button>
                <p className="text-lg text-[#5B5B5B] tabular-nums max-sm:text-base">
                  Showing <strong className="font-medium text-[#0C0C0C]">{filteredProducts.length}</strong> of{' '}
                  {products.length} products
                </p>
              </div>

              <div className="flex items-center gap-3">
                <div className="relative">
                  <button
                    type="button"
                    className="filter-btn"
                    aria-haspopup="listbox"
                    aria-expanded={sortOpen}
                    onClick={() => setSortOpen((o) => !o)}
                    onBlur={() => setTimeout(() => setSortOpen(false), 120)}
                  >
                    <SlidersHorizontal className="h-4 w-4" />
                    <span>{SORT_LABELS[sortBy]}</span>
                  </button>
                  {sortOpen && (
                    <div className="sort-menu" role="listbox" aria-label="Sort products">
                      {(Object.keys(SORT_LABELS) as Array<keyof typeof SORT_LABELS>).map((key) => (
                        <button
                          key={key}
                          type="button"
                          role="option"
                          aria-selected={sortBy === key}
                          className="sort-option"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSortBy(key);
                            setSortOpen(false);
                          }}
                        >
                          {SORT_LABELS[key]}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="hidden sm:flex items-center rounded-lg border border-[#DADADA] bg-white p-0.5">
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-label="Grid view"
                    className={`rounded-md p-1.5 ${
                      viewMode === 'grid' ? 'bg-[#EE2D7A] text-white' : 'text-[#5B5B5B] hover:text-[#EE2D7A]'
                    }`}
                  >
                    <LayoutGrid className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('list')}
                    aria-label="List view"
                    className={`rounded-md p-1.5 ${
                      viewMode === 'list' ? 'bg-[#EE2D7A] text-white' : 'text-[#5B5B5B] hover:text-[#EE2D7A]'
                    }`}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="panel !p-12 text-center">
                <p className="font-display text-2xl font-bold text-[#0C0C0C]">
                  No products match your filters
                </p>
                <p className="mt-2 text-sm text-[#5B5B5B]">
                  Try a higher price limit or a different search, or reset the filters to see everything.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-6 beauten-btn-primary"
                >
                  Reset filters
                </button>
              </div>
            ) : viewMode === 'grid' ? (
              <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
                {filteredProducts.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <div className="space-y-5">
                {filteredProducts.map((product) => {
                  const v = product.variants[0];
                  if (!v) return null;
                  return (
                    <div
                      key={product.id}
                      className="flex flex-col sm:flex-row gap-6 rounded-2xl bg-[#FFEFF2] p-5 transition-all duration-300 hover:shadow-[0_6px_18px_rgba(16,24,40,0.06)]"
                    >
                      <Link href={`/products/${product.slug}`} className="sm:w-48 shrink-0">
                        <img loading="lazy" decoding="async"
                          src={product.imageUrl}
                          alt={product.name}
                          className="aspect-square w-full rounded-[16px] object-cover bg-white"
                          referrerPolicy="no-referrer"
                        />
                      </Link>
                      <div className="flex flex-1 flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between text-xs text-[#5B5B5B]">
                            <span>
                              {product.brand} · {product.categoryName}
                            </span>
                            <span className="inline-flex items-center gap-1 tabular-nums text-[#0C0C0C]">
                              <Star className="h-3.5 w-3.5 fill-[#F2C94C] text-[#F2C94C]" />
                              {product.rating.toFixed(1)} ({product.reviewCount})
                            </span>
                          </div>
                          <h3 className="mt-1 font-display text-2xl font-medium text-[#0C0C0C]">
                            <Link
                              href={`/products/${product.slug}`}
                              className="hover:text-[#EE2D7A]"
                            >
                              {product.name}
                            </Link>
                          </h3>
                          <p className="mt-2 text-sm text-[#5B5B5B] line-clamp-2">
                            {product.description}
                          </p>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                          <div className="flex items-baseline gap-2">
                            <span className="text-xl font-bold text-[#0C0C0C] tabular-nums">
                              {formatCurrency(v.priceCents)}
                            </span>
                            <span className="text-xs text-[#5B5B5B]">
                              {v.stock > 0 ? `${v.stock} in stock` : 'Out of stock'}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <Link
                              href={`/products/${product.slug}`}
                              className="rounded-full border border-[#DADADA] bg-white px-5 py-2 font-display text-sm font-medium text-[#0C0C0C] transition-colors hover:border-[#EE2D7A] hover:text-[#EE2D7A]"
                            >
                              Choose shade
                            </Link>
                            <button
                              type="button"
                              disabled={v.stock <= 0}
                              onClick={() =>
                                addItem({
                                  variantId: v.id,
                                  productId: product.id,
                                  productSlug: product.slug,
                                  productName: product.name,
                                  shadeName: v.shadeName,
                                  shadeHex: v.shadeHex,
                                  sizeLabel: v.sizeLabel,
                                  sku: v.sku,
                                  priceCents: v.priceCents,
                                  imageUrl: product.imageUrl,
                                  maxStock: v.stock,
                                })
                              }
                              className="rr-btn-button4 !py-2 !pl-5 !pr-5 !text-sm disabled:opacity-50"
                            >
                              {v.stock > 0 ? 'Add to cart' : 'Sold out'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[200] flex justify-start bg-black/50 lg:hidden" onClick={(e) => e.target === e.currentTarget && setMobileFiltersOpen(false)}>
          <div className="h-full w-80 max-w-full overflow-y-auto bg-white p-6">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4 mb-6">
              <span className="font-display text-xl font-bold">Filters</span>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Close filters"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-[#0C0C0C] text-white transition-all duration-300 hover:rotate-90 hover:bg-[#EE2D7A]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {sidebarContent}
          </div>
        </div>
      )}
    </section>
  );
}
