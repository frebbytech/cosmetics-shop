import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'My account',
  description: 'Sign in to track your BeauTen orders and manage your account.',
  robots: { index: false, follow: true },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
