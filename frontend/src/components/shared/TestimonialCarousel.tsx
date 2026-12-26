import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import type { Testimonial } from '../../types/travel';

export function TestimonialCarousel({ items }: { items: Testimonial[] }) {
  const [index, setIndex] = useState(0);

  const prev = () => setIndex((i) => (i === 0 ? items.length - 1 : i - 1));
  const next = () => setIndex((i) => (i === items.length - 1 ? 0 : i + 1));

  const current = items[index];

  return (
    <div className="border border-[#102C52]/12 bg-[#F4F5F7] rounded-sm p-8 sm:p-10 lg:p-12">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
        <div className="max-w-3xl">
          <div className="flex items-center gap-1 text-[#C8A65D] mb-5" aria-label={`Rated ${current.rating} out of 5`}>
            {Array.from({ length: current.rating }).map((_, idx) => (
              <Star key={idx} className="h-4 w-4 fill-current" aria-hidden="true" />
            ))}
            <span className="ml-2 text-xs font-medium text-[#102C52]/65">
              Sample Guest Review <span aria-hidden="true">·</span> {current.journey}
            </span>
          </div>

          <blockquote className="font-display text-2xl sm:text-3xl font-medium leading-snug text-[#102C52]">
            “{current.quote}”
          </blockquote>

          <div className="mt-6 text-sm">
            <p className="font-semibold text-[#102C52]">{current.name}</p>
            <p className="text-[#102C52]/65">
              {current.role} <span aria-hidden="true">·</span> {current.city}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="text-xs font-medium text-[#102C52]/60 tabular-nums mr-2">
            0{index + 1} / 0{items.length}
          </span>
          <button
            type="button"
            onClick={prev}
            aria-label="Previous testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#102C52]/20 bg-white text-[#102C52] hover:border-[#102C52] hover:bg-[#102C52] hover:text-white transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={next}
            aria-label="Next testimonial"
            className="flex h-11 w-11 items-center justify-center rounded-sm border border-[#102C52]/20 bg-white text-[#102C52] hover:border-[#102C52] hover:bg-[#102C52] hover:text-white transition-colors cursor-pointer"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </div>
  );
}
