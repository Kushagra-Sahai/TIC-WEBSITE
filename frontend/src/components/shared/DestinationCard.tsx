import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Destination } from '../../types/travel';
import { MediaFrame } from './MediaFrame';

export function DestinationCard({ destination }: { destination: Destination }) {
  return (
    <Link
      to={`/destinations/${destination.slug}`}
      className="group relative block aspect-[4/3] overflow-hidden rounded-sm bg-[#0B1D35]"
    >
      <MediaFrame
        src={destination.image}
        alt={`${destination.name}, ${destination.region}`}
        className="h-full w-full group-hover:scale-105 transition-transform duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/90 via-[#0B1D35]/35 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
        <p className="text-xs font-medium tracking-wide text-[#C8A65D] mb-1">
          {destination.region} <span aria-hidden="true">·</span> {destination.distanceFromVaranasi}
        </p>
        <div className="flex items-end justify-between gap-3">
          <h3 className="font-display text-2xl sm:text-3xl font-semibold leading-tight">
            {destination.name}
          </h3>
          <ArrowRight
            className="h-5 w-5 shrink-0 text-[#C8A65D] transition-transform duration-200 group-hover:translate-x-1"
            aria-hidden="true"
          />
        </div>
        <p className="mt-1.5 text-xs sm:text-sm text-white/80 line-clamp-1">
          {destination.tagline}
        </p>
      </div>
    </Link>
  );
}
