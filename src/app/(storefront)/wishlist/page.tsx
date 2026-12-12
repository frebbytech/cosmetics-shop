import { BreadcrumbBanner } from '@/components/storefront/BreadcrumbBanner';
import { WishlistClient } from '@/components/storefront/WishlistClient';
import { getCatalogData } from '@/lib/store-repo';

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
