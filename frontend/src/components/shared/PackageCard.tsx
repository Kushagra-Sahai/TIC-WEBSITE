import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock } from 'lucide-react';
import type { TourPackage } from '../../types/travel';
import { MediaFrame } from './MediaFrame';

export function PackageCard({ pkg }: { pkg: TourPackage }) {
  return (
    <article className="group flex flex-col border border-[#102C52]/12 bg-white rounded-sm overflow-hidden transition-shadow duration-200 hover:shadow-md">
      <Link to={`/packages/${pkg.slug}`} className="block relative aspect-[4/3] overflow-hidden bg-[#0B1D35]">
        <MediaFrame
          src={pkg.image}
          alt={pkg.title}
          className="h-full w-full group-hover:scale-[1.03] transition-transform duration-500"
        />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#A8873F] mb-1.5">
          <span>{pkg.category}</span>
          <span aria-hidden="true" className="text-[#102C52]/30">·</span>
          <span className="inline-flex items-center gap-1 text-[#102C52]/70 tabular-nums">
            <Clock className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            {pkg.duration}
          </span>
        </div>

        <h3 className="font-display text-2xl font-semibold text-[#102C52] leading-snug">
          <Link to={`/packages/${pkg.slug}`} className="hover:text-[#A8873F] transition-colors">
            {pkg.title}
          </Link>
        </h3>

        <p className="mt-2.5 text-sm leading-relaxed text-[#102C52]/75 line-clamp-2">
          {pkg.summary}
        </p>

        <div className="mt-auto pt-5 flex items-center justify-between gap-3 border-t border-[#102C52]/10 mt-6">
          <div className="min-w-0">
            <p className="text-[11px] text-[#102C52]/55">Indicative Tariff</p>
            <p className="text-xs font-semibold text-[#102C52] tabular-nums truncate">
              {pkg.pricePlaceholder}
            </p>
          </div>
          <Link
            to={`/packages/${pkg.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap shrink-0"
          >
            Itinerary
            <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </article>
  );
}
