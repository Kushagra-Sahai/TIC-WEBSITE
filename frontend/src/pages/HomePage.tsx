import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, Clock, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { useSeo } from '../hooks/useSeo';
import { COMPANY } from '../data/company';
import { MEDIA } from '../data/media';
import { SERVICES } from '../data/services';
import { VEHICLES } from '../data/vehicles';
import { TOUR_PACKAGES } from '../data/packages';
import { DESTINATIONS } from '../data/destinations';
import { FAQS, GALLERY_ITEMS, TESTIMONIALS } from '../data/editorial';
import { BookingSearchBar } from '../components/shared/BookingSearchBar';
import { SectionHeader } from '../components/shared/SectionHeader';
import { MediaFrame } from '../components/shared/MediaFrame';
import { VehicleCard } from '../components/shared/VehicleCard';
import { PackageCard } from '../components/shared/PackageCard';
import { DestinationCard } from '../components/shared/DestinationCard';
import { TestimonialCarousel } from '../components/shared/TestimonialCarousel';
import { Accordion } from '../components/ui/accordion';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

const WHY_CHOOSE_US = [
  {
    icon: ShieldCheck,
    title: '25+ Years of Local Roots',
    description:
      'Decades of coordinating Varanasi ghats, temple routes, and highway itineraries give every traveller calm, reliable ground knowledge.',
  },
  {
    icon: Compass,
    title: 'Tailored Pacing for Every Group',
    description:
      'Whether travelling with senior parents on a sacred circuit or hosting corporate executives, daily schedules match your exact rhythm.',
  },
  {
    icon: Clock,
    title: 'Dependable Transfer Timing',
    description:
      'Advance coordination for Varanasi Airport (VNS), railway hubs, sunrise boats, and intercity departures without unnecessary delays.',
  },
  {
    icon: Users,
    title: 'Direct Human Desk Support',
    description:
      'Speak directly with our Varanasi team by phone or WhatsApp throughout planning instead of navigating automated call loops.',
  },
];

export function HomePage() {
  useSeo(
    'Varanasi Car Rentals & Tour Packages',
    'Travel Info Centre (TIC), Varanasi — 25+ years of trusted service in chauffeur-driven car rentals, airport transfers, spiritual tours, and corporate travel.'
  );

  const featuredVehicles = [VEHICLES[1], VEHICLES[2], VEHICLES[5]];
  const featuredPackages = [TOUR_PACKAGES[0], TOUR_PACKAGES[3], TOUR_PACKAGES[5]];
  const featuredDestinations = [DESTINATIONS[0], DESTINATIONS[1], DESTINATIONS[2], DESTINATIONS[6]];

  return (
    <div className="bg-white">
      {/* 1. Cinematic Hero Section */}
      <section className="relative bg-[#0B1D35] text-white">
        <div className="relative min-h-[620px] lg:min-h-[700px] flex items-center overflow-hidden">
          <MediaFrame
            src={MEDIA.heroVaranasi}
            alt="Sunrise over historic sandstone ghats and wooden boats along the Ganges in Varanasi"
            priority
            className="absolute inset-0 h-full w-full"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-[#0B1D35]/90 via-[#0B1D35]/65 to-[#0B1D35]/30"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/85 via-transparent to-[#0B1D35]/40"
            aria-hidden="true"
          />

          <div className="relative mx-auto w-full max-w-7xl px-5 sm:px-6 lg:px-8 pt-28 pb-36 lg:pt-32 lg:pb-40">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
              className="max-w-2xl"
            >
              <p className="text-xs sm:text-sm font-semibold tracking-[0.14em] text-[#C8A65D] mb-4">
                Varanasi <span aria-hidden="true">·</span> 25+ Years of Trusted Service
              </p>

              <h1 className="font-display text-4xl sm:text-5xl lg:text-[64px] font-semibold leading-[1.06] tracking-tight text-white">
                {COMPANY.heroHeadline}
              </h1>

              <p className="mt-5 text-base sm:text-lg leading-relaxed text-white/85 max-w-xl">
                Backed by over 25 years of trusted service in Varanasi, Travel Info Centre coordinates private car rentals, pilgrimage tours, and executive mobility across North India.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to="/booking"
                  className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#C8A65D] px-7 py-3.5 text-sm font-semibold tracking-wide text-[#0B1D35] hover:bg-[#E2CB96] transition-colors whitespace-nowrap min-h-[48px]"
                >
                  Book Your Ride
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  to="/packages"
                  className="inline-flex items-center justify-center rounded-sm border border-white/40 px-7 py-3.5 text-sm font-medium tracking-wide text-white hover:bg-white/10 hover:border-white transition-colors whitespace-nowrap min-h-[48px]"
                >
                  Explore Packages
                </Link>
              </div>
            </motion.div>
          </div>
        </div>

        {/* Docked Journey Search Interface */}
        <div className="relative z-10 mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 -mt-24 pb-0">
          <BookingSearchBar />
        </div>
      </section>

      {/* 2. Experience & Trust Statistics + Company Introduction */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-8 border-b border-[#102C52]/12 pb-14">
            {COMPANY.stats.map((stat) => (
              <div key={stat.label}>
                <p className="font-display text-4xl sm:text-5xl font-semibold text-[#102C52] tabular-nums">
                  {stat.value}
                </p>
                <p className="mt-1.5 text-sm font-semibold text-[#102C52]">{stat.label}</p>
                <p className="mt-0.5 text-xs text-[#102C52]/65">{stat.detail}</p>
              </div>
            ))}
          </div>

          <div className="mt-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F] mb-3">
                About Travel Info Centre
              </p>
              <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.12] text-[#102C52]">
                Calm, Dependable Travel Rooted in Varanasi Hospitality
              </h2>
              <p className="mt-5 text-[15px] leading-relaxed text-[#102C52]/75">
                For more than two and a half decades, Travel Info Centre (TIC) has helped families, pilgrims, tourists, and corporate guests navigate Varanasi and its neighbouring sacred and heritage cities with dignity and ease.
              </p>
              <p className="mt-4 text-[15px] leading-relaxed text-[#102C52]/75">
                From early-morning Subah-e-Banaras airport pickups to multi-day journeys across Ayodhya, Prayagraj, Bodh Gaya, Lucknow, and Agra, we believe great travel service feels unhurried, punctual, and deeply personal.
              </p>

              <ul className="mt-7 space-y-2.5 text-sm text-[#102C52]/85">
                {[
                  'Dedicated Varanasi planning desk accessible by phone & WhatsApp',
                  'Chauffeur-driven local, outstation, airport & railway station transfers',
                  'Tailored itineraries for senior travellers, NRIs, and corporate delegations',
                ].map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <CheckCircle2 className="h-4 w-4 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] border-b border-[#C8A65D] pb-1 hover:text-[#A8873F] transition-colors"
                >
                  Read Our Heritage Story
                  <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                </Link>
              </div>
            </div>

            <div className="lg:col-span-6">
              <MediaFrame
                src={MEDIA.spiritualAarti}
                alt="Evening Ganga Aarti ceremony illuminating stone riverfront steps in Varanasi"
                className="h-full min-h-[340px] w-full rounded-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. Core Services */}
      <section className="py-20 lg:py-24 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Our Capabilities"
            title="Comprehensive Travel & Mobility Services"
            description="Every journey—from a concise airport transfer to a week-long pilgrimage circuit—is planned with clarity and dependable ground coordination."
            action={
              <Link
                to="/services"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
              >
                View All 10 Services
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 border-t border-l border-[#102C52]/12 bg-white">
            {SERVICES.slice(0, 6).map((service) => (
              <div
                key={service.id}
                className="flex flex-col p-7 sm:p-8 border-r border-b border-[#102C52]/12 transition-colors hover:bg-[#F4F5F7]/60"
              >
                <span className="text-xs font-semibold tracking-[0.14em] text-[#C8A65D] tabular-nums">
                  {service.number}.
                </span>
                <h3 className="mt-3 font-display text-2xl font-semibold text-[#102C52]">
                  {service.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#102C52]/75 flex-1">
                  {service.shortDescription}
                </p>
                <Link
                  to={`/booking?service=${encodeURIComponent(service.defaultServiceType)}`}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#102C52] hover:text-[#A8873F] transition-colors w-fit"
                >
                  Enquire Now
                  <ArrowRight className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Featured Fleet */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Sample Vehicle Catalogue"
            title="Curated Classes for Every Group Size"
            description="Browse sample categories spanning economy sedans, executive SUVs, luxury saloons, and group coaches. Actual vehicle models and availability are confirmed on enquiry."
            action={
              <Link
                to="/fleet"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
              >
                Explore Full Fleet
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {featuredVehicles.map((vehicle) => (
              <VehicleCard key={vehicle.id} vehicle={vehicle} />
            ))}
          </div>
        </div>
      </section>

      {/* 5. Popular Tour Packages */}
      <section className="py-20 lg:py-24 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Curated Itineraries"
            title="Popular Tour Packages"
            description="Thoughtfully paced spiritual trails, Uttar Pradesh heritage routes, and fully customizable multi-city road journeys departing Varanasi."
            action={
              <Link
                to="/packages"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
              >
                View All Packages
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {featuredPackages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        </div>
      </section>

      {/* 6. Popular Destinations */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="North India Circuits"
            title="Sacred & Heritage Destinations"
            description="From Varanasi’s dawn riverfront to Ayodhya, Prayagraj, Bodh Gaya, and Agra—explore ten storied cities connected by our private road network."
            action={
              <Link
                to="/destinations"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
              >
                All 10 Destinations
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 gap-6">
            {featuredDestinations.map((dest) => (
              <DestinationCard key={dest.id} destination={dest} />
            ))}
          </div>
        </div>
      </section>

      {/* 7. Spiritual Tourism & Corporate Travel Diptych */}
      <section className="grid grid-cols-1 lg:grid-cols-2">
        <div className="relative min-h-[420px] flex items-end bg-[#0B1D35] overflow-hidden group">
          <MediaFrame
            src={MEDIA.ayodhyaTemple}
            alt="Carved sandstone temple complex in Uttar Pradesh at golden hour"
            className="absolute inset-0 h-full w-full group-hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/95 via-[#0B1D35]/55 to-transparent" />
          <div className="relative p-8 sm:p-12 lg:p-16 text-white max-w-xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C8A65D] mb-2">
              Pilgrimage Desk
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Spiritual Tourism & Sacred Circuits
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-white/80">
              Unhurried itineraries for Kashi, Ayodhya, Prayagraj, Sarnath, Bodh Gaya, and Chitrakoot—paced gently for families and senior citizens.
            </p>
            <Link
              to="/spiritual-tourism"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#C8A65D] hover:text-[#E2CB96] transition-colors"
            >
              Explore Spiritual Tours
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="relative min-h-[420px] flex items-end bg-[#102C52] overflow-hidden group">
          <MediaFrame
            src={MEDIA.luxurySedan}
            alt="Executive sedan parked outside a heritage hotel portico"
            className="absolute inset-0 h-full w-full group-hover:scale-105 transition-transform duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/95 via-[#0B1D35]/60 to-transparent" />
          <div className="relative p-8 sm:p-12 lg:p-16 text-white max-w-xl">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#C8A65D] mb-2">
              Executive Mobility
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold leading-tight">
              Corporate & Delegation Travel
            </h2>
            <p className="mt-3 text-sm sm:text-[15px] leading-relaxed text-white/80">
              Composed airport transfers, multi-vehicle conference logistics, and single-desk billing coordination for leadership visits in Varanasi.
            </p>
            <Link
              to="/corporate-travel"
              className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#C8A65D] hover:text-[#E2CB96] transition-colors"
            >
              View Corporate Solutions
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* 8. Why Choose Us */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Why Travel With TIC"
            title="Built on Trust, Local Knowledge & Clarity"
            align="center"
          />

          <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 border-t border-[#102C52]/12 pt-10">
            {WHY_CHOOSE_US.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="space-y-3">
                  <Icon className="h-6 w-6 text-[#C8A65D]" aria-hidden="true" />
                  <h3 className="font-display text-2xl font-semibold text-[#102C52]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#102C52]/75">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 9. Customer Testimonials */}
      <section className="pb-20 lg:pb-24 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="mb-8">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F] mb-2">
              Guest Reflections
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52]">
              Experiences Shared by Travellers
            </h2>
          </div>
          <TestimonialCarousel items={TESTIMONIALS} />
        </div>
      </section>

      {/* 10. Travel Gallery Preview */}
      <section className="py-20 lg:py-24 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Visual Journal"
            title="Moments Across Our Circuits"
            action={
              <Link
                to="/gallery"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F] transition-colors whitespace-nowrap"
              >
                Open Full Gallery
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            }
          />

          <div className="mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {GALLERY_ITEMS.map((item) => (
              <Link
                key={item.id}
                to="/gallery"
                className="group relative aspect-[4/3] overflow-hidden rounded-sm bg-[#0B1D35]"
              >
                <MediaFrame
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/85 via-transparent to-transparent opacity-90" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="text-[11px] font-medium tracking-wide text-[#C8A65D]">
                    {item.location}
                  </p>
                  <p className="font-display text-xl font-semibold leading-snug">
                    {item.title}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 11. Frequently Asked Questions */}
      <section className="py-20 lg:py-24 bg-white">
        <div className="mx-auto max-w-4xl px-5 sm:px-6 lg:px-8">
          <SectionHeader
            kicker="Helpful Information"
            title="Frequently Asked Questions"
            align="center"
            className="mb-12"
          />
          <Accordion
            items={FAQS.map((faq) => ({
              id: faq.id,
              title: faq.question,
              meta: faq.category,
              content: faq.answer,
            }))}
          />
        </div>
      </section>

      {/* 12. Contact CTA */}
      <ContactCtaBand />
    </div>
  );
}
