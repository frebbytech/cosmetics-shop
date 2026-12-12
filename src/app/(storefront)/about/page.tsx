import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Check, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { Reveal } from '@/components/ui/Reveal';

export const metadata: Metadata = {
  title: 'About us',
  description: 'Meet BeauTen: clean, cruelty-free beauty and skincare made for every shade.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <div className="bg-white">
      <BreadcrumbBanner title="About BeauTen" current="About Us" />

      {/* Editorial Story Grid */}
      <section className="rr-container section-spacing">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <Reveal animation="fadeInLeft" delay={0.3} className="grid grid-cols-2 gap-4 lg:col-span-6">
            <img
              src="/assets/imgs/inner/about/about-thumb1_1.jpg"
              alt="BeauTen botanical cosmetics studio"
              className="col-span-2 h-72 w-full rounded-[20px] object-cover"
              referrerPolicy="no-referrer"
            />
            <img loading="lazy" decoding="async"
              src="/assets/imgs/inner/about/about-thumb1_2.jpg"
              alt="Clean cruelty-free formulations"
              className="h-56 w-full rounded-[20px] object-cover"
              referrerPolicy="no-referrer"
            />
            <img loading="lazy" decoding="async"
              src="/assets/imgs/inner/about/about-thumb1_3.jpg"
              alt="BeauTen lipstick artistry"
              className="h-56 w-full rounded-[20px] object-cover"
              referrerPolicy="no-referrer"
            />
          </Reveal>

          <Reveal animation="fadeInRight" delay={0.3} className="lg:col-span-6">
            <span className="section-heading__subtitle">
              Our philosophy
            </span>
            <h2 className="mt-3 text-4xl leading-[1.15] tracking-[-0.5px] sm:text-5xl">
              Glow beyond beauty with skin-first artistry
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#5B5B5B]">
              Born from the belief that high-impact color and barrier-nurturing skincare belong
              together, BeauTen crafts cruelty-free lipsticks, breathable mineral cushions, and
              botanical elixirs designed for real life.
            </p>
            <p className="mt-4 text-base leading-relaxed text-[#5B5B5B]">
              Every formula is 100% paraben-free, tested with dermatologists, and balanced with
              cold-pressed rosehip, squalane, and vitamin-rich plant extracts so your skin feels
              better when the makeup comes off.
            </p>

            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {[
                '100% cruelty-free and vegan',
                'Dermatologist-tested shades',
                'Botanical active ingredients',
                'Recyclable glass and aluminum',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-base text-[#0C0C0C]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/shop" className="beauten-btn-primary">
                <span>Shop the collection</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/contact" className="beauten-btn-light">
                <span>Visit our boutique</span>
              </Link>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="bg-[#FFEFF2] section-spacing">
        <div className="rr-container">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Leaf,
                title: 'Clean botanical purity',
                copy: 'Cold-pressed rosehip, jojoba, and fermented hibiscus replace harsh silicones and synthetic drying alcohols.',
              },
              {
                icon: Sparkles,
                title: 'True-tone shade craft',
                copy: 'Balanced mineral pigments calibrated across cool, neutral, and warm golden undertones without oxidation.',
              },
              {
                icon: ShieldCheck,
                title: 'One stock, two ways to shop',
                copy: 'Every shade you see online is in stock at our boutique, and the other way round.',
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <Reveal key={pillar.title} delay={0.3}>
                <div className="cta1-card group h-full !text-left">
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0C0C0C] text-white transition-colors group-hover:bg-[#EE2D7A]">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 text-2xl">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-base leading-relaxed text-[#5B5B5B]">{pillar.copy}</p>
                </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
