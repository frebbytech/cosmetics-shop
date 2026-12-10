'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { ArrowRight, Heart } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import type { CatalogProduct } from '@/lib/types';
import { useCartStore } from '@/store/cart-store';

export function WishlistClient({ products }: { products: CatalogProduct[] }) {
  const wishlistSlugs = useCartStore((s) => s.wishlistSlugs);

  const savedProducts = useMemo(
    () => products.filter((p) => wishlistSlugs.includes(p.slug)),
    [products, wishlistSlugs]
  );

  if (savedProducts.length === 0) {
    return (
      <div className="mx-auto max-w-lg rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-10 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]">
          <Heart className="h-7 w-7" />
        </div>
        <h2 className="mt-5 font-display text-2xl font-bold text-[#0C0C0C]">
          No saved favorites yet
        </h2>
        <p className="mt-2 text-sm text-[#5B5B5B]">
          Tap the heart icon on any lipstick, cushion, or serum to curate your personal edit.
        </p>
        <Link href="/shop" className="beauten-btn-primary mt-6">
          <span>Discover Products</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return (
    <div>
      <p className="mb-6 text-sm text-[#5B5B5B]">
        <strong className="text-[#0C0C0C] tabular-nums">{savedProducts.length}</strong> saved{' '}
        {savedProducts.length === 1 ? 'item' : 'items'} in your BeauTen edit.
      </p>
      <div className="grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {savedProducts.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </div>
  );
}
