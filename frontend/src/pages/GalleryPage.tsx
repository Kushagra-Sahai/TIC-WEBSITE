import React, { useState } from 'react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { GALLERY_ITEMS } from '../data/editorial';
import type { GalleryItem } from '../types/travel';
import { cn } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { Modal } from '../components/ui/modal';
import { ContactCtaBand } from '../components/shared/ContactCtaBand';

const CATEGORIES: ('All' | GalleryItem['category'])[] = [
  'All',
  'Ghats & Heritage',
  'Temples & Pilgrimage',
  'Fleet & Comfort',
  'North India Circuits',
];

export function GalleryPage() {
  useSeo(
    'Travel Gallery',
    'Browse photographs of Varanasi riverfront ghats, evening Ganga Aarti, temple architecture, Agra, and executive touring vehicles.'
  );

  const [category, setCategory] = useState<'All' | GalleryItem['category']>('All');
  const [active, setActive] = useState<GalleryItem | null>(null);

  const items = category === 'All' ? GALLERY_ITEMS : GALLERY_ITEMS.filter((i) => i.category === category);

  return (
    <div>
      <PageHero
        title="Travel Gallery"
        subtitle="Glimpses of sacred ghats, timeless temple courtyards, heritage horizons, and executive touring comfort."
        breadcrumb="Gallery"
        image={MEDIA.spiritualAarti}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2 border-b border-[#102C52]/12 pb-8" role="group" aria-label="Filter gallery">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={cn(
                  'px-4 py-2 text-xs font-semibold rounded-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer border',
                  category === cat
                    ? 'bg-[#102C52] text-white border-[#102C52]'
                    : 'bg-[#F4F5F7] text-[#102C52]/80 border-transparent hover:border-[#102C52]/25'
                )}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActive(item)}
                className="group relative aspect-[4/3] overflow-hidden rounded-sm bg-[#0B1D35] text-left cursor-pointer"
              >
                <MediaFrame
                  src={item.image}
                  alt={item.title}
                  className="h-full w-full group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35]/90 via-transparent to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5 text-white">
                  <p className="text-[11px] font-medium text-[#C8A65D]">{item.location}</p>
                  <p className="font-display text-xl font-semibold leading-snug">{item.title}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      <Modal open={Boolean(active)} onClose={() => setActive(null)} title={active?.title ?? ''}>
        {active && (
          <div className="space-y-4">
            <MediaFrame src={active.image} alt={active.title} className="aspect-[16/10] w-full rounded-sm" />
            <p className="text-xs font-medium text-[#A8873F]">
              {active.category} · {active.location}
            </p>
            <p className="text-sm text-[#102C52]/80 leading-relaxed">{active.caption}</p>
          </div>
        )}
      </Modal>

      <ContactCtaBand />
    </div>
  );
}
