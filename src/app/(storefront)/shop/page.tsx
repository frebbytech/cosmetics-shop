import type { Metadata } from 'next';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ShopCatalogClient } from '@/components/storefront/ShopCatalogClient';
import { getCatalogData } from '@/lib/store-repo';

export const metadata: Metadata = {
  title: 'Shop all products',
  description: 'Browse BeauTen makeup, skincare and fragrance. Cash on delivery available.',
  alternates: { canonical: '/shop' },
};

export const dynamic = 'force-dynamic';

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ search?: string; category?: string }>;
}) {
  const params = await searchParams;
  const { categories, products } = await getCatalogData();

  return (
    <>
      <BreadcrumbBanner title="Shop Collection" current="All Products" />
      <ShopCatalogClient
        categories={categories}
        products={products}
        initialCategory={params.category || 'all'}
        initialSearch={params.search || ''}
      />
    </>
  );
}
