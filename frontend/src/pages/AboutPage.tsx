import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { COMPANY } from '../data/company';
import { MEDIA } from '../data/media';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';
import { TicLogo } from '../components/shared/TicLogo';

export function AboutPage() {
  useSeo(
    'About Us',
    'Discover the 25+ year legacy of Travel Info Centre (TIC), Varanasi — trusted ground travel coordination for pilgrims, families, and corporate guests.'
  );

  return (
    <div>
      <PageHero
        title="25+ Years of Trusted Travel Service in Varanasi"
        subtitle="Guided by local familiarity, transparent communication, and genuine hospitality across Uttar Pradesh and North India."
        breadcrumb="About Us"
        image={MEDIA.heroVaranasi}
      />

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 space-y-5">
            <div className="flex items-center gap-4 pb-2">
              <TicLogo className="h-16 w-16" variant="navy" />
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F]">
                  Our Legacy
                </p>
                <p className="text-sm font-medium text-[#102C52]/75">
                  Travel Info Centre · Varanasi
                </p>
              </div>
            </div>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52] leading-tight">
              A Dedicated Varanasi Desk Built Around Calm, Honest Coordination
            </h2>
            <p className="text-[15px] leading-relaxed text-[#102C52]/75">
              Founded in Varanasi, Travel Info Centre (TIC) grew from a simple commitment: every visitor arriving along the Ganges—whether for ancestral prayers, family holidays, or corporate leadership visits—deserves courteous, dependable road transportation.
            </p>
            <p className="text-[15px] leading-relaxed text-[#102C52]/75">
              Over more than 25 years, road networks connecting Varanasi to Ayodhya, Prayagraj, Lucknow, Bodh Gaya, and Agra have transformed dramatically. Through every season and festival cycle, our focus has remained steady: punctual arrivals, well-briefed chauffeurs, realistic drive times, and clear human communication.
            </p>

            <div className="grid grid-cols-2 gap-6 border-t border-[#102C52]/12 pt-6 mt-6">
              {COMPANY.stats.map((s) => (
                <div key={s.label}>
                  <p className="font-display text-3xl font-semibold text-[#102C52] tabular-nums">
                    {s.value}
                  </p>
                  <p className="text-xs font-semibold text-[#102C52] mt-1">{s.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaFrame
              src={MEDIA.spiritualAarti}
              alt="Twilight Ganga Aarti along Varanasi riverfront"
              className="h-full min-h-[360px] rounded-sm"
            />
          </div>
        </div>
      </section>

      <section className="py-20 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52] text-center">
            Principles Guiding Every Journey
          </h2>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-8">
            {[
              {
                number: '01.',
                title: 'Respect for Time & Tradition',
                body: 'Sunrise boat timings, temple darshan slots, flight windows, and senior rest breaks are all factored into realistic daily schedules.',
              },
              {
                number: '02.',
                title: 'Clear Enquiry-First Planning',
                body: 'Rather than hidden fees or automated guesswork, we review passenger counts, luggage, and route details directly before sharing your quote.',
              },
              {
                number: '03.',
                title: 'Courteous Chauffeur Standards',
                body: 'Travellers appreciate calm driving, local route literacy, and respectful assistance from terminal pickup through final drop-off.',
              },
            ].map((item) => (
              <div key={item.number} className="bg-white border border-[#102C52]/12 p-8 rounded-sm">
                <span className="text-xs font-semibold tracking-[0.14em] text-[#C8A65D] tabular-nums">
                  {item.number}
                </span>
                <h3 className="mt-3 font-display text-2xl font-semibold text-[#102C52]">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#102C52]/75">{item.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 border-t border-[#102C52]/12 pt-10 flex flex-wrap items-center justify-between gap-6">
            <div className="flex flex-wrap gap-6 text-sm text-[#102C52]/80">
              {['Varanasi Local Experts', 'All Major UP & Bihar Circuits', 'Direct Phone & WhatsApp Desk'].map((t) => (
                <span key={t} className="inline-flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                  {t}
                </span>
              ))}
            </div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#102C52] hover:text-[#A8873F]"
            >
              Connect With Our Office
              <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <ContactCtaBand />
    </div>
  );
}
