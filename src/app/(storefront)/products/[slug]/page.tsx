import { notFound } from 'next/navigation';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';
import { getCatalogData, getProductBySlug } from '@/lib/store-repo';

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ product, reviews }, { products }] = await Promise.all([
    getProductBySlug(slug),
    getCatalogData(),
  ]);

  if (!product) {
    notFound();
  }

  const related = products.filter((p) => p.id !== product.id).slice(0, 4);

  return (
    <>
      <BreadcrumbBanner
        title={product.name}
        current={product.name}
        parentLabel={product.categoryName}
        parentHref={`/shop/${product.categorySlug}`}
      />
      <ProductDetailClient
        product={product}
        initialReviews={reviews}
        relatedProducts={related}
      />
    </>
  );
}
