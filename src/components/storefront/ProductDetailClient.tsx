'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check, Heart, Minus, Plus, ShieldCheck, Star } from 'lucide-react';
import type { CatalogProduct, ReviewDTO } from '@/lib/types';
import { formatCurrency } from '@/lib/utils';
import { useCartStore } from '@/store/cart-store';
import { ProductCard } from './ProductCard';

interface ProductDetailClientProps {
  product: CatalogProduct;
  initialReviews: ReviewDTO[];
  relatedProducts: CatalogProduct[];
}

export function ProductDetailClient({
  product,
  initialReviews,
  relatedProducts,
}: ProductDetailClientProps) {
  const router = useRouter();
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'description' | 'ingredients' | 'reviews'>('description');
  const [reviewsList, setReviewsList] = useState<ReviewDTO[]>(initialReviews);

  // Review form state
  const [revName, setRevName] = useState('');
  const [revEmail, setRevEmail] = useState('');
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revSubmitting, setRevSubmitting] = useState(false);
  const [revFeedback, setRevFeedback] = useState<string | null>(null);

  const addItem = useCartStore((s) => s.addItem);
  const wishlistSlugs = useCartStore((s) => s.wishlistSlugs);
  const toggleWishlist = useCartStore((s) => s.toggleWishlist);

  const variant = product.variants[selectedVariantIdx] ?? product.variants[0];
  const baseGallery = product.galleryUrls.length > 0 ? product.galleryUrls : [product.imageUrl];
  // A shade photo, when one exists, leads the gallery; otherwise the product photos are used.
  const gallery = variant?.imageUrl
    ? [variant.imageUrl, ...baseGallery.filter((u) => u !== variant.imageUrl)]
    : baseGallery;
  const isWishlisted = wishlistSlugs.includes(product.slug);

  if (!variant) return null;

  const discountPct =
    variant.compareAtPriceCents && variant.compareAtPriceCents > variant.priceCents
      ? Math.round(
          ((variant.compareAtPriceCents - variant.priceCents) / variant.compareAtPriceCents) * 100
        )
      : null;

  const outOfStock = variant.stock <= 0;

  const handleAddToCart = (redirectCheckout = false) => {
    if (outOfStock) return;
    addItem(
      {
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
      },
      qty,
      !redirectCheckout
    );
    if (redirectCheckout) {
      router.push('/checkout');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRevSubmitting(true);
    setRevFeedback(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          authorName: revName,
          authorEmail: revEmail,
          rating: revRating,
          title: revTitle || 'Verified Beauty Review',
          comment: revComment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRevFeedback(data.error || 'Could not submit review.');
      } else {
        setReviewsList((prev) => [data.review, ...prev]);
        setRevName('');
        setRevEmail('');
        setRevTitle('');
        setRevComment('');
        setRevFeedback('Thank you! Your review has been published.');
      }
    } catch {
      setRevFeedback('Network error submitting review.');
    } finally {
      setRevSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="py-12 lg:py-16">
        <div className="rr-container">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
            {/* Sticky Gallery Left */}
            <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
              <div className="relative aspect-[4/4.2] overflow-hidden rounded-[20px] bg-[#FFEFF2]">
                <img
                  src={gallery[selectedImageIdx] ?? product.imageUrl}
                  alt={product.name}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span
                  className={`absolute left-5 top-5 rounded-full px-4 py-1 text-sm ${
                    outOfStock
                      ? 'bg-[#0C0C0C] text-white'
                      : 'bg-[#F2C94C] text-[#0C0C0C]'
                  }`}
                >
                  {outOfStock ? 'Out of stock' : `${variant.stock} in stock`}
                </span>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-5 gap-3">
                  {gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`overflow-hidden rounded-lg border-2 transition-all ${
                        idx === selectedImageIdx
                          ? 'border-[#EE2D7A]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img loading="lazy" decoding="async"
                        src={src}
                        alt={`${product.name} view ${idx + 1}`}
                        className="aspect-square w-full object-cover bg-[#FFEFF2]"
                        referrerPolicy="no-referrer"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Contiguous Purchase Module Right */}
            <div className="lg:col-span-6 space-y-6">
              <div>
                <p className="font-display text-lg font-medium text-[#EE2D7A]">
                  {product.brand} · {product.categoryName}
                </p>
                <h2 className="mt-2 font-display text-4xl font-bold leading-[1.1] tracking-[-0.5px] text-[#0C0C0C] sm:text-5xl">
                  {product.name}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-display text-3xl font-bold text-[#0C0C0C] tabular-nums">
                    {formatCurrency(variant.priceCents)}
                  </span>
                  {variant.compareAtPriceCents && (
                    <span className="text-lg text-[#5B5B5B] line-through tabular-nums">
                      {formatCurrency(variant.compareAtPriceCents)}
                    </span>
                  )}
                </div>

                {discountPct && (
                  <span className="rounded-full bg-[#EE2D7A] px-3 py-1 text-sm text-white">
                    {discountPct}% off
                  </span>
                )}

                <div className="flex items-center gap-1 text-sm text-[#0C0C0C] tabular-nums">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-[#F2C94C] text-[#F2C94C]" />
                  ))}
                  <span className="ml-1 font-semibold">{product.rating.toFixed(1)}</span>
                  <span className="text-[#5B5B5B]">({reviewsList.length || product.reviewCount} reviews)</span>
                </div>
              </div>

              <p className="text-base leading-relaxed text-[#5B5B5B]">{product.description}</p>

              {/* Shade Swatch Selector */}
              <div className="border-y border-[#E6E6E6] py-5 space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-[#5B5B5B]">Shade:</span>
                  <span
                    className="inline-block h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ backgroundColor: variant.shadeHex }}
                  />
                  <span className="font-bold text-[#0C0C0C]">{variant.shadeName}</span>
                  <span className="text-[#5B5B5B]">· {variant.sizeLabel}</span>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {product.variants.map((v, idx) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantIdx(idx);
                        setSelectedImageIdx(0);
                        setQty(1);
                      }}
                      title={`${v.shadeName} (${v.stock} in stock)`}
                      aria-label={`Select shade ${v.shadeName}`}
                      className={`h-8 w-8 rounded-full border-2 transition-transform ${
                        idx === selectedVariantIdx
                          ? 'scale-110 ring-2 ring-[#EE2D7A] ring-offset-2 border-white'
                          : 'border-black/15 hover:scale-105'
                      }`}
                      style={{ backgroundColor: v.shadeHex }}
                    />
                  ))}
                </div>
              </div>

              {/* Quantity & Purchase Controls */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="qty-pill !bg-[#FFEFF2] !gap-2 !py-2.5">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="qty-btn !h-8 !w-8"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center font-medium tabular-nums" aria-live="polite">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(Math.max(1, variant.stock), q + 1))}
                      disabled={outOfStock || qty >= variant.stock}
                      aria-label="Increase quantity"
                      className="qty-btn !h-8 !w-8"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAddToCart(false)}
                    className="rr-btn-button min-w-[200px] flex-1 disabled:opacity-50"
                  >
                    <span>{outOfStock ? 'Out of stock' : 'Add to cart'}</span>
                    <ArrowRight aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.slug)}
                    aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    aria-pressed={isWishlisted}
                    className={`flex h-12 w-12 items-center justify-center rounded-full border transition-colors ${
                      isWishlisted
                        ? 'border-[#EE2D7A] bg-[#FFEFF2] text-[#EE2D7A]'
                        : 'border-[#DADADA] text-[#0C0C0C] hover:border-[#EE2D7A]'
                    }`}
                  >
                    <Heart className={`h-5 w-5 ${isWishlisted ? 'fill-current' : ''}`} />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={() => handleAddToCart(true)}
                  className="rr-btn-button btn-block disabled:opacity-50"
                >
                  <span>Buy now</span>
                  <ArrowRight aria-hidden="true" />
                </button>
              </div>

              {/* Metadata */}
              <div className="panel text-base space-y-2">
                <div className="flex justify-between">
                  <span className="text-[#5B5B5B]">SKU</span>
                  <span className="font-mono-tabular font-semibold text-[#0C0C0C]">
                    {variant.sku}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5B5B5B]">Barcode (EAN-13)</span>
                  <span className="font-mono-tabular text-[#0C0C0C]">{variant.barcode}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#5B5B5B]">Category</span>
                  <span className="font-semibold text-[#0C0C0C]">{product.categoryName}</span>
                </div>
                <div className="flex items-center gap-2 pt-2 border-t border-[#E6E6E6] text-sm text-[#5B5B5B]">
                  <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                  <span>Cruelty-free certified · Synchronized online &amp; in-store stock</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Tabs: Description / Ingredients / Reviews */}
      <section className="bg-[#FFEFF2] section-spacing">
        <div className="rr-container">
          <div className="flex flex-wrap gap-2.5 mb-8">
            {([
              { id: 'description', label: 'Description' },
              { id: 'ingredients', label: 'Ingredients and care' },
              { id: 'reviews', label: `Reviews (${reviewsList.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`pill-tab !text-lg ${
                  activeTab === tab.id
                    ? 'is-active'
                    : ''
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'description' && (
            <div className="max-w-3xl space-y-4 text-base leading-relaxed text-[#464646]">
              <h2 className="page-title-sm">
                Formulated for Luminous, Breathable Wear
              </h2>
              <p>{product.description}</p>
              <p>
                Designed for all-day comfort without flaking or heaviness, every shade in the{' '}
                {product.name} range adapts seamlessly across skin undertones.
              </p>
            </div>
          )}

          {activeTab === 'ingredients' && (
            <div className="max-w-3xl space-y-4 text-base leading-relaxed text-[#464646]">
              <h2 className="page-title-sm">
                Key Botanicals &amp; Active Ingredients
              </h2>
              <p>{product.ingredients || 'Botanical oils, mineral pigments, and Vitamin E.'}</p>
              <ul className="space-y-2 text-sm">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#16A34A]" /> Dermatologist tested &amp; paraben-free
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 text-[#16A34A]" /> 100% cruelty-free &amp; vegan friendly
                </li>
              </ul>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7 space-y-4">
                {reviewsList.length === 0 ? (
                  <p className="panel-white !border-0 text-base text-[#5B5B5B]">
                    No reviews yet. Be the first to share your thoughts on {product.name}.
                  </p>
                ) : (
                  reviewsList.map((rev) => (
                    <div
                      key={rev.id}
                      className="panel-white !border-0 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img loading="lazy" decoding="async"
                            src={rev.avatarUrl}
                            alt={rev.authorName}
                            className="h-10 w-10 rounded-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                          <div>
                            <p className="text-sm font-bold text-[#0C0C0C]">{rev.authorName}</p>
                            <p className="text-xs text-[#5B5B5B]">{rev.createdAt}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: rev.rating }).map((_, idx) => (
                            <Star
                              key={idx}
                              className="h-3.5 w-3.5 fill-[#F2C94C] text-[#F2C94C]"
                            />
                          ))}
                        </div>
                      </div>
                      <h4 className="font-semibold text-[#0C0C0C] text-sm pt-1">{rev.title}</h4>
                      <p className="text-sm text-[#5B5B5B]">{rev.comment}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="lg:col-span-5">
                <form
                  onSubmit={handleReviewSubmit}
                  className="panel-white !border-0 space-y-4"
                >
                  <h3 className="page-title-sm">Write a review</h3>
                  <div>
                    <label className="field-label !text-sm !mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      placeholder="Enter your name"
                      className="field !py-2.5 !text-sm"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="field-label !text-sm !mb-1">
                        Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={revEmail}
                        onChange={(e) => setRevEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="field !py-2.5 !text-sm"
                      />
                    </div>
                    <div>
                      <label className="field-label !text-sm !mb-1">Rating</label>
                      <select
                        value={revRating}
                        onChange={(e) => setRevRating(Number(e.target.value))}
                        className="field !py-2.5 !text-sm"
                      >
                        <option value={5}>5 Stars</option>
                        <option value={4}>4 Stars</option>
                        <option value={3}>3 Stars</option>
                        <option value={2}>2 Stars</option>
                        <option value={1}>1 Star</option>
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="field-label !text-sm !mb-1">
                      Review Headline
                    </label>
                    <input
                      type="text"
                      value={revTitle}
                      onChange={(e) => setRevTitle(e.target.value)}
                      placeholder="Smooth velvet finish"
                      className="field !py-2.5 !text-sm"
                    />
                  </div>
                  <div>
                    <label className="field-label !text-sm !mb-1">
                      Your Review
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share how this formula wore for you..."
                      className="field !py-2.5 !text-sm"
                    />
                  </div>
                  {revFeedback && (
                    <p className="text-xs font-semibold text-[#EE2D7A]">{revFeedback}</p>
                  )}
                  <button
                    type="submit"
                    disabled={revSubmitting}
                    className="rr-btn-button btn-block disabled:opacity-50"
                  >
                    {revSubmitting ? 'Submitting…' : 'Submit review'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      <section className="section-spacing">
        <div className="rr-container">
          <h2 className="section-heading__title mb-8">
            You may also like
          </h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {relatedProducts.slice(0, 4).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
