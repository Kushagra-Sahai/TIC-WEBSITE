import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, Snowflake, Users } from 'lucide-react';
import type { Vehicle } from '../../types/travel';
import { buildBookingUrl } from '../../lib/utils';
import { MediaFrame } from './MediaFrame';

export function VehicleCard({ vehicle }: { vehicle: Vehicle }) {
  return (
    <article className="group flex flex-col border border-[#102C52]/12 bg-white rounded-sm overflow-hidden transition-shadow duration-200 hover:shadow-md">
      <Link to={`/fleet/${vehicle.slug}`} className="block relative aspect-[4/3] overflow-hidden bg-[#0B1D35]">
        <MediaFrame
          src={vehicle.image}
          alt={`${vehicle.name} — sample ${vehicle.category}`}
          silhouetteType={vehicle.silhouetteType}
          label={vehicle.silhouetteType ? vehicle.category : undefined}
          sublabel={vehicle.silhouetteType ? `Sample ${vehicle.passengers}-Seater Class` : undefined}
          className="h-full w-full group-hover:scale-[1.03] transition-transform duration-500"
        />
      </Link>

      <div className="flex flex-1 flex-col p-6">
        <p className="text-xs font-medium tracking-wide text-[#A8873F] mb-1.5">
          {vehicle.category} <span aria-hidden="true">·</span> Sample Fleet
        </p>

        <h3 className="font-display text-2xl font-semibold text-[#102C52] leading-snug">
          <Link to={`/fleet/${vehicle.slug}`} className="hover:text-[#A8873F] transition-colors">
            {vehicle.name}
          </Link>
        </h3>

        <p className="mt-2.5 text-sm leading-relaxed text-[#102C52]/75 line-clamp-2">
          {vehicle.summary}
        </p>

        <dl className="mt-5 grid grid-cols-3 gap-2 border-y border-[#102C52]/10 py-3.5 text-xs text-[#102C52]/80">
          <div className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5 text-[#C8A65D] shrink-0" aria-hidden="true" />
            <span className="tabular-nums font-medium">{vehicle.passengers} Seats</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Snowflake className="h-3.5 w-3.5 text-[#C8A65D] shrink-0" aria-hidden="true" />
            <span>{vehicle.ac ? 'AC' : 'Non-AC'}</span>
          </div>
          <div className="flex items-center gap-1.5 min-w-0">
            <Briefcase className="h-3.5 w-3.5 text-[#C8A65D] shrink-0" aria-hidden="true" />
            <span className="truncate" title={vehicle.luggage}>
              Luggage
            </span>
          </div>
        </dl>

        <p className="mt-4 text-xs text-[#102C52]/65 tabular-nums">
          {vehicle.sampleRateOutstation}
        </p>

        <div className="mt-5 flex items-center justify-between gap-3 pt-1 mt-auto">
          <Link
            to={`/fleet/${vehicle.slug}`}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
          >
            View Details
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>

          <Link
            to={buildBookingUrl({
              vehicle: vehicle.name,
              serviceType: 'Local Car Rental',
            })}
            className="inline-flex items-center justify-center rounded-sm bg-[#102C52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1D35] transition-colors whitespace-nowrap"
          >
            Enquire Now
          </Link>
        </div>
      </div>
    </article>
  );
}
