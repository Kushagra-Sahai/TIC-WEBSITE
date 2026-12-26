import React from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { MediaFrame } from './MediaFrame';

interface PageHeroProps {
  title: string;
  subtitle: string;
  breadcrumb: string;
  image?: string;
  parentLink?: { label: string; path: string };
}

export function PageHero({ title, subtitle, breadcrumb, image, parentLink }: PageHeroProps) {
  return (
    <section className="relative bg-[#0B1D35] pt-28 pb-16 lg:pt-36 lg:pb-20 overflow-hidden">
      {image && (
        <>
          <MediaFrame
            src={image}
            alt={title}
            priority
            className="absolute inset-0 h-full w-full opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B1D35] via-[#0B1D35]/75 to-[#0B1D35]/60" />
        </>
      )}
      <div className="relative mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs font-medium text-white/70">
          <Link to="/" className="hover:text-[#C8A65D] transition-colors">
            Home
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
          {parentLink && (
            <>
              <Link to={parentLink.path} className="hover:text-[#C8A65D] transition-colors">
                {parentLink.label}
              </Link>
              <ChevronRight className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
            </>
          )}
          <span className="text-[#C8A65D]">{breadcrumb}</span>
        </nav>

        <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-semibold leading-[1.08] tracking-tight text-white max-w-3xl">
          {title}
        </h1>
        <p className="mt-4 text-base md:text-lg leading-relaxed text-white/80 max-w-2xl">
          {subtitle}
        </p>
      </div>
    </section>
  );
}
