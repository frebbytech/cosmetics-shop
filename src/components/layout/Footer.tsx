import Link from 'next/link';
import { Mail, MapPin, Phone } from 'lucide-react';

export function Footer() {
  return (
    <footer
      className="relative bg-[#1A1A1A] text-[#E6E6E6] bg-cover bg-center"
      style={{ backgroundImage: 'url(/assets/imgs/footer/footer-bg1.jpg)' }}
    >
      <div className="bg-black/65">
        <div className="mx-auto max-w-[1350px] px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Customer Support */}
            <div className="lg:col-span-2">
              <h3 className="font-display text-lg font-bold text-white mb-5">
                Customer Support
              </h3>
              <ul className="space-y-3 text-sm text-[#CDCDCD]">
                <li>
                  <Link href="/shop" className="hover:text-[#EE2D7A] transition-colors">
                    Shop All Products
                  </Link>
                </li>
                <li>
                  <Link href="/about" className="hover:text-[#EE2D7A] transition-colors">
                    Our Story
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[#EE2D7A] transition-colors">
                    Opening Hours
                  </Link>
                </li>
                <li>
                  <Link href="/contact" className="hover:text-[#EE2D7A] transition-colors">
                    Return Policy
                  </Link>
                </li>
              </ul>
            </div>

            {/* Customer Care */}
            <div className="lg:col-span-2">
              <h3 className="font-display text-lg font-bold text-white mb-5">
                Customer Care
              </h3>
              <ul className="space-y-3 text-sm text-[#CDCDCD]">
                <li>
                  <Link href="/account" className="hover:text-[#EE2D7A] transition-colors">
                    Order History
                  </Link>
                </li>
                <li>
                  <Link href="/wishlist" className="hover:text-[#EE2D7A] transition-colors">
                    Saved Wishlist
                  </Link>
                </li>
                <li>
                  <Link href="/cart" className="hover:text-[#EE2D7A] transition-colors">
                    Shopping Bag
                  </Link>
                </li>
                <li>
                  <Link href="/admin" className="hover:text-[#EE2D7A] transition-colors">
                    Admin & POS Portal
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-4">
              <h3 className="font-display text-lg font-bold text-white mb-5">
                Get In Touch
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
              <img
                src="/assets/imgs/logo/footer-logo.png"
                alt="BeauTen"
                className="h-10 w-auto object-contain mb-5"
                referrerPolicy="no-referrer"
              />
              <p className="text-sm leading-relaxed text-[#CDCDCD]">
                Clean, cruelty-free, and glow-boosting beauty crafted for every skin tone.
                Seamless online shopping synchronized in real time with our boutique register.
              </p>
            </div>
          </div>
        </div>

        <div className="border-t border-white/10">
          <div className="mx-auto flex max-w-[1350px] flex-col items-center justify-between gap-4 px-4 py-6 text-xs text-[#CDCDCD] sm:flex-row sm:px-6">
            <p>© 2026 BeauTen. All Rights Reserved.</p>
            <div className="flex items-center gap-6">
              <Link href="/contact" className="hover:text-white transition-colors">
                Terms of Service
              </Link>
              <Link href="/contact" className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <Link href="/admin/pos" className="hover:text-[#EE2D7A] transition-colors">
                In-Store POS
              </Link>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
