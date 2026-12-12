import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ShopCatalogClient } from '@/components/storefront/ShopCatalogClient';
import { toMetaDescription } from '@/lib/site';
import { getCatalogData } from '@/lib/store-repo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const { categories } = await getCatalogData();
  const matched = categories.find((c) => c.slug === category);
  if (!matched) return { title: 'Category not found', robots: { index: false } };
  const description = toMetaDescription(
    matched.description || `Shop ${matched.name} at BeauTen. Cash on delivery available.`
  );
  return {
    title: matched.name,
    description,
    alternates: { canonical: `/shop/${matched.slug}` },
    openGraph: { title: matched.name, description, url: `/shop/${matched.slug}` },
  };
}

export const dynamic = 'force-dynamic';

export default async function CategoryShopPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const { categories, products } = await getCatalogData();
  const matched = categories.find((c) => c.slug === category);

  if (!matched) {
    notFound();
  }

  return (
    <>
      <BreadcrumbBanner title={matched.name} current={matched.name} />
      <ShopCatalogClient
        categories={categories}
        products={products}
        initialCategory={matched.slug}
      />
    </>
  );
}
