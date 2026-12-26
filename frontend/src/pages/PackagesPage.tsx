import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { PACKAGE_CATEGORIES, TOUR_PACKAGES } from '../data/packages';
import type { PackageCategory } from '../types/travel';
import { cn, filterPackages } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { PackageCard } from '../components/shared/PackageCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function PackagesPage() {
  useSeo(
    'Tour Packages',
    'Browse curated Varanasi, Ayodhya, Prayagraj, Spiritual Tourism, Uttar Pradesh Heritage, Multi-City, and Custom Holiday packages.'
  );

  const [category, setCategory] = useState<PackageCategory | 'All'>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterPackages(TOUR_PACKAGES, category, query),
    [category, query]
  );

  return (
    <div>
      <PageHero
        title="Curated Tour Packages"
        subtitle="Discover thoughtfully paced spiritual circuits, heritage city pairings, and customizable private road journeys departing Varanasi."
        breadcrumb="Tour Packages"
        image={MEDIA.ayodhyaTemple}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-5 border-b border-[#102C52]/12 pb-8">
            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#102C52]/45" aria-hidden="true" />
              <label htmlFor="package-search" className="sr-only">
                Search tour packages
              </label>
              <input
                id="package-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search destination, city, or highlight..."
                className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white pl-10 pr-4 text-sm text-[#102C52] focus:border-[#C8A65D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter packages by category">
              {PACKAGE_CATEGORIES.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={cn(
                      'px-3.5 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer border',
                      active
                        ? 'bg-[#102C52] text-white border-[#102C52]'
                        : 'bg-[#F4F5F7] text-[#102C52]/80 border-transparent hover:border-[#102C52]/25 hover:text-[#102C52]'
                    )}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          <p className="mt-6 text-xs font-medium text-[#102C52]/65 tabular-nums">
            Showing {filtered.length} of {TOUR_PACKAGES.length} curated packages (indicative sample pricing)
          </p>

          {filtered.length === 0 ? (
            <div className="mt-10 border border-[#102C52]/12 bg-[#F4F5F7] p-12 text-center rounded-sm">
              <p className="font-display text-2xl font-semibold text-[#102C52]">
                No matching tour packages found
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setQuery('');
                }}
                className="mt-5 rounded-sm bg-[#102C52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B1D35] cursor-pointer"
              >
                Show All Packages
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filtered.map((pkg) => (
                <PackageCard key={pkg.id} pkg={pkg} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
