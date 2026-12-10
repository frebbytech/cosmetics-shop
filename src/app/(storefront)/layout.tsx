import React from 'react';
import { Footer } from '@/components/layout/Footer';
import { Navbar } from '@/components/layout/Navbar';
import { CartDrawer } from '@/components/storefront/CartDrawer';
import { getCatalogData } from '@/lib/store-repo';

export const dynamic = 'force-dynamic';

export default async function StorefrontLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { products } = await getCatalogData();

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar products={products} />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}
