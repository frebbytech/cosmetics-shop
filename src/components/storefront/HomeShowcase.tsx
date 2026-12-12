'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Calendar, Play, Quote, User, X } from 'lucide-react';
import { SEED_BLOG_POSTS, SEED_TESTIMONIALS } from '@/data/catalog';
import type { CatalogCategory, CatalogProduct } from '@/lib/types';
import { Reveal } from '@/components/ui/Reveal';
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
      {/* Hero */}
      <section className="intro1">
        <div className="intro1__bg-text" aria-hidden="true">BeauTen</div>
        <div className="rr-container">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
            <Reveal delay={0.3} className="lg:col-span-5">
              <span className="intro1__subtext">Glow Beyond Beauty</span>
              <h1 className="intro1__title">Beauty That Shines Naturally</h1>
              <p className="intro1__desc">
                Clean, cruelty-free, glow-boosting products for every shade of beauty.
              </p>
              <Link href="/shop" className="rr-btn-button">
                <span>Explore collection</span>
                <span className="icon" aria-hidden="true">
                  <ArrowRight className="h-4 w-4" />
                </span>
              </Link>
            </Reveal>

            <Reveal delay={0.5} className="lg:col-span-4">
              <div className="intro1__thumb relative text-center">
                <img
                  src="/assets/imgs/hero/hero-thumb1_1.png"
                  alt="BeauTen model with a radiant, natural finish"
                  className="mx-auto h-auto w-full max-w-md"
                  referrerPolicy="no-referrer"
                />
              </div>
            </Reveal>

            <Reveal delay={0.7} className="lg:col-span-3 pb-10 lg:pb-0">
              <div className="intro1__video-card">
                <div className="relative mb-5 overflow-hidden rounded-[15px]">
                  <img
                    src="/assets/imgs/hero/hero-thumb1_2.png"
                    alt=""
                    className="block w-full"
                    referrerPolicy="no-referrer"
                  />
                  <button
                    type="button"
                    onClick={() => setVideoOpen(true)}
                    aria-label="Watch the BeauTen film"
                    className="intro1__video-btn"
                  >
                    <Play className="ml-0.5 h-4 w-4 fill-current" />
                  </button>
                </div>
                <p className="intro1__video-text">
                  Clean, cruelty-free, and glow-boosting products for every shade of beauty.
                </p>
              </div>
            </Reveal>
          </div>
        </div>
        <img loading="lazy" decoding="async" src="/assets/imgs/hero/hero-shape1_1.png" alt="" aria-hidden="true" className="pointer-events-none absolute -top-[16%] left-0 -z-10 hidden md:block" />
        <img loading="lazy" decoding="async" src="/assets/imgs/hero/hero-shape1_2.png" alt="" aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 -z-10 hidden md:block" />
        <img loading="lazy" decoding="async" src="/assets/imgs/hero/hero-shape1_3.png" alt="" aria-hidden="true" className="pointer-events-none absolute bottom-[15%] right-0 -z-10 hidden lg:block" />
      </section>

      {/* Categories */}
      <section className="section-spacing overflow-hidden">
        <div className="rr-container">
          <Reveal animation="fadeInRight" delay={0.3} className="section-heading text-center">
            <span className="section-heading__subtitle">Shop by category</span>
            <h2 className="section-heading__title">Our categories</h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-12">
            <Reveal animation="fadeInRight" delay={0.2} className="md:col-span-3">
              <Link href={`/shop/${categories[2]?.slug ?? 'eye-brow-essentials'}`} className="category1-item block h-full min-h-[340px]">
                <img loading="lazy" decoding="async" src="/assets/imgs/category/category-thumb1_1.jpg" alt="" referrerPolicy="no-referrer" />
                <div className="absolute right-6 top-6 text-right max-md:right-4 max-md:top-4">
                  <p className="category1-item__desc">Professional</p>
                  <h3 className="category1-item__title">Eye &amp; brow</h3>
                </div>
              </Link>
            </Reveal>

            <Reveal animation="fadeInRight" delay={0.3} className="md:col-span-6">
              <div className="category1-item h-full min-h-[340px]">
                <img loading="lazy" decoding="async" src="/assets/imgs/category/category-thumb1_2.jpg" alt="" referrerPolicy="no-referrer" />
                <span className="category1-item__offer">20% off</span>
                <div className="absolute left-1/2 top-6 w-[280px] max-xl:w-[220px] max-sm:left-[25%] max-sm:w-[180px]">
                  <p className="category1-item__desc">Makeup</p>
                  <h3 className="category1-item__title mb-6 !text-[clamp(20px,2.2vw,32px)]">
                    Foundation makeup collection
                  </h3>
                  <Link href={`/shop/${categories[1]?.slug ?? 'foundations-primers'}`} className="rr-btn-button4">
                    <span>Shop now</span>
                    <span className="icon" aria-hidden="true"><ArrowRight className="h-4 w-4" /></span>
                  </Link>
                </div>
              </div>
            </Reveal>

            <Reveal animation="fadeInRight" delay={0.5} className="md:col-span-3">
              <Link href={`/shop/${categories[0]?.slug ?? 'lipsticks-balms'}`} className="category1-item block h-full min-h-[340px]">
                <img loading="lazy" decoding="async" src="/assets/imgs/category/category-thumb1_3.jpg" alt="" referrerPolicy="no-referrer" />
                <div className="absolute left-6 top-6 max-md:left-4 max-md:top-4">
                  <p className="category1-item__desc">Velvet finish</p>
                  <h3 className="category1-item__title">Lipsticks &amp; blush</h3>
                </div>
              </Link>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Trending */}
      <section className="section-spacing !pt-0 overflow-hidden">
        <div className="rr-container">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Reveal delay={0.5}>
              <h2 className="section-heading__title">Trending products</h2>
            </Reveal>
            <Reveal delay={0.5}>
              <Link href="/shop" className="rr-btn-button">
                <span>View all products</span>
                <span className="icon" aria-hidden="true"><ArrowRight className="h-4 w-4" /></span>
              </Link>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
            {trendingProducts.map((product, i) => (
              <Reveal key={product.id} delay={[0.3, 0.5, 0.7, 0.9][i % 4]}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Offer banner */}
      <section className="bg-light-pick section-spacing !pb-0 overflow-hidden">
        <div className="rr-container">
          <Reveal>
            <div
              className="relative overflow-hidden rounded-[20px] bg-cover bg-center py-14 max-md:rounded-[15px] max-md:px-5"
              style={{ backgroundImage: 'url(/assets/imgs/offer/offer-banner.jpg)' }}
            >
              <div className="px-6 lg:px-16">
                <div className="w-full max-w-[565px]">
                  <span className="mb-2.5 block font-display text-lg font-medium text-white">
                    A nature&apos;s touch · Code GLOW25
                  </span>
                  <h2 className="mb-4 text-[40px] leading-[48px] tracking-[-0.5px] text-white max-md:text-[28px] max-md:leading-9">
                    <span className="text-[#EE2D7A]">Get 25% off</span> all cosmetic creams
                  </h2>
                  <p className="mb-9 text-base leading-[26px] text-white">
                    Nourishing creams for radiant, silky-smooth skin. Apply code <strong className="font-bold">GLOW25</strong> at checkout.
                  </p>
                  <Link href="/shop/organic-skincare" className="rr-btn-button">
                    <span>Shop skincare</span>
                    <span className="icon" aria-hidden="true"><ArrowRight className="h-4 w-4" /></span>
                  </Link>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Best selling */}
      <section className="bg-light-pick section-spacing !pb-0 overflow-hidden">
        <div className="rr-container">
          <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Reveal delay={0.5}>
              <h2 className="section-heading__title">Best selling products</h2>
            </Reveal>
            <Reveal delay={0.5}>
              <div className="flex items-center gap-2.5" role="tablist" aria-label="Filter best sellers">
                {(['all', 'women', 'men'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={bestTab === tab}
                    onClick={() => setBestTab(tab)}
                    className={`pill-tab ${bestTab === tab ? 'is-active' : ''}`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 pb-[90px] sm:grid-cols-2 lg:grid-cols-4 max-md:pb-[50px]">
            {bestSellingProducts.slice(0, 4).map((product, i) => (
              <Reveal key={product.id} delay={[0.3, 0.5][i % 2]}>
                <ProductCard product={product} />
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="section-spacing overflow-hidden">
        <div className="rr-container">
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              { icon: '/assets/imgs/cta/cta-icon1_1.png', title: 'Beauty cosmetic', desc: 'Clean, skin-first cosmetics that enhance your natural beauty.' },
              { icon: '/assets/imgs/cta/cta-icon1_2.png', title: 'Cruelty-free craft', desc: 'Ethical formulas that look good across every undertone.' },
              { icon: '/assets/imgs/cta/cta-icon1_3.png', title: 'Professional results', desc: 'Salon-grade wear and comfort, online or in our boutique.' },
            ].map((item, i) => (
              <Reveal key={item.title} delay={[0.3, 0.5, 0.7][i]}>
                <div className="cta1-card h-full">
                  <div className="cta1-card__icon">
                    <img loading="lazy" decoding="async" src={item.icon} alt="" className="h-9 w-9 object-contain" referrerPolicy="no-referrer" />
                  </div>
                  <h3 className="cta1-card__title">{item.title}</h3>
                  <p className="cta1-card__subtitle">{item.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="section-spacing !pt-0 overflow-hidden">
        <div className="rr-container">
          <Reveal delay={0.3} className="section-heading text-center">
            <span className="section-heading__subtitle">Testimonials</span>
            <h2 className="section-heading__title">What our customers say</h2>
          </Reveal>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {SEED_TESTIMONIALS.map((t, i) => (
              <Reveal key={t.id} delay={[0.3, 0.5, 0.7][i % 3]}>
                {t.variant === 'dark' ? (
                  <div className="testimonial1-card dark-card" style={{ backgroundImage: `url(${t.bgImage})` }}>
                    <Quote className="mb-4 h-8 w-8 text-[#EE2D7A]" aria-hidden="true" />
                    <p className="mb-6 text-base leading-relaxed text-white">&ldquo;{t.quote}&rdquo;</p>
                    <p className="font-display text-lg font-bold text-white">{t.name}</p>
                    <p className="text-sm text-[#CDCDCD]">{t.role}</p>
                  </div>
                ) : (
                  <div className="testimonial1-card light-card">
                    <img loading="lazy" decoding="async" src={t.productImage} alt="" className="pointer-events-none absolute bottom-5 right-5 w-40 rotate-[15deg] opacity-10" referrerPolicy="no-referrer" />
                    <Quote className="mb-4 h-8 w-8 text-[#EE2D7A]" aria-hidden="true" />
                    <p className="mb-6 text-base leading-relaxed text-[#0C0C0C]">&ldquo;{t.quote}&rdquo;</p>
                    <div className="flex items-center gap-3">
                      <img loading="lazy" decoding="async" src={t.avatar} alt="" className="h-[50px] w-[50px] rounded-full object-cover" referrerPolicy="no-referrer" />
                      <div>
                        <p className="font-display text-lg font-bold">{t.name}</p>
                        <p className="text-sm text-[#5B5B5B]">{t.role}</p>
                      </div>
                    </div>
                  </div>
                )}
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Blog */}
      <section className="section-spacing !pt-0 overflow-hidden">
        <div className="rr-container">
          <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <Reveal delay={0.5}>
              <h2 className="section-heading__title">Recent blog &amp; articles</h2>
            </Reveal>
            <Reveal delay={0.5}>
              <Link href="/blog" className="rr-btn-button">
                <span>Read all articles</span>
                <span className="icon" aria-hidden="true"><ArrowRight className="h-4 w-4" /></span>
              </Link>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {SEED_BLOG_POSTS.map((post, i) => (
              <Reveal key={post.slug} delay={[0.3, 0.5, 0.7][i % 3]}>
                <article className="blog1-card h-full">
                  <Link href={`/blog#${post.slug}`} className="blog1-card__thumb block" tabIndex={-1} aria-hidden="true">
                    <img loading="lazy" decoding="async" src={post.imageUrl} alt="" className="aspect-[4/3] w-full object-cover" referrerPolicy="no-referrer" />
                  </Link>
                  <div className="blog1-card__content">
                    <span className="blog1-card__tag">{post.category}</span>
                    <h3 className="blog1-card__title mt-5">
                      <Link href={`/blog#${post.slug}`}>{post.title}</Link>
                    </h3>
                    <div className="mt-[18px] flex flex-wrap items-center gap-x-8 gap-y-2 text-base text-[#5B5B5B]">
                      <span className="inline-flex items-center gap-1.5"><User className="h-4 w-4 text-[#EE2D7A]" />{post.author}</span>
                      <span className="inline-flex items-center gap-1.5"><Calendar className="h-4 w-4 text-[#EE2D7A]" />{post.publishedAt}</span>
                    </div>
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Video Lightbox Modal */}
      {videoOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={(e) => e.target === e.currentTarget && setVideoOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label="BeauTen brand film"
        >
          <div className="relative w-full max-w-3xl overflow-hidden rounded-2xl bg-black shadow-2xl">
            <button
              type="button"
              onClick={() => setVideoOpen(false)}
              aria-label="Close video"
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#0C0C0C] hover:bg-[#EE2D7A] hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <div className="aspect-video w-full">
              <iframe
                className="h-full w-full"
                src="https://www.youtube.com/embed/kYI9F2XfLRE?autoplay=1"
                title="BeauTen brand film"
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
