import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Briefcase, Check, Fuel, Settings2, Snowflake, Users } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { VEHICLES } from '../data/vehicles';
import { buildBookingUrl } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { VehicleCard } from '../components/shared/VehicleCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';
import { NotFoundPage } from './NotFoundPage';

export function VehicleDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const vehicle = VEHICLES.find((v) => v.slug === slug);
  const [activeImg, setActiveImg] = useState(0);

  useSeo(
    vehicle ? `${vehicle.name} (${vehicle.category})` : 'Vehicle Not Found',
    vehicle?.summary
  );

  if (!vehicle) return <NotFoundPage />;

  const related = VEHICLES.filter((v) => v.id !== vehicle.id).slice(0, 3);
  const gallery = vehicle.gallery.length ? vehicle.gallery : [vehicle.image];
  const isSchematic =
    vehicle.silhouetteType === 'traveller' ||
    vehicle.silhouetteType === 'minibus' ||
    vehicle.silhouetteType === 'coach';

  return (
    <div>
      <PageHero
        title={vehicle.name}
        subtitle={`${vehicle.category} · Sample Placeholder Inventory · Seats up to ${vehicle.passengers} passengers`}
        breadcrumb={vehicle.name}
        parentLink={{ label: 'Fleet', path: '/fleet' }}
        image={vehicle.image}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <Link
            to="/fleet"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#102C52]/75 hover:text-[#102C52] mb-8"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to Fleet Catalogue
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Gallery Column */}
            <div className="lg:col-span-7 space-y-4">
              <MediaFrame
                src={gallery[activeImg]}
                alt={`${vehicle.name} view ${activeImg + 1}`}
                silhouetteType={isSchematic && activeImg === 0 ? vehicle.silhouetteType : undefined}
                label={isSchematic && activeImg === 0 ? vehicle.category : undefined}
                sublabel={isSchematic && activeImg === 0 ? `Representative ${vehicle.passengers}-Seater Cabin Layout` : undefined}
                priority
                className="aspect-[16/10] w-full rounded-sm"
              />

              {gallery.length > 1 && (
                <div className="grid grid-cols-3 gap-3">
                  {gallery.map((img, i) => (
                    <button
                      key={`${img}-${i}`}
                      type="button"
                      onClick={() => setActiveImg(i)}
                      aria-label={`View gallery image ${i + 1}`}
                      className={`relative aspect-[4/3] overflow-hidden rounded-sm border-2 transition-colors cursor-pointer ${
                        activeImg === i ? 'border-[#C8A65D]' : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <MediaFrame
                        src={img}
                        alt={`${vehicle.name} thumbnail ${i + 1}`}
                        silhouetteType={isSchematic && i === 0 ? vehicle.silhouetteType : undefined}
                        className="h-full w-full"
                      />
                    </button>
                  ))}
                </div>
              )}

              <div className="pt-6 space-y-4">
                <h2 className="font-display text-3xl font-semibold text-[#102C52]">
                  Overview & Touring Comfort
                </h2>
                <p className="text-[15px] leading-relaxed text-[#102C52]/75">
                  {vehicle.description}
                </p>

                <h3 className="font-display text-2xl font-semibold text-[#102C52] pt-3">
                  Key Features (Sample)
                </h3>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm text-[#102C52]/85">
                  {vehicle.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5 border-b border-[#102C52]/8 pb-2.5">
                      <Check className="h-4 w-4 text-[#C8A65D] shrink-0" aria-hidden="true" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Specifications & Enquiry Card */}
            <aside className="lg:col-span-5 border border-[#102C52]/12 bg-[#F4F5F7] rounded-sm p-7 sm:p-8 lg:sticky lg:top-24">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#A8873F]">
                Specifications · Sample Data
              </p>
              <h2 className="mt-2 font-display text-3xl font-semibold text-[#102C52]">
                {vehicle.name}
              </h2>

              <dl className="mt-6 divide-y divide-[#102C52]/10 border-y border-[#102C52]/10 text-sm">
                <div className="flex items-center justify-between py-3.5">
                  <dt className="flex items-center gap-2 text-[#102C52]/70">
                    <Users className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    Passenger Capacity
                  </dt>
                  <dd className="font-semibold text-[#102C52] tabular-nums">{vehicle.passengers} + Driver</dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="flex items-center gap-2 text-[#102C52]/70">
                    <Briefcase className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    Luggage
                  </dt>
                  <dd className="font-semibold text-[#102C52] text-right">{vehicle.luggage}</dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="flex items-center gap-2 text-[#102C52]/70">
                    <Snowflake className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    Climate Control
                  </dt>
                  <dd className="font-semibold text-[#102C52]">{vehicle.ac ? 'Air Conditioned' : 'Non-AC'}</dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="flex items-center gap-2 text-[#102C52]/70">
                    <Fuel className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    Fuel Type
                  </dt>
                  <dd className="font-semibold text-[#102C52]">{vehicle.fuelType}</dd>
                </div>
                <div className="flex items-center justify-between py-3.5">
                  <dt className="flex items-center gap-2 text-[#102C52]/70">
                    <Settings2 className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    Transmission
                  </dt>
                  <dd className="font-semibold text-[#102C52]">{vehicle.transmission}</dd>
                </div>
              </dl>

              <div className="mt-6 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#102C52]/70">Local Package</span>
                  <span className="font-semibold text-[#102C52] tabular-nums text-right">{vehicle.sampleRateLocal}</span>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <span className="text-[#102C52]/70">Outstation Rate</span>
                  <span className="font-semibold text-[#102C52] tabular-nums text-right">{vehicle.sampleRateOutstation}</span>
                </div>
              </div>

              <div className="mt-6">
                <p className="text-xs font-semibold text-[#102C52] mb-2">Best Suited For</p>
                <p className="text-xs text-[#102C52]/75">
                  {vehicle.idealFor.join(' · ')}
                </p>
              </div>

              <Link
                to={buildBookingUrl({
                  vehicle: vehicle.name,
                  passengers: String(vehicle.passengers),
                  serviceType: vehicle.passengers > 7 ? 'Group Transportation' : 'Local Car Rental',
                })}
                className="mt-8 flex w-full items-center justify-center gap-2 rounded-sm bg-[#102C52] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors min-h-[48px]"
              >
                Enquire for This Vehicle
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>

              <p className="mt-4 text-[11px] leading-relaxed text-[#102C52]/60">
                Placeholder inventory shown for planning convenience. Actual vehicle assignment and tariff are confirmed directly by our Varanasi desk.
              </p>
            </aside>
          </div>

          <div className="mt-20 pt-14 border-t border-[#102C52]/12">
            <h2 className="font-display text-3xl font-semibold text-[#102C52] mb-8">
              Other Vehicle Classes
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {related.map((v) => (
                <VehicleCard key={v.id} vehicle={v} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
