import type { Metadata } from 'next';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { WishlistClient } from '@/components/storefront/WishlistClient';
import { getCatalogData } from '@/lib/store-repo';

export const metadata: Metadata = {
  title: 'Your wishlist',
  description: 'Products you have saved for later at BeauTen.',
  alternates: { canonical: '/wishlist' },
  robots: { index: false, follow: true },
};

export const dynamic = 'force-dynamic';

export default async function WishlistPage() {
  const { products } = await getCatalogData();

  return (
    <div className="bg-white">
      <BreadcrumbBanner title="Saved Wishlist" current="Wishlist" />
      <section className="rr-container py-14">
        <WishlistClient products={products} />
      </section>
    </div>
  );
}
