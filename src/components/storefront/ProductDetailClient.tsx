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
  const gallery = product.galleryUrls.length > 0 ? product.galleryUrls : [product.imageUrl];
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
        imageUrl: product.imageUrl,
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
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 items-start">
            {/* Sticky Gallery Left */}
            <div className="lg:col-span-6 lg:sticky lg:top-24 space-y-4">
              <div className="relative aspect-[4/4.2] overflow-hidden rounded-3xl bg-[#FAF9F6] border border-[#EFECE6]">
                <img
                  src={gallery[selectedImageIdx] ?? product.imageUrl}
                  alt={product.name}
                  className="h-full w-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span
                  className={`absolute left-5 top-5 rounded-md px-3 py-1 text-xs font-bold uppercase ${
                    outOfStock
                      ? 'bg-[#0C0C0C] text-white'
                      : 'bg-white/95 text-[#16A34A] border border-[#16A34A]/20'
                  }`}
                >
                  {outOfStock ? 'Out of Stock' : `In Stock · ${variant.stock} left`}
                </span>
              </div>

              {gallery.length > 1 && (
                <div className="grid grid-cols-5 gap-3">
                  {gallery.map((src, idx) => (
                    <button
                      key={`${src}-${idx}`}
                      type="button"
                      onClick={() => setSelectedImageIdx(idx)}
                      className={`overflow-hidden rounded-xl border-2 transition-all ${
                        idx === selectedImageIdx
                          ? 'border-[#EE2D7A]'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={src}
                        alt={`${product.name} view ${idx + 1}`}
                        className="aspect-square w-full object-cover bg-[#FAF9F6]"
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
                <p className="text-sm font-bold uppercase tracking-wider text-[#EE2D7A]">
                  {product.brand} · {product.categoryName}
                </p>
                <h1 className="mt-2 font-display text-3xl font-bold text-[#0C0C0C] sm:text-5xl">
                  {product.name}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-3xl font-bold text-[#0C0C0C] tabular-nums">
                    {formatCurrency(variant.priceCents)}
                  </span>
                  {variant.compareAtPriceCents && (
                    <span className="text-lg text-[#5B5B5B] line-through tabular-nums">
                      {formatCurrency(variant.compareAtPriceCents)}
                    </span>
                  )}
                </div>

                {discountPct && (
                  <span className="rounded-md bg-[#FFEFF2] px-2.5 py-1 text-xs font-bold text-[#EE2D7A]">
                    {discountPct}% OFF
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
              <div className="border-y border-[#EFECE6] py-5 space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-semibold text-[#5B5B5B]">Selected Shade:</span>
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
                  <div className="inline-flex items-center rounded-full border border-[#DADADA] bg-[#FAF9F6] px-2">
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease quantity"
                      className="flex h-11 w-9 items-center justify-center text-[#0C0C0C]"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-10 text-center text-sm font-bold tabular-nums">{qty}</span>
                    <button
                      type="button"
                      onClick={() => setQty((q) => Math.min(Math.max(1, variant.stock), q + 1))}
                      disabled={outOfStock || qty >= variant.stock}
                      aria-label="Increase quantity"
                      className="flex h-11 w-9 items-center justify-center text-[#0C0C0C] disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAddToCart(false)}
                    className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 rounded-full bg-[#0C0C0C] px-8 py-3.5 text-sm font-bold text-white transition-colors hover:bg-[#EE2D7A] disabled:opacity-50"
                  >
                    <span>{outOfStock ? 'Out of Stock' : 'Add to Cart'}</span>
                    {!outOfStock && <ArrowRight className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => toggleWishlist(product.slug)}
                    aria-label="Toggle wishlist"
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
                  className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#EE2D7A] px-8 py-4 text-sm font-bold text-white transition-colors hover:bg-[#0C0C0C] disabled:opacity-50"
                >
                  <span>Buy Now</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              {/* Metadata */}
              <div className="rounded-2xl bg-[#FAF9F6] border border-[#EFECE6] p-5 text-sm space-y-2">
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
                <div className="flex items-center gap-2 pt-2 border-t border-[#E5E2DC] text-xs text-[#5B5B5B]">
                  <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
                  <span>Cruelty-free certified · Synchronized online &amp; in-store stock</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Product Tabs: Description / Ingredients / Reviews */}
      <section className="border-t border-[#EFECE6] bg-[#FAF9F6] py-14">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="flex flex-wrap gap-2 border-b border-[#E5E2DC] pb-4 mb-8">
            {([
              { id: 'description', label: 'Description' },
              { id: 'ingredients', label: 'Ingredients & Care' },
              { id: 'reviews', label: `Reviews (${reviewsList.length})` },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-full px-5 py-2.5 text-sm font-bold transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#0C0C0C] text-white'
                    : 'bg-white text-[#5B5B5B] border border-[#E5E2DC] hover:text-[#0C0C0C]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {activeTab === 'description' && (
            <div className="max-w-3xl space-y-4 text-base leading-relaxed text-[#464646]">
              <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">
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
              <h2 className="font-display text-2xl font-bold text-[#0C0C0C]">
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
                  <p className="rounded-2xl bg-white p-6 text-sm text-[#5B5B5B] border border-[#EFECE6]">
                    No reviews yet. Be the first to share your thoughts on {product.name}.
                  </p>
                ) : (
                  reviewsList.map((rev) => (
                    <div
                      key={rev.id}
                      className="rounded-2xl border border-[#EFECE6] bg-white p-6 space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <img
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
                  className="rounded-2xl border border-[#EFECE6] bg-white p-6 space-y-4"
                >
                  <h3 className="font-display text-xl font-bold text-[#0C0C0C]">Add a Review</h3>
                  <div>
                    <label className="block text-xs font-bold text-[#0C0C0C] mb-1">
                      Your Name
                    </label>
                    <input
                      type="text"
                      required
                      value={revName}
                      onChange={(e) => setRevName(e.target.value)}
                      placeholder="Enter your name"
                      className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#0C0C0C] mb-1">
                        Email (Optional)
                      </label>
                      <input
                        type="email"
                        value={revEmail}
                        onChange={(e) => setRevEmail(e.target.value)}
                        placeholder="you@example.com"
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#0C0C0C] mb-1">Rating</label>
                      <select
                        value={revRating}
                        onChange={(e) => setRevRating(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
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
                    <label className="block text-xs font-bold text-[#0C0C0C] mb-1">
                      Review Headline
                    </label>
                    <input
                      type="text"
                      value={revTitle}
                      onChange={(e) => setRevTitle(e.target.value)}
                      placeholder="Smooth velvet finish"
                      className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0C0C0C] mb-1">
                      Your Review
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={revComment}
                      onChange={(e) => setRevComment(e.target.value)}
                      placeholder="Share how this formula wore for you..."
                      className="w-full rounded-xl border border-[#DADADA] px-3.5 py-2.5 text-sm focus:border-[#EE2D7A] focus:outline-none"
                    />
                  </div>
                  {revFeedback && (
                    <p className="text-xs font-semibold text-[#EE2D7A]">{revFeedback}</p>
                  )}
                  <button
                    type="submit"
                    disabled={revSubmitting}
                    className="w-full rounded-full bg-[#EE2D7A] py-3 text-sm font-bold text-white hover:bg-[#0C0C0C] disabled:opacity-50"
                  >
                    {revSubmitting ? 'Submitting...' : 'Submit Review'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Related Products */}
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <h2 className="mb-8 font-display text-3xl font-bold text-[#0C0C0C]">
            Featured Products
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
