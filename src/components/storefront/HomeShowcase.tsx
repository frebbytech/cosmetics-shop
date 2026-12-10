'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Play, Quote, User, X } from 'lucide-react';
import { SEED_BLOG_POSTS, SEED_TESTIMONIALS } from '@/data/catalog';
import type { CatalogCategory, CatalogProduct } from '@/lib/types';
import { ProductCard } from './ProductCard';

interface HomeShowcaseProps {
  categories: CatalogCategory[];
  products: CatalogProduct[];
}

export function HomeShowcase({ categories, products }: HomeShowcaseProps) {
  const [videoOpen, setVideoOpen] = useState(false);
  const [bestTab, setBestTab] = useState<'all' | 'women' | 'men'>('all');

  const trendingProducts = useMemo(() => {
    const flagged = products.filter((p) => p.trending);
    return (flagged.length >= 4 ? flagged : products).slice(0, 8);
  }, [products]);

  const bestSellingProducts = useMemo(() => {
    const base = products.filter((p) => p.bestSelling);
    const pool = base.length > 0 ? base : products;
    if (bestTab === 'all') return pool.slice(0, 5);
    const filtered = pool.filter((p) => p.genderTarget === bestTab || p.genderTarget === 'all');
    return filtered.slice(0, 5);
  }, [products, bestTab]);

  return (
    <div>
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-[#FAF9F6] pt-12 pb-16 lg:pt-20 lg:pb-24">
        <img
          src="/assets/imgs/hero/hero-shape1_1.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 left-0 w-48 opacity-80 hidden md:block"
        />
        <img
          src="/assets/imgs/hero/hero-shape1_2.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 left-0 w-36 opacity-80 hidden md:block"
        />
        <img
          src="/assets/imgs/hero/hero-shape1_3.png"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute bottom-12 right-0 w-40 opacity-80 hidden lg:block"
        />

        <div className="relative mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            {/* Left Copy */}
            <div className="lg:col-span-5 space-y-6">
              <p className="text-base font-semibold tracking-wide text-[#EE2D7A]">
                Glow Beyond Beauty
              </p>
              <h1 className="font-display text-4xl font-bold leading-[1.08] text-[#0C0C0C] sm:text-5xl lg:text-[62px]">
                Beauty That Shines Naturally
              </h1>
              <p className="max-w-md text-base leading-relaxed text-[#5B5B5B]">
                Clean, cruelty-free, and glow-boosting products formulated for every shade of beauty.
              </p>
              <div className="pt-2">
                <Link href="/shop" className="beauten-btn-primary">
                  <span>Explore Collection</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>

            {/* Center Portrait */}
            <div className="lg:col-span-4 flex justify-center">
              <div className="relative w-full max-w-sm">
                <img
                  src="/assets/imgs/hero/hero-thumb1_1.png"
                  alt="BeauTen radiant beauty model"
                  className="w-full h-auto object-contain drop-shadow-sm"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>

            {/* Right Story Video Card */}
            <div className="lg:col-span-3 flex justify-center lg:justify-end">
              <div className="w-full max-w-[330px] rounded-2xl bg-white p-4 shadow-[0_8px_24px_rgba(16,24,40,0.06)] border border-[#EFECE6]">
                <div className="relative overflow-hidden rounded-xl mb-4">
                  <img
                    src="/assets/imgs/hero/hero-thumb1_2.png"
                    alt="BeauTen artistry tutorial preview"
                    className="w-full aspect-[4/3] object-cover"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setVideoOpen(true)}
                    aria-label="Play brand film"
                    className="absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#EE2D7A] text-white shadow-lg transition-colors hover:bg-[#0C0C0C]"
                  >
                    <Play className="h-4 w-4 fill-current ml-0.5" />
                  </button>
                </div>
                <p className="text-center font-display italic text-base leading-relaxed text-[#5B5B5B]">
                  Clean, cruelty-free, and glow-boosting formulas crafted for everyday radiance.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Category */}
      <section className="py-16 lg:py-24 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="mb-10 flex items-end justify-between gap-4">
            <h2 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl">
              Our Category
            </h2>
            <Link
              href="/shop"
              className="text-sm font-bold text-[#EE2D7A] hover:text-[#0C0C0C] transition-colors whitespace-nowrap"
            >
              Browse All Categories
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            {/* Left category */}
            <Link
              href={`/shop/${categories[2]?.slug ?? 'eye-brow-essentials'}`}
              className="group relative overflow-hidden rounded-2xl md:col-span-3 min-h-[340px]"
            >
              <img
                src="/assets/imgs/category/category-thumb1_1.jpg"
                alt="Eye and brow essentials"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-6 bottom-6 text-white">
                <p className="text-xs uppercase tracking-wider text-white/80">Professional</p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  Eye &amp; Brow Lines
                </h3>
              </div>
            </Link>

            {/* Center spotlight category */}
            <div className="group relative overflow-hidden rounded-2xl md:col-span-6 min-h-[340px]">
              <img
                src="/assets/imgs/category/category-thumb1_2.jpg"
                alt="Foundation makeup collection"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
              <span className="absolute left-6 top-6 rounded-md bg-[#EE2D7A] px-3 py-1 text-xs font-bold text-white">
                Up to 20% Off
              </span>
              <div className="absolute inset-x-6 bottom-6 flex flex-col items-start gap-3 text-white">
                <p className="text-xs uppercase tracking-wider text-white/85">Makeup</p>
                <h3 className="font-display text-3xl font-bold text-white max-w-sm">
                  Foundation Makeup Collection
                </h3>
                <Link
                  href={`/shop/${categories[1]?.slug ?? 'foundations-primers'}`}
                  className="beauten-btn-light mt-1"
                >
                  <span>Shop Now</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            {/* Right category */}
            <Link
              href={`/shop/${categories[0]?.slug ?? 'lipsticks-balms'}`}
              className="group relative overflow-hidden rounded-2xl md:col-span-3 min-h-[340px]"
            >
              <img
                src="/assets/imgs/category/category-thumb1_3.jpg"
                alt="Lipsticks and blush"
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute inset-x-6 bottom-6 text-white">
                <p className="text-xs uppercase tracking-wider text-white/80">Velvet Finish</p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  Lipsticks &amp; Blush
                </h3>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* Trending Products */}
      <section className="pb-16 lg:pb-24 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl">
              Trending Products
            </h2>
            <Link href="/shop" className="beauten-btn-primary self-start sm:self-auto">
              <span>View All Featured</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {trendingProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        </div>
      </section>

      {/* Promotional Offer Banner */}
      <section className="bg-[#FFEFF2] pt-16 lg:pt-20">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div
            className="relative overflow-hidden rounded-3xl bg-cover bg-center p-8 sm:p-12 lg:p-16"
            style={{ backgroundImage: 'url(/assets/imgs/offer/offer-banner.jpg)' }}
          >
            <div className="absolute inset-0 bg-gradient-to-r from-black/15 via-white/70 to-white/95 md:via-white/50 md:to-white/95" />
            <div className="relative flex justify-end">
              <div className="max-w-lg space-y-4">
                <span className="text-sm font-bold uppercase tracking-wider text-[#EE2D7A]">
                  A Nature&apos;s Touch · Code: GLOW25
                </span>
                <h2 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl lg:text-5xl">
                  <span className="text-[#EE2D7A]">Get 25%</span> Off All Cosmetic Creams
                </h2>
                <p className="text-base leading-relaxed text-[#464646]">
                  Pamper your skin with our nourishing cosmetic creams — crafted for radiant,
                  silky-smooth results. Apply code <strong className="font-bold">GLOW25</strong> at checkout.
                </p>
                <div className="pt-2">
                  <Link href="/shop/organic-skincare" className="beauten-btn-light">
                    <span>Browse Skincare</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Best Selling Products */}
      <section className="bg-[#FFEFF2] py-16 lg:py-24">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl">
              Best Selling Products
            </h2>

            <div className="inline-flex items-center gap-1 rounded-full bg-white p-1 border border-[#EFE2E5] self-start">
              {(['all', 'women', 'men'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setBestTab(tab)}
                  className={`rounded-full px-5 py-2 text-xs font-bold capitalize transition-colors ${
                    bestTab === tab
                      ? 'bg-[#EE2D7A] text-white'
                      : 'text-[#5B5B5B] hover:text-[#0C0C0C]'
                  }`}
                >
                  {tab === 'all' ? 'All' : tab}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {bestSellingProducts.slice(0, 4).map((product) => (
              <div key={product.id} className="rounded-2xl bg-white p-4 border border-[#F2E2E6]">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3-Column Brand Pillars */}
      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {[
              {
                icon: '/assets/imgs/cta/cta-icon1_1.png',
                title: 'Beauty Cosmetic',
                desc: 'Enhance your natural beauty with our clean, skin-first cosmetic collection designed to nourish.',
              },
              {
                icon: '/assets/imgs/cta/cta-icon1_2.png',
                title: 'Cruelty-Free Craft',
                desc: 'We love what we do — creating ethical formulas that inspire confidence across every undertone.',
              },
              {
                icon: '/assets/imgs/cta/cta-icon1_3.png',
                title: 'Professional Results',
                desc: 'Experience salon-grade wear and breathable comfort, whether shopping online or in our boutique.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-[#EFECE6] bg-[#FAF9F6] p-8 text-center transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-xs">
                  <img
                    src={item.icon}
                    alt={item.title}
                    className="h-9 w-9 object-contain"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <h3 className="font-display text-2xl font-bold text-[#0C0C0C]">{item.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#5B5B5B]">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="pb-16 lg:pb-24 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <h2 className="mb-10 font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl">
            What Our Customers Say
          </h2>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {SEED_TESTIMONIALS.map((t) =>
              t.variant === 'dark' ? (
                <div
                  key={t.id}
                  className="relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-2xl bg-cover bg-center p-7 text-white"
                  style={{ backgroundImage: `url(${t.bgImage})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/20" />
                  <div className="relative space-y-4">
                    <Quote className="h-6 w-6 text-[#EE2D7A]" />
                    <p className="text-base leading-relaxed text-white/95">&ldquo;{t.quote}&rdquo;</p>
                    <div className="flex items-center gap-2 text-sm">
                      <span className="font-bold text-white">{t.name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-white/75">{t.role}</span>
                    </div>
                  </div>
                </div>
              ) : (
                <div
                  key={t.id}
                  className="flex min-h-[340px] flex-col justify-between rounded-2xl border border-[#EFECE6] bg-[#FAF9F6] p-7"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={t.productImage}
                      alt={t.name}
                      className="h-16 w-16 rounded-xl object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <Quote className="h-6 w-6 text-[#EE2D7A]" />
                  </div>
                  <p className="my-5 text-base leading-relaxed text-[#333333]">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="flex items-center gap-3">
                    <img
                      src={t.avatar}
                      alt={t.name}
                      className="h-10 w-10 rounded-full object-cover"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <p className="text-sm font-bold text-[#0C0C0C]">{t.name}</p>
                      <p className="text-xs text-[#5B5B5B]">{t.role}</p>
                    </div>
                  </div>
                </div>
              )
            )}
          </div>
        </div>
      </section>

      {/* Blog & Articles */}
      <section className="pb-20 bg-white">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-4xl">
              Recent Blog &amp; Articles
            </h2>
            <Link href="/blog" className="beauten-btn-primary self-start sm:self-auto">
              <span>View All Articles</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {SEED_BLOG_POSTS.map((post) => (
              <article
                key={post.slug}
                className="group overflow-hidden rounded-2xl border border-[#EFECE6] bg-white transition-transform duration-200 hover:-translate-y-0.5"
              >
                <Link href={`/blog#${post.slug}`} className="block overflow-hidden">
                  <img
                    src={post.imageUrl}
                    alt={post.title}
                    className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    referrerPolicy="no-referrer"
                  />
                </Link>
                <div className="p-6">
                  <p className="text-xs font-semibold text-[#EE2D7A]">
                    {post.category} · {post.readTime}
                  </p>
                  <h3 className="mt-2 font-display text-xl font-bold text-[#0C0C0C] leading-snug">
                    <Link href={`/blog#${post.slug}`} className="hover:text-[#EE2D7A] transition-colors">
                      {post.title}
                    </Link>
                  </h3>
                  <div className="mt-4 flex items-center gap-4 text-xs text-[#5B5B5B]">
                    <span className="inline-flex items-center gap-1.5">
                      <User className="h-3.5 w-3.5" />
                      {post.author}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {post.publishedAt}
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Video Lightbox Modal */}
      {videoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="BeauTen Beauty Story Film"
        >
          <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-black shadow-2xl">
            <button
              type="button"
              onClick={() => setVideoOpen(false)}
              aria-label="Close video modal"
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0C0C0C] hover:bg-[#EE2D7A] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="aspect-video w-full">
              <iframe
                className="h-full w-full"
                src="https://www.youtube.com/embed/kYI9F2XfLRE?autoplay=1"
                title="BeauTen Beauty Collection Film"
                allow="autoplay; encrypted-media"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
