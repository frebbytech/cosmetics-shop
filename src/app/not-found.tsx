import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F6] px-4 py-16 text-center">
      <img
        src="/assets/imgs/404.png"
        alt="Page not found"
        className="w-full max-w-md object-contain"
        referrerPolicy="no-referrer"
      />
      <h1 className="mt-8 font-display text-4xl font-bold text-[#0C0C0C] sm:text-5xl">
        Page Not Found
      </h1>
      <p className="mt-3 max-w-md text-base text-[#5B5B5B]">
        The shade or page you are looking for may have moved. Explore our latest collection instead.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link href="/" className="beauten-btn-primary">
          <span>Back to Home</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/shop" className="beauten-btn-light">
          <span>Browse Shop</span>
        </Link>
      </div>
    </div>
  );
}
