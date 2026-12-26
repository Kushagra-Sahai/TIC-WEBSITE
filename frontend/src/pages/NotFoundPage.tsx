import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';

export function NotFoundPage() {
  useSeo('Page Not Found');

  return (
    <section className="min-h-[70vh] flex items-center justify-center bg-[#F4F5F7] px-5 pt-28 pb-20">
      <div className="max-w-lg text-center space-y-5">
        <p className="text-xs font-semibold tracking-[0.18em] text-[#A8873F] tabular-nums">
          Error 404
        </p>
        <h1 className="font-display text-5xl sm:text-6xl font-semibold text-[#102C52]">
          Page Not Found
        </h1>
        <p className="text-sm sm:text-base leading-relaxed text-[#102C52]/75">
          The page or route you requested could not be found. Return to our homepage or browse our travel services and packages.
        </p>
        <div className="pt-3 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 rounded-sm bg-[#102C52] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors"
          >
            <ArrowLeft className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
            Back to Home
          </Link>
          <Link
            to="/packages"
            className="inline-flex items-center justify-center rounded-sm border border-[#102C52]/25 px-6 py-3 text-sm font-medium text-[#102C52] hover:border-[#102C52]"
          >
            Explore Packages
          </Link>
        </div>
      </div>
    </section>
  );
}
