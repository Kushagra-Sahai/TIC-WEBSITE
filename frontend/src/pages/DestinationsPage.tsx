import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { DESTINATIONS } from '../data/destinations';
import { filterDestinations } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { DestinationCard } from '../components/shared/DestinationCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function DestinationsPage() {
  useSeo(
    'Destinations Across Uttar Pradesh & Bihar',
    'Explore Varanasi, Ayodhya, Prayagraj, Lucknow, Agra, Mathura, Vrindavan, Sarnath, Bodh Gaya, and Chitrakoot.'
  );

  const [query, setQuery] = useState('');
  const filtered = useMemo(() => filterDestinations(DESTINATIONS, query), [query]);

  return (
    <div>
      <PageHero
        title="Destinations We Serve"
        subtitle="Ten storied pilgrimage, heritage, and cultural cities connected seamlessly by private road journeys from Varanasi."
        breadcrumb="Destinations"
        image={MEDIA.tajAgra}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#102C52]/12 pb-8">
            <div className="relative w-full max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#102C52]/45" aria-hidden="true" />
              <label htmlFor="dest-search" className="sr-only">
                Search destinations
              </label>
              <input
                id="dest-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search city, region, or attraction..."
                className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white pl-10 pr-4 text-sm text-[#102C52] focus:border-[#C8A65D] focus:outline-none"
              />
            </div>
            <p className="text-xs font-medium text-[#102C52]/65 tabular-nums">
              Showing {filtered.length} of {DESTINATIONS.length} destinations
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((d) => (
              <DestinationCard key={d.id} destination={d} />
            ))}
          </div>
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
