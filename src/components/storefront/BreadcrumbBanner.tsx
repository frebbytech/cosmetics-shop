import Link from 'next/link';
import { Reveal } from '@/components/ui/Reveal';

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
    <section className="breadcumb2">
      <Reveal className="rr-container text-center">
        <h1 className="breadcumb2__title">{title}</h1>
        <nav aria-label="Breadcrumb" className="breadcumb2__items">
          <Link href="/">Home</Link>
          <span aria-hidden="true">/</span>
          <Link href={parentHref}>{parentLabel}</Link>
          <span aria-hidden="true">/</span>
          <span className="current" aria-current="page">
            {current}
          </span>
        </nav>
      </Reveal>
    </section>
  );
}
