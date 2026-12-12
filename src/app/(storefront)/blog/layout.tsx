import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Beauty blog',
  description: 'Skincare routines, makeup tips and new arrivals from the BeauTen team.',
  alternates: { canonical: '/blog' },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
