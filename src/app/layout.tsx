import type { Metadata } from 'next';
import { JetBrains_Mono, Lato, Playfair_Display, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import './dark-theme.css';
import { getSiteUrl } from '@/lib/site';
import { themeBootScript } from '@/lib/theme';
import { GmpQuotaMonitor } from '@/components/layout/GmpQuotaMonitor';
import { ScrollToTopButton } from '@/components/layout/ScrollToTopButton';
import { AuthProvider } from '@/components/providers/AuthProvider';

const playfair = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '900'],
  variable: '--font-playfair',
  display: 'swap',
});

const lato = Lato({
  subsets: ['latin'],
  weight: ['300', '400', '700'],
  variable: '--font-lato',
  display: 'swap',
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '600'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  metadataBase: new URL(getSiteUrl()),
  title: {
    default: 'BeauTen — Beauty, Cosmetics & Skincare Storefront',
    template: '%s | BeauTen',
  },
  description:
    'Clean, cruelty-free, glow-boosting beauty and skincare products with unified online ordering and in-store POS.',
  icons: {
    icon: '/assets/imgs/logo/favicon-white.png',
  },
  openGraph: {
    title: 'BeauTen — Beauty, Cosmetics & Skincare',
    description: 'Clean, cruelty-free, glow-boosting beauty products for every shade of beauty.',
    type: 'website',
    siteName: 'BeauTen',
    url: '/',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${playfair.variable} ${lato.variable} ${jakarta.variable} ${jetbrainsMono.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
      </head>
      <body className="min-h-screen bg-white text-ink antialiased">
        <GmpQuotaMonitor />
        <AuthProvider>
          {children}
          <ScrollToTopButton />
        </AuthProvider>
      </body>
    </html>
  );
}
