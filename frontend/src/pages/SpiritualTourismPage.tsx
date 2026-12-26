import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { TOUR_PACKAGES } from '../data/packages';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { PackageCard } from '../components/shared/PackageCard';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function SpiritualTourismPage() {
  useSeo(
    'Spiritual Tourism & Pilgrimage Circuits',
    'Curated pilgrimage tours across Varanasi, Ayodhya, Prayagraj, Sarnath, Bodh Gaya, and Chitrakoot with senior-friendly pacing.'
  );

  const spiritualPackages = TOUR_PACKAGES.filter((p) =>
    ['Varanasi Tours', 'Ayodhya Tours', 'Prayagraj Tours', 'Spiritual Tourism'].includes(p.category)
  );

  return (
    <div>
      <PageHero
        title="Spiritual Tourism & Sacred Journeys"
        subtitle="Unhurried pilgrimage itineraries across Kashi, Ayodhya, Prayagraj, Sarnath, Bodh Gaya, and Chitrakoot—thoughtfully paced for every generation."
        breadcrumb="Spiritual Tourism"
        image={MEDIA.spiritualAarti}
      />

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 space-y-5 flex flex-col justify-center">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F]">
              Sacred North India
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52] leading-tight">
              Pilgrimage Travel Designed With Calmness and Respect
            </h2>
            <p className="text-[15px] leading-relaxed text-[#102C52]/75">
              Sacred journeys deserve unhurried mornings, practical darshan sequencing, and chauffeurs who understand local temple timings and crowd patterns. Over 25+ years in Varanasi, Travel Info Centre has supported thousands of family yatras, senior citizen visits, and international Buddhist circuits.
            </p>
            <ul className="space-y-2.5 pt-2 text-sm text-[#102C52]/85">
              {[
                'Senior-friendly pacing with midday rest and shorter driving legs',
                'Closest-accessible drop guidance around pedestrian temple corridors',
                'Integrated planning for sunrise boats, Ganga Aarti, and Saryu Aarti',
                'Multi-state coordination extending into Bodh Gaya and Chitrakoot',
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-4 w-4 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <div className="pt-3">
              <Link
                to="/booking?service=Pilgrimage%20Tour"
                className="inline-flex items-center gap-2 rounded-sm bg-[#102C52] px-6 py-3 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors"
              >
                Plan a Custom Yatra
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaFrame
              src={MEDIA.ayodhyaTemple}
              alt="Golden hour sandstone temple complex in Uttar Pradesh"
              className="h-full min-h-[360px] rounded-sm"
            />
          </div>
        </div>
      </section>

      <section className="py-20 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52] mb-10">
            Featured Pilgrimage Itineraries
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {spiritualPackages.map((pkg) => (
              <PackageCard key={pkg.id} pkg={pkg} />
            ))}
          </div>
        </div>
      </section>

      <ContactCtaBand
        title="Travelling With Senior Family Members or a Large Yatra Group?"
        description="Tell us your arrival city and preferred darshan pace so we can recommend the right vehicle and comfortable overnight halts."
      />
    </div>
  );
}
