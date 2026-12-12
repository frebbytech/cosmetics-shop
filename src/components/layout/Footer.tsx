import Link from 'next/link';
import { Reveal } from '@/components/ui/Reveal';
import { Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer
      className="relative bg-[#1A1A1A] text-[#E6E6E6] bg-cover bg-center"
      style={{ backgroundImage: 'url(/assets/imgs/footer/footer-bg1.jpg)' }}
    >
      <div className="bg-black/65">
        <div className="rr-container py-16 lg:py-[100px]">
          <Reveal className="footer1-divider grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Help */}
            <div className="lg:col-span-2">
              <h3 className="footer1-widget__title">
                Help
              </h3>
              <ul className="space-y-4">
                <li>
                  <Link href="/shop" className="footer1-link">
                    Shop all products
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="footer1-link">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="footer1-link">
                    Opening hours
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="footer1-link">
                    Returns
                  </Link>
                </li>
              </ul>
            </div>

            {/* My account */}
            <div className="lg:col-span-2">
              <h3 className="footer1-widget__title">
                My account
              </h3>
              <ul className="space-y-4">
                <li>
                  <Link href="/account" className="footer1-link">
                    Order history
                  </Link>
                </li>
                <li>
                  <Link href="/wishlist" className="footer1-link">
                    Wishlist
                  </Link>
                </li>
                <li>
                  <Link href="/cart" className="footer1-link">
                    Cart
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="footer1-link">
                    Staff portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-4">
              <h3 className="footer1-widget__title">
                Contact us
              </h3>
              <div className="space-y-4 text-sm text-[#CDCDCD]">
                <a
                  href="tel:+1890923461894"
                  className="flex items-center gap-3 hover:text-white transition-colors"
                >
                  <Phone className="h-4 w-4 text-[#EE2D7A] shrink-0" />
                  <span>+1 890 923 461 894</span>
                </a>
                <a
                  href="mailto:care@beauten.store"
                  className="flex items-center gap-3 hover:text-white transition-colors"
                >
                  <Mail className="h-4 w-4 text-[#EE2D7A] shrink-0" />
                  <span>care@beauten.store</span>
                </a>
                <div className="flex items-start gap-3">
                  <MapPin className="h-4 w-4 text-[#EE2D7A] shrink-0 mt-0.5" />
                  <span>Holy Rad Park, Inner California, USA · Flagship Boutique</span>
                </div>
              </div>
            </div>

            {/* Brand Bio */}
            <div className="lg:col-span-4">
              <img loading="lazy" decoding="async"
                src="/assets/imgs/logo/footer-logo.png"
                alt="BeauTen"
                className="h-10 w-auto object-contain mb-5"
                referrerPolicy="no-referrer"
              />
              <p className="text-sm leading-relaxed text-[#CDCDCD]">
                Clean, cruelty-free, and glow-boosting beauty crafted for every skin tone.
                Shop online or visit our boutique — stock is always up to date.
              </p>
            </div>
          </Reveal>
        </div>

        <div className="border-t border-white/10">
          <div className="rr-container flex flex-col items-center justify-between gap-4 py-6 text-sm text-[#CDCDCD] sm:flex-row">
            <p>© 2026 BeauTen. All rights reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/contact" className="hover:text-white transition-colors">
                Terms of service
              </Link>
              <Link href="/contact" className="hover:text-white transition-colors">
                Privacy policy
              </Link>
              <Link href="/admin/pos" className="footer1-link">
                In-Store POS
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
