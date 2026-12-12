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
      imageUrl: variant.imageUrl || product.imageUrl,
      maxStock: variant.stock,
    });
  };

  return (
    <article className="trending-product-card group flex flex-col">
      <div className="trending-product-card__thumb aspect-[4/4.2] bg-[#FAF9F6]">
        <Link href={`/products/${product.slug}`} className="block h-full w-full" aria-label={product.name}>
          <img loading="lazy" decoding="async"
            src={variant.imageUrl || product.imageUrl}
            alt={product.name}
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        </Link>

        {(outOfStock || product.badgeText) && (
          <span className={`trending-product-card__offer ${outOfStock ? '' : 'style'}`}>
            {outOfStock ? 'Out of stock' : product.badgeText}
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.slug)}
          aria-pressed={isWishlisted}
          aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          className={`absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full transition-all duration-300 hover:scale-110 ${
            isWishlisted
              ? 'bg-[#EE2D7A] text-white'
              : 'bg-white/90 text-[#0C0C0C] hover:bg-[#EE2D7A] hover:text-white'
          }`}
        >
          <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`} />
        </button>

        <div className="trending-product-card__btn-wrapper">
          <button
            type="button"
            disabled={outOfStock}
            onClick={handleAdd}
            className="rr-btn-button4 w-full !text-[16px]"
          >
            <span className="mx-auto">{outOfStock ? 'Sold out' : 'Add to cart'}</span>
            {!outOfStock && (
              <span className="icon">
                <ArrowRight className="h-4 w-4" />
              </span>
            )}
          </button>
        </div>
      </div>

      <div className="trending-product-card__content flex flex-1 flex-col justify-between">
        <div>
          <h3 className="trending-product-card__title">
            <Link href={`/products/${product.slug}`}>{product.name}</Link>
          </h3>

          <div className="mb-2 flex items-center gap-[7px] text-sm leading-[22px]">
            <Star className="h-3.5 w-3.5 fill-[#F2C94C] text-[#F2C94C]" aria-hidden="true" />
            <span className="tabular-nums text-[#0C0C0C]">{product.rating.toFixed(1)}</span>
            <span className="text-[#707070]">({product.reviewCount} reviews)</span>
          </div>

          {product.variants.length > 1 && (
            <div className="mb-2 flex items-center gap-1.5" role="group" aria-label="Shade">
              {product.variants.map((v, idx) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  aria-label={`Select shade ${v.shadeName}`}
                  aria-pressed={idx === selectedIdx}
                  title={v.shadeName}
                  className={`h-4 w-4 rounded-full border transition-transform duration-300 ${
                    idx === selectedIdx
                      ? 'scale-110 ring-2 ring-[#EE2D7A] ring-offset-1 border-white'
                      : 'border-black/15 hover:scale-110'
                  }`}
                  style={{ backgroundColor: v.shadeHex }}
                />
              ))}
              <span className="ml-1 truncate text-xs text-[#707070]">{variant.shadeName}</span>
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-2">
          <span className="trending-product-card__price tabular-nums">{formatCurrency(variant.priceCents)}</span>
          {variant.compareAtPriceCents && (
            <span className="text-sm text-[#707070] line-through tabular-nums">
              {formatCurrency(variant.compareAtPriceCents)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
