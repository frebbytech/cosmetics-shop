'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { SEED_BLOG_POSTS } from '@/data/catalog';

export default function BlogPage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [activeSlug, setActiveSlug] = useState<string>(SEED_BLOG_POSTS[0].slug);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(SEED_BLOG_POSTS.map((p) => p.category)))],
    []
  );

  const filteredPosts = useMemo(
    () =>
      selectedCategory === 'All'
        ? SEED_BLOG_POSTS
        : SEED_BLOG_POSTS.filter((p) => p.category === selectedCategory),
    [selectedCategory]
  );

  const featuredPost =
    SEED_BLOG_POSTS.find((p) => p.slug === activeSlug) ?? filteredPosts[0] ?? SEED_BLOG_POSTS[0];

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="Beauty Journal" current="Blog" />

      <section className="mx-auto max-w-[1350px] px-4 py-14 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E2DC] pb-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#EE2D7A]">
              Editorial Notes
            </span>
            <h2 className="mt-1 font-display text-3xl font-bold text-[#0C0C0C]">
              Rituals, Artistry & Ingredient Guides
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#EE2D7A] text-white'
                    : 'bg-[#FAF9F6] text-[#0C0C0C] border border-[#E5E2DC] hover:border-[#EE2D7A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Active Story Reader */}
        <article className="mt-10 grid items-center gap-10 rounded-3xl border border-[#E5E2DC] bg-[#FAF9F6] p-6 sm:p-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <img
              src={featuredPost.imageUrl}
              alt={featuredPost.title}
              className="h-80 w-full rounded-2xl object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-wider text-[#EE2D7A]">
              {featuredPost.category} · {featuredPost.publishedAt} · {featuredPost.readTime}
            </p>
            <h3 className="mt-3 font-display text-3xl font-bold text-[#0C0C0C]">
              {featuredPost.title}
            </h3>
            <p className="mt-3 text-sm font-semibold text-[#5B5B5B]">By {featuredPost.author}</p>
            <div className="mt-5 space-y-4 text-base leading-relaxed text-[#5B5B5B]">
              <p>{featuredPost.excerpt}</p>
              {featuredPost.content.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>
            <Link href="/shop" className="beauten-btn-primary mt-6">
              <span>Shop Featured Rituals</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </article>

        {/* Article Grid */}
        <div className="mt-12 grid gap-8 md:grid-cols-3">
          {filteredPosts.map((post) => (
            <div
              key={post.slug}
              className={`flex flex-col overflow-hidden rounded-2xl border transition-colors ${
                featuredPost.slug === post.slug
                  ? 'border-[#EE2D7A] bg-[#FFEFF2]/30'
                  : 'border-[#E5E2DC] bg-white'
              }`}
            >
              <img
                src={post.imageUrl}
                alt={post.title}
                className="h-56 w-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="flex flex-1 flex-col justify-between p-6">
                <div>
                  <p className="text-xs font-semibold text-[#5B5B5B]">
                    {post.category} · {post.publishedAt} · {post.readTime}
                  </p>
                  <h4 className="mt-2 font-display text-xl font-bold text-[#0C0C0C]">
                    {post.title}
                  </h4>
                  <p className="mt-2 text-sm text-[#5B5B5B]">{post.excerpt}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSlug(post.slug)}
                  className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-[#EE2D7A] hover:text-[#0C0C0C]"
                >
                  <span>Read Full Guide</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
