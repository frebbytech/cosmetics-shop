import { HomeShowcase } from '@/components/storefront/HomeShowcase';
import { getCatalogData } from '@/lib/store-repo';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { categories, products } = await getCatalogData();
  return <HomeShowcase categories={categories} products={products} />;
}
