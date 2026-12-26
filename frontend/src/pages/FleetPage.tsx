import React, { useMemo, useState } from 'react';
import { Search, Info } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { VEHICLE_CATEGORIES, VEHICLES } from '../data/vehicles';
import type { VehicleCategory } from '../types/travel';
import { cn, filterVehicles } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { VehicleCard } from '../components/shared/VehicleCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function FleetPage() {
  useSeo(
    'Vehicle Fleet',
    'Browse sample vehicle classes from economy sedans and executive SUVs to luxury saloons, tempo travellers, mini buses, and full-size touring coaches.'
  );

  const [category, setCategory] = useState<VehicleCategory | 'All'>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(
    () => filterVehicles(VEHICLES, category, query),
    [category, query]
  );

  return (
    <div>
      <PageHero
        title="Vehicle Fleet Catalogue"
        subtitle="Explore our sample vehicle categories—from compact city sedans to 45-seater touring coaches—designed for comfortable city, airport, and highway journeys."
        breadcrumb="Fleet"
        image={MEDIA.luxurySuv}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          {/* Disclaimer */}
          <div className="mb-10 flex items-start gap-3 border border-[#C8A65D]/40 bg-[#C8A65D]/8 p-4 rounded-sm text-xs sm:text-sm text-[#102C52]/80">
            <Info className="h-4 w-4 text-[#A8873F] shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              <strong>Sample Inventory Notice:</strong> All vehicles, images, rates, and capacities shown below are representative placeholder data for demonstration. Specific models and availability are confirmed directly with Travel Info Centre upon enquiry.
            </p>
          </div>

          {/* Search & Category Filter Controls */}
          <div className="flex flex-col gap-5 border-b border-[#102C52]/12 pb-8">
            <div className="relative max-w-md">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#102C52]/45" aria-hidden="true" />
              <label htmlFor="fleet-search" className="sr-only">
                Search vehicles
              </label>
              <input
                id="fleet-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by name, seater, or feature..."
                className="w-full min-h-[44px] rounded-sm border border-[#102C52]/20 bg-white pl-10 pr-4 text-sm text-[#102C52] focus:border-[#C8A65D] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter vehicles by category">
              {VEHICLE_CATEGORIES.map((cat) => {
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
            Showing {filtered.length} of {VEHICLES.length} sample vehicle classes
          </p>

          {filtered.length === 0 ? (
            <div className="mt-10 border border-[#102C52]/12 bg-[#F4F5F7] p-12 text-center rounded-sm">
              <p className="font-display text-2xl font-semibold text-[#102C52]">
                No matching vehicle classes found
              </p>
              <p className="mt-2 text-sm text-[#102C52]/70">
                Try clearing your search keyword or switching to another category.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCategory('All');
                  setQuery('');
                }}
                className="mt-5 rounded-sm bg-[#102C52] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0B1D35] cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {filtered.map((vehicle) => (
                <VehicleCard key={vehicle.id} vehicle={vehicle} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
