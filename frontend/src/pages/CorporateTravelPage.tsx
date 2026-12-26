import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Building2, Clock, FileText, Users } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

export function CorporateTravelPage() {
  useSeo(
    'Corporate Travel & Delegation Mobility',
    'Executive sedans, airport transfers, conference shuttles, and corporate ground transportation coordinated from Varanasi.'
  );

  const pillars = [
    {
      icon: Building2,
      title: 'Executive & Leadership Visits',
      desc: 'Discreet, spotless sample sedan and luxury saloon classes for CXOs, visiting partners, and diplomatic guests.',
    },
    {
      icon: Users,
      title: 'Conferences & Delegations',
      desc: 'Synchronised multi-vehicle convoys, tempo travellers, and coaches for academic summits, trade meets, and offsites.',
    },
    {
      icon: Clock,
      title: 'Flight & Rail Punctuality',
      desc: 'Dedicated scheduling desk tracking VNS Airport and key rail hubs so visiting teams wait zero extra minutes.',
    },
    {
      icon: FileText,
      title: 'Single-Desk Coordination',
      desc: 'Clear itinerary manifests and structured corporate billing options coordinated through one Varanasi contact.',
    },
  ];

  return (
    <div>
      <PageHero
        title="Corporate Travel & Executive Mobility"
        subtitle="Reliable chauffeur-driven ground transportation for leadership visits, corporate teams, conferences, and institutional delegations in Varanasi."
        breadcrumb="Corporate Travel"
        image={MEDIA.luxurySedan}
      />

      <section className="py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center space-y-5">
            <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F]">
              Business Mobility Partner
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52] leading-tight">
              Composed Presentation From Terminal Pickup to Final Drop
            </h2>
            <p className="text-[15px] leading-relaxed text-[#102C52]/75">
              When visiting executives, faculty, or international delegates arrive in Varanasi, their ground journey reflects directly on your organisation. Travel Info Centre pairs decades of local routing expertise with structured desk coordination to keep complex multi-car schedules seamless.
            </p>
            <div className="pt-2 flex flex-wrap gap-4">
              <Link
                to="/booking?service=Corporate%20Transportation"
                className="inline-flex items-center gap-2 rounded-sm bg-[#102C52] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors"
              >
                Request Corporate Proposal
                <ArrowRight className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              </Link>
              <Link
                to="/hotel-enquiries"
                className="inline-flex items-center gap-2 rounded-sm border border-[#102C52]/25 px-6 py-3.5 text-sm font-medium text-[#102C52] hover:border-[#102C52] transition-colors"
              >
                Hotel Coordination
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <MediaFrame
              src={MEDIA.luxurySedan}
              alt="Executive saloon parked outside a heritage hotel portico"
              className="h-full min-h-[340px] rounded-sm"
            />
          </div>
        </div>
      </section>

      <section className="py-20 bg-[#F4F5F7]">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {pillars.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="bg-white border border-[#102C52]/12 p-7 rounded-sm space-y-3">
                  <Icon className="h-6 w-6 text-[#C8A65D]" aria-hidden="true" />
                  <h3 className="font-display text-2xl font-semibold text-[#102C52]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#102C52]/75">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <ContactCtaBand
        title="Organising a Conference, Summit, or Delegation Visit?"
        description="Share your arrival manifest and vehicle counts with our Varanasi corporate desk for a coordinated quotation."
      />
    </div>
  );
}
