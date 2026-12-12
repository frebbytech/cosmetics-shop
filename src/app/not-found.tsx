import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFEFF2] px-4 py-16 text-center">
      <img
        src="/assets/imgs/404.png"
        alt=""
        className="w-full max-w-md object-contain"
        referrerPolicy="no-referrer"
      />
      <h1 className="mt-8 font-display text-4xl font-bold text-[#0C0C0C] sm:text-5xl">
        This page isn’t here
      </h1>
      <p className="mt-3 max-w-md text-base text-[#5B5B5B]">
        The link may be broken or the page may have moved. Head back home or keep shopping.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-4">
        <Link href="/" className="beauten-btn-primary">
          <span>Back to home</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
        <Link href="/shop" className="beauten-btn-light">
          <span>Shop all products</span>
        </Link>
      </div>
    </div>
  );
}
