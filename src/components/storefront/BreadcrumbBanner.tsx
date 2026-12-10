import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

interface BreadcrumbBannerProps {
  title: string;
  current: string;
  parentLabel?: string;
  parentHref?: string;
}

export function BreadcrumbBanner({
  title,
  current,
  parentLabel = 'Shop',
  parentHref = '/shop',
}: BreadcrumbBannerProps) {
  return (
    <section
      className="relative bg-cover bg-center py-14 sm:py-20 bg-[#FAF9F6]"
      style={{ backgroundImage: 'url(/assets/imgs/breadcumbBg.jpg)' }}
    >
      <div className="absolute inset-0 bg-white/60 backdrop-blur-[1px]" />
      <div className="relative mx-auto max-w-[1350px] px-4 sm:px-6 text-center">
        <h1 className="font-display text-3xl font-bold text-[#0C0C0C] sm:text-5xl">{title}</h1>
        <nav
          aria-label="Breadcrumb"
          className="mt-4 flex items-center justify-center gap-2 text-sm text-[#5B5B5B]"
        >
          <Link href="/" className="inline-flex items-center gap-1 hover:text-[#EE2D7A]">
            <Home className="h-3.5 w-3.5" />
            <span>Home</span>
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <Link href={parentHref} className="hover:text-[#EE2D7A]">
            {parentLabel}
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-[#EE2D7A]">{current}</span>
        </nav>
      </div>
    </section>
  );
}
