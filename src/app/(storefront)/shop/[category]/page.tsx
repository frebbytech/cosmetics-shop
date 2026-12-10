import { notFound } from 'next/navigation';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ShopCatalogClient } from '@/components/storefront/ShopCatalogClient';
import { getCatalogData } from '@/lib/store-repo';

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
