'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Heart, Star } from 'lucide-react';
import type { CatalogProduct } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';

interface ProductCardProps {
  product: CatalogProduct;
}

export function ProductCard({ product }: ProductCardProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const addItem = useCartStore((s) => s.addItem);
  const wishlistSlugs = useCartStore((s) => s.wishlistSlugs);
  const toggleWishlist = useCartStore((s) => s.toggleWishlist);

  const variant = product.variants[selectedIdx] ?? product.variants[0];
  if (!variant) return null;

  const isWishlisted = wishlistSlugs.includes(product.slug);
  const outOfStock = variant.stock <= 0;

  const handleAdd = () => {
    if (outOfStock) return;
    addItem({
      variantId: variant.id,
      productId: product.id,
      productSlug: product.slug,
      productName: product.name,
      shadeName: variant.shadeName,
      shadeHex: variant.shadeHex,
      sizeLabel: variant.sizeLabel,
      sku: variant.sku,
      priceCents: variant.priceCents,
      imageUrl: product.imageUrl,
      maxStock: variant.stock,
    });
  };

  return (
    <article className="group flex flex-col">
      <div className="relative aspect-[4/4.5] overflow-hidden rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] transition-transform duration-200 group-hover:-translate-y-0.5">
        <Link href={`/products/${product.slug}`} className="block h-full w-full">
          <img
            src={product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
        </Link>

        {/* Wishlist button */}
        <button
          type="button"
          onClick={() => toggleWishlist(product.slug)}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full border transition-colors ${
            isWishlisted
              ? 'border-[#EE2D7A] bg-[#EE2D7A] text-white'
              : 'border-black/10 bg-white/90 text-[#0C0C0C] hover:text-[#EE2D7A]'
          }`}
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        {/* Single clean overlay status tag */}
        {(outOfStock || product.badgeText) && (
          <span
            className={`absolute left-3 top-3 rounded-md px-2.5 py-1 text-[11px] font-bold tracking-wide uppercase ${
              outOfStock
                ? 'bg-[#0C0C0C] text-white'
                : 'bg-white/95 text-[#EE2D7A] border border-[#EE2D7A]/20'
            }`}
          >
            {outOfStock ? 'Out of Stock' : product.badgeText}
          </span>
        )}

        {/* Quick Add Button */}
        <div className="absolute inset-x-3 bottom-3 translate-y-2 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAdd}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white/95 py-2.5 text-xs font-bold text-[#0C0C0C] shadow-md transition-colors hover:bg-[#EE2D7A] hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span>{outOfStock ? 'Sold Out' : 'Add to Cart'}</span>
            {!outOfStock && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <div className="mt-4 flex flex-1 flex-col justify-between">
        <div>
          <div className="flex items-center justify-between text-xs text-[#5B5B5B]">
            <span>
              {product.brand} · {product.tag}
            </span>
            <span className="inline-flex items-center gap-1 tabular-nums text-[#0C0C0C]">
              <Star className="h-3.5 w-3.5 fill-[#F2C94C] text-[#F2C94C]" />
              {product.rating.toFixed(1)}
              <span className="text-[#5B5B5B]">({product.reviewCount})</span>
            </span>
          </div>

          <h3 className="mt-1.5 font-display text-lg font-bold text-[#0C0C0C] leading-snug">
            <Link href={`/products/${product.slug}`} className="hover:text-[#EE2D7A] transition-colors">
              {product.name}
            </Link>
          </h3>

          {product.variants.length > 1 && (
            <div className="mt-2.5 flex items-center gap-1.5">
              {product.variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-label={`Select shade ${v.shadeName}`}
                  title={v.shadeName}
                  className={`h-4 w-4 rounded-full border transition-transform ${
                    idx === selectedIdx
                      ? 'scale-110 ring-2 ring-[#EE2D7A] ring-offset-1 border-white'
                      : 'border-black/15 hover:scale-105'
                  }`}
                  style={{ backgroundColor: v.shadeHex }}
                />
              ))}
              <span className="ml-1 text-xs text-[#5B5B5B] truncate">{variant.shadeName}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-baseline gap-2">
          <span className="text-base font-bold text-[#0C0C0C] tabular-nums">
            {formatCurrency(variant.priceCents)}
          </span>
          {variant.compareAtPriceCents && (
            <span className="text-xs text-[#5B5B5B] line-through tabular-nums">
              {formatCurrency(variant.compareAtPriceCents)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
