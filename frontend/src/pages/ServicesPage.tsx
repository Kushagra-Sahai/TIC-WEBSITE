import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { SERVICES } from '../data/services';
import { MEDIA } from '../data/media';
import { PageHero } from '../components/shared/PageHero';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';
import { buildBookingUrl } from '../lib/utils';

export function ServicesPage() {
  useSeo(
    'Travel Services',
    'Explore all 10 travel services by Travel Info Centre Varanasi: local car rentals, outstation travel, airport/railway transfers, pilgrimage, corporate, and group transport.'
  );

  return (
    <div>
      <PageHero
        title="Our Travel Services"
        subtitle="Ten dedicated mobility and travel planning services tailored for families, pilgrims, tourists, and corporate guests departing Varanasi."
        breadcrumb="Services"
        image={MEDIA.luxurySedan}
      />

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="divide-y divide-[#102C52]/12 border-y border-[#102C52]/12">
            {SERVICES.map((service) => (
              <article
                key={service.id}
                className="py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                <div className="lg:col-span-4">
                  <span className="text-xs font-semibold tracking-[0.14em] text-[#C8A65D] tabular-nums">
                    {service.number}.
                  </span>
                  <h2 className="mt-2 font-display text-3xl font-semibold text-[#102C52]">
                    {service.title}
                  </h2>
                </div>

                <div className="lg:col-span-5 space-y-4">
                  <p className="text-[15px] leading-relaxed text-[#102C52]/75">
                    {service.fullDescription}
                  </p>
                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-[#102C52]/80">
                    {service.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <Check className="h-3.5 w-3.5 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-3 flex lg:justify-end">
                  <Link
                    to={buildBookingUrl({ serviceType: service.defaultServiceType })}
                    className="inline-flex items-center gap-2 rounded-sm bg-[#102C52] px-5 py-3 text-xs font-semibold tracking-wide text-white hover:bg-[#0B1D35] transition-colors whitespace-nowrap"
                  >
                    Enquire Now
                    <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
