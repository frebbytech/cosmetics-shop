import Link from 'next/link';
import { ArrowRight, Check, Leaf, ShieldCheck, Sparkles } from 'lucide-react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';

export default function AboutPage() {
  return (
    <div className="bg-white">
      <BreadcrumbBanner title="About BeauTen" current="About Us" />

      {/* Editorial Story Grid */}
      <section className="mx-auto max-w-[1350px] px-4 py-16 sm:px-6">
        <div className="grid items-center gap-12 lg:grid-cols-12">
          <div className="grid grid-cols-2 gap-4 lg:col-span-6">
            <img
              src="/assets/imgs/inner/about/about-thumb1_1.jpg"
              alt="BeauTen botanical cosmetics studio"
              className="col-span-2 h-72 w-full rounded-2xl object-cover"
              referrerPolicy="no-referrer"
            />
            <img
              src="/assets/imgs/inner/about/about-thumb1_2.jpg"
              alt="Clean cruelty-free formulations"
              className="h-56 w-full rounded-2xl object-cover"
              referrerPolicy="no-referrer"
            />
            <img
              src="/assets/imgs/inner/about/about-thumb1_3.jpg"
              alt="BeauTen lipstick artistry"
              className="h-56 w-full rounded-2xl object-cover"
              referrerPolicy="no-referrer"
            />
          </div>

          <div className="lg:col-span-6">
            <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#EE2D7A]">
              Our Philosophy
            </span>
            <h2 className="mt-3 font-display text-4xl font-bold leading-tight text-[#0C0C0C] sm:text-5xl">
              Glow Beyond Beauty With Skin-First Artistry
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
                '100% Cruelty-Free & Vegan',
                'Dermatologist Tested Shades',
                'Botanical Active Ingredients',
                'Recyclable Glass & Aluminum',
              ].map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-sm font-semibold text-[#0C0C0C]">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFEFF2] text-[#EE2D7A]">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-wrap gap-4">
              <Link href="/shop" className="beauten-btn-primary">
                <span>Shop the Collection</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/contact" className="beauten-btn-light">
                <span>Visit Our Boutiques</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Three Pillars */}
      <section className="bg-[#FAF9F6] py-16">
        <div className="mx-auto max-w-[1350px] px-4 sm:px-6">
          <div className="grid gap-6 md:grid-cols-3">
            {[
              {
                icon: Leaf,
                title: 'Clean Botanical Purity',
                copy: 'Cold-pressed rosehip, jojoba, and fermented hibiscus replace harsh silicones and synthetic drying alcohols.',
              },
              {
                icon: Sparkles,
                title: 'True-Tone Shade Craft',
                copy: 'Balanced mineral pigments calibrated across cool, neutral, and warm golden undertones without oxidation.',
              },
              {
                icon: ShieldCheck,
                title: 'Seamless Studio & Online',
                copy: 'Real-time shade availability synchronized across our digital flagship and in-store beauty bars.',
              },
            ].map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.title}
                  className="rounded-2xl border border-[#E5E2DC] bg-white p-7"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFEFF2] text-[#EE2D7A]">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h3 className="mt-5 font-display text-2xl font-bold text-[#0C0C0C]">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-[#5B5B5B]">{pillar.copy}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
