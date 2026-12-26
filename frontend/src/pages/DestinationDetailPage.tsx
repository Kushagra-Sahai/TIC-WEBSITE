import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Calendar, Compass, MapPin } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { DESTINATIONS } from '../data/destinations';
import { TOUR_PACKAGES } from '../data/packages';
import { buildBookingUrl } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { PackageCard } from '../components/shared/PackageCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';
import { NotFoundPage } from './NotFoundPage';

export function DestinationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const destination = DESTINATIONS.find((d) => d.slug === slug);

  useSeo(
    destination ? `${destination.name} Travel Guide` : 'Destination Not Found',
    destination?.overview
  );

  if (!destination) return <NotFoundPage />;

  const relatedPackages = TOUR_PACKAGES.filter((p) =>
    destination.relatedPackageSlugs.includes(p.slug)
  );

  return (
    <div>
      <PageHero
        title={destination.name}
        subtitle={`${destination.region} · ${destination.tagline}`}
        breadcrumb={destination.name}
        parentLink={{ label: 'Destinations', path: '/destinations' }}
        image={destination.image}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <Link
            to="/destinations"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#102C52]/75 hover:text-[#102C52] mb-8"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            All Destinations
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            <div className="lg:col-span-7 space-y-10">
              <MediaFrame
                src={destination.image}
                alt={`${destination.name} travel view`}
                priority
                className="aspect-[16/10] w-full rounded-sm"
              />

              <div>
                <h2 className="font-display text-3xl font-semibold text-[#102C52]">
                  About {destination.name}
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#102C52]/75">
                  {destination.overview}
                </p>
                <p className="mt-3 text-[15px] leading-relaxed text-[#102C52]/75">
                  {destination.significance}
                </p>
              </div>

              <div>
                <h2 className="font-display text-3xl font-semibold text-[#102C52] mb-5">
                  Notable Attractions
                </h2>
                <div className="divide-y divide-[#102C52]/12 border-y border-[#102C52]/12">
                  {destination.attractions.map((attr, idx) => (
                    <div key={attr.name} className="py-5 flex gap-5">
                      <span className="text-xs font-semibold text-[#C8A65D] tabular-nums mt-1">
                        0{idx + 1}.
                      </span>
                      <div>
                        <h3 className="font-display text-2xl font-semibold text-[#102C52]">
                          {attr.name}
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#102C52]/75">
                          {attr.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <aside className="lg:col-span-5 space-y-6 lg:sticky lg:top-24">
              <div className="border border-[#102C52]/12 bg-[#F4F5F7] p-7 rounded-sm space-y-5">
                <h2 className="font-display text-2xl font-semibold text-[#102C52]">
                  Travel Essentials
                </h2>
                <dl className="divide-y divide-[#102C52]/10 border-y border-[#102C52]/10 text-sm">
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <dt className="flex items-center gap-2 text-[#102C52]/70">
                      <MapPin className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                      Region
                    </dt>
                    <dd className="font-semibold text-[#102C52] text-right">{destination.region}</dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <dt className="flex items-center gap-2 text-[#102C52]/70">
                      <Compass className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                      From Varanasi
                    </dt>
                    <dd className="font-semibold text-[#102C52] text-right tabular-nums">
                      {destination.distanceFromVaranasi}
                    </dd>
                  </div>
                  <div className="py-3.5 flex items-center justify-between gap-4">
                    <dt className="flex items-center gap-2 text-[#102C52]/70">
                      <Calendar className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                      Best Time
                    </dt>
                    <dd className="font-semibold text-[#102C52] text-right">
                      {destination.bestTimeToVisit}
                    </dd>
                  </div>
                </dl>

                <div>
                  <h3 className="text-xs font-semibold tracking-[0.14em] text-[#A8873F] mb-3">
                    Practical Planning Tips
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#102C52]/80">
                    {destination.travelTips.map((tip) => (
                      <li key={tip} className="leading-relaxed">
                        • {tip}
                      </li>
                    ))}
                  </ul>
                </div>

                <Link
                  to={buildBookingUrl({
                    destination: destination.name,
                    serviceType: 'Outstation Travel',
                  })}
                  className="flex w-full items-center justify-center gap-2 rounded-sm bg-[#102C52] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors min-h-[48px]"
                >
                  Plan a Trip to {destination.name}
                  <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </div>

          {relatedPackages.length > 0 && (
            <div className="mt-20 pt-14 border-t border-[#102C52]/12">
              <h2 className="font-display text-3xl font-semibold text-[#102C52] mb-8">
                Packages Featuring {destination.name}
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
                {relatedPackages.map((pkg) => (
                  <PackageCard key={pkg.id} pkg={pkg} />
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
