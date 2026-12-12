import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { ProductDetailClient } from '@/components/storefront/ProductDetailClient';
import { toMetaDescription } from '@/lib/site';
import { getCatalogData, getProductBySlug } from '@/lib/store-repo';

// Shared by generateMetadata and the page so the product is fetched once per request.
const loadProduct = cache((slug: string) => getProductBySlug(slug));

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { product } = await loadProduct(slug);
  if (!product) return { title: 'Product not found', robots: { index: false } };

  const description = toMetaDescription(
    product.description || `${product.name} by ${product.brand}, available at BeauTen.`
  );
  return {
    title: product.name,
    description,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description,
      url: `/products/${product.slug}`,
      images: product.imageUrl ? [{ url: product.imageUrl, alt: product.name }] : undefined,
    },
  };
}

export const dynamic = 'force-dynamic';

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [{ product, reviews }, { products }] = await Promise.all([
    loadProduct(slug),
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
