import React from 'react';
import { Link } from 'react-router-dom';
import { Mail, MapPin, Phone } from 'lucide-react';
import { COMPANY } from '../../data/company';
import { buildWhatsAppUrl, formatPhoneHref } from '../../lib/utils';
import { TicLogo } from '../shared/TicLogo';

export function Footer() {
  return (
    <footer className="bg-[#0B1D35] text-white border-t border-white/10">
      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 gap-12 md:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-5">
            <Link
              to="/"
              className="inline-flex items-center gap-3.5 font-display text-2xl font-semibold tracking-[0.06em] text-white"
            >
              <TicLogo className="h-14 w-14" variant="badge" />
              <span>{COMPANY.name}</span>
            </Link>
            <p className="text-sm leading-relaxed text-[#C8A65D] max-w-xs">
              {COMPANY.tagline}
            </p>
            <p className="text-sm leading-relaxed text-white/70 max-w-sm">
              Serving pilgrims, families, and corporate delegations across Varanasi, Ayodhya, Prayagraj, and North India with dedicated chauffeurs and calm, reliable planning.
            </p>
            <div className="space-y-2.5 pt-2 text-sm text-white/85">
              <div className="flex items-start gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-[#C8A65D] mt-0.5" />
                <span>{COMPANY.location}</span>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#C8A65D] mt-0.5" />
                <div className="flex flex-wrap gap-x-3 gap-y-1 tabular-nums">
                  {COMPANY.phones.map((ph) => (
                    <a
                      key={ph}
                      href={formatPhoneHref(ph)}
                      className="hover:text-[#C8A65D] transition-colors"
                    >
                      {ph}
                    </a>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#C8A65D]" />
                <a
                  href={`mailto:${COMPANY.email}`}
                  className="hover:text-[#C8A65D] transition-colors"
                >
                  {COMPANY.email}
                </a>
              </div>
            </div>
          </div>

          {/* Link Columns */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-[#C8A65D]">
              Services
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              {COMPANY.footerLinks.services.map((link) => (
                <li key={link.path}>
                  <Link to={link.path} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-[#C8A65D]">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              {COMPANY.footerLinks.explore.map((link) => (
                <li key={link.path}>
                  <Link to={link.path} className="hover:text-white transition-colors">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-sans text-xs font-semibold tracking-[0.14em] text-[#C8A65D]">
              Company & Legal
            </h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              {COMPANY.footerLinks.company.map((link) => (
                <li key={link.path}>
                  {'external' in link && link.external ? (
                    <a href={link.path} className="hover:text-white transition-colors">
                      {link.label}
                    </a>
                  ) : (
                    <Link to={link.path} className="hover:text-white transition-colors">
                      {link.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
            <div className="pt-3">
              <a
                href={buildWhatsAppUrl(COMPANY.primaryMobile, COMPANY.whatsappMessage)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center rounded-sm border border-[#C8A65D]/60 px-4 py-2 text-xs font-semibold tracking-wide text-[#C8A65D] hover:bg-[#C8A65D] hover:text-[#0B1D35] transition-colors whitespace-nowrap"
              >
                Message on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="mt-14 flex flex-col gap-3 border-t border-white/10 pt-8 text-xs text-white/55 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} Travel Info Centre (TIC), Varanasi. All rights reserved.</p>
          <p>
            Fleet entries and tariff examples are indicative; enquiries are saved on our self-hosted system and bookings are confirmed by our team.
          </p>
        </div>
      </div>
    </footer>
  );
}
