import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { VEHICLES } from '../data/vehicles';
import { PageHero } from '../components/shared/PageHero';
import { VehicleCard } from '../components/shared/VehicleCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';
import { buildBookingUrl } from '../lib/utils';

export function CarRentalsPage() {
  useSeo(
    'Car Rentals in Varanasi',
    'Chauffeur-driven local, outstation, airport, and one-way car rentals in Varanasi across economy sedans, premium SUVs, luxury cars, and group vehicles.'
  );

  const rentalFormats = [
    {
      title: 'Local Sightseeing Rentals',
      meta: '8 Hr / 80 km · 12 Hr / 120 km (Sample)',
      desc: 'Ideal for temple darshan, Kashi Vishwanath corridor access, BHU campus, evening Ganga Aarti, and Sarnath excursions.',
      service: 'Local Car Rental',
    },
    {
      title: 'Airport & Railway Transfers',
      meta: 'VNS · BSB Cantt · BSBS · DDU',
      desc: 'Punctual chauffeur-driven pickups and drops coordinated around your flight landing or train arrival window.',
      service: 'Airport Transfer',
    },
    {
      title: 'Outstation Round Trips',
      meta: 'Ayodhya · Prayagraj · Bodh Gaya · Lucknow',
      desc: 'Retain one dedicated vehicle and experienced highway chauffeur for relaxed multi-day family and pilgrimage circuits.',
      service: 'Outstation Travel',
    },
    {
      title: 'One-Way Intercity Drops',
      meta: 'Door-to-Door Direct Transfers',
      desc: 'Convenient point-to-point highway transfers when catching an onward flight or train from a neighbouring city.',
      service: 'One-Way Trip',
    },
  ];

  return (
    <div>
      <PageHero
        title="Chauffeur-Driven Car Rentals"
        subtitle="Flexible local slabs, punctual VNS Airport transfers, and comfortable outstation rentals across Uttar Pradesh and Bihar."
        breadcrumb="Car Rentals"
        image={MEDIA.luxurySuv}
      />

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {rentalFormats.map((item) => (
              <div
                key={item.title}
                className="flex flex-col border border-[#102C52]/12 bg-[#F4F5F7] p-8 rounded-sm"
              >
                <p className="text-xs font-medium tracking-wide text-[#A8873F]">{item.meta}</p>
                <h2 className="mt-2 font-display text-3xl font-semibold text-[#102C52]">
                  {item.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#102C52]/75 flex-1">
                  {item.desc}
                </p>
                <Link
                  to={buildBookingUrl({ serviceType: item.service })}
                  className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] w-fit"
                >
                  Request Rental Quote
                  <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>

          <div className="mt-14 border border-[#C8A65D]/40 bg-[#C8A65D]/8 p-6 rounded-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <p className="text-sm font-semibold text-[#102C52]">
                Sample Fleet & Indicative Tariff Notice
              </p>
              <p className="text-xs text-[#102C52]/75">
                Listed categories, models, and rate bands are placeholder examples for planning. Final tariffs depend on travel season, route kilometres, tolls, parking, and confirmed vehicle availability.
              </p>
            </div>
            <Link
              to="/fleet"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] whitespace-nowrap shrink-0"
            >
              Browse All Categories
              <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
            </Link>
          </div>

          <div className="mt-16">
            <h2 className="font-display text-3xl font-semibold text-[#102C52] mb-8">
              Popular Rental Classes (Sample)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {VEHICLES.slice(0, 6).map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          </div>

          <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-6 border-t border-[#102C52]/12 pt-10 text-sm text-[#102C52]/80">
            {[
              'Local route familiarity for Kashi corridor drops',
              'Multi-day vehicle retention for outstation circuits',
              'Direct assistance from Varanasi desk before pickup',
            ].map((note) => (
              <div key={note} className="flex items-start gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{note}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
