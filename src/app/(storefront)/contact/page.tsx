import type { Metadata } from 'next';
import React from 'react';
import { ContactPageClient } from '@/components/storefront/ContactPageClient';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Get in touch with BeauTen for orders, delivery questions and product advice, or visit our boutique.',
  alternates: { canonical: '/contact' },
};

export const dynamic = 'force-dynamic';

export default function ContactPage() {
  const mapsApiKey =
    process.env.VITE_GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    process.env.GOOGLE_MAPS_API_KEY ||
    '';

  return <ContactPageClient mapsApiKey={mapsApiKey} />;
}
