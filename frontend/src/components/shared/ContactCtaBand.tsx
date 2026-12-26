import React from 'react';
import { Link } from 'react-router-dom';
import { Phone } from 'lucide-react';
import { COMPANY } from '../../data/company';
import { formatPhoneHref } from '../../lib/utils';

export function ContactCtaBand({
  title = 'Planning Your Next Journey Through Varanasi & North India?',
  description = 'Share your dates, group size, and destinations with our Varanasi travel desk for a clear, personalised vehicle or tour itinerary quote.',
}: {
  title?: string;
  description?: string;
}) {
  return (
    <section className="bg-[#0B1D35] text-white py-16 lg:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold tracking-[0.16em] text-[#C8A65D] mb-2.5">
            Direct Travel Desk
          </p>
          <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight text-white">
            {title}
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-white/75">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 shrink-0">
          <Link
            to="/booking"
            className="inline-flex items-center justify-center rounded-sm bg-[#C8A65D] px-7 py-3.5 text-sm font-semibold text-[#0B1D35] hover:bg-[#E2CB96] transition-colors whitespace-nowrap min-h-[48px]"
          >
            Request Booking Quote
          </Link>
          <a
            href={formatPhoneHref(COMPANY.primaryMobile)}
            className="inline-flex items-center justify-center gap-2 rounded-sm border border-white/25 px-6 py-3.5 text-sm font-medium text-white hover:border-[#C8A65D] hover:text-[#C8A65D] transition-colors whitespace-nowrap tabular-nums min-h-[48px]"
          >
            <Phone className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
            {COMPANY.primaryMobile}
          </a>
        </div>
      </div>
    </section>
  );
}
