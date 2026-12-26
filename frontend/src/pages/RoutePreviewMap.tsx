import React from 'react';
import { Clock, ExternalLink, MapPin, Phone, Users } from 'lucide-react';
import type { Vehicle } from '../types/travel';
import { COMPANY } from '../data/company';
import { buildWhatsAppUrl, formatPhoneHref } from '../lib/utils';

export interface RoutePreviewMapProps {
  mode: 'local' | 'airport' | 'outstation' | 'tour';
  pickup: string;
  destination: string;
  date: string;
  pickupTime: string;
  passengers: number;
  localPackageLabel: string;
  selectedVehicle: Vehicle;
}

const GOOGLE_MAPS_API_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim() ?? '';

export function RoutePreviewMap({
  mode,
  pickup,
  destination,
  date,
  pickupTime,
  passengers,
  localPackageLabel,
  selectedVehicle,
}: RoutePreviewMapProps) {
  const origin = pickup.trim() || 'Varanasi, Uttar Pradesh, India';
  const drop = destination.trim();
  const route = drop.length > 0;
  const mapUrl = GOOGLE_MAPS_API_KEY && route
    ? `https://www.google.com/maps/embed/v1/directions?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(drop)}&mode=driving&region=IN&language=en`
    : '';
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}${drop ? `&destination=${encodeURIComponent(drop)}` : ''}&travelmode=driving`;
  const whatsappText = `Hello TIC, I would like to enquire about a ${mode} trip (${origin} to ${drop || 'destination to be confirmed'}) on ${date || 'a flexible date'} at ${pickupTime} for ${passengers} passengers in ${selectedVehicle.name}.`;

  return (
    <section className="overflow-hidden rounded-sm border border-[#102C52]/12 bg-white" aria-label="Google Maps route preview">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#102C52]/10 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#102C52]">
          <MapPin className="h-4 w-4 text-[#A8873F]" aria-hidden="true" />
          <span>Live Google Maps route</span>
        </div>
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C52] underline underline-offset-4">
          Open directions <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </header>
      <div className="relative h-[340px] bg-[#EEF1F5] sm:h-[420px]">
        {mapUrl ? (
          <iframe
            title={`Google Maps driving directions from ${origin} to ${drop}`}
            src={mapUrl}
            className="h-full w-full border-0"
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
            <MapPin className="h-8 w-8 text-[#A8873F]" aria-hidden="true" />
            <p className="max-w-sm text-sm font-semibold text-[#102C52]">
              {route ? 'Add the Google Maps API key to show the live route here.' : 'Enter a destination to preview your Google Maps route.'}
            </p>
            <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-sm bg-[#102C52] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0B1D35]">
              Open Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        )}
      </div>
      <div className="space-y-4 border-t border-[#102C52]/10 p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A8873F]">
            {mode === 'local' ? `Local trip · ${localPackageLabel}` : `${mode} trip`}
          </p>
          <p className="mt-1 break-words text-sm font-semibold text-[#0B1D35]">{origin} → {drop || 'Choose a destination'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#102C52]/65">
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {passengers} passengers · {selectedVehicle.name}</span>
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {pickupTime || 'Flexible'}{date ? ` · ${date}` : ''}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#102C52]/10 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#102C52]/80">
            {COMPANY.phones.slice(0, 2).map((phone) => <a key={phone} href={formatPhoneHref(phone)} className="inline-flex items-center gap-1.5 font-medium hover:text-[#A8873F]"><Phone className="h-3.5 w-3.5 text-[#C8A65D]" />{phone}</a>)}
          </div>
          <a href={buildWhatsAppUrl(COMPANY.primaryMobile, whatsappText)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#102C52] underline underline-offset-4 hover:text-[#A8873F]">Send on WhatsApp</a>
        </div>
      </div>
    </section>
  );
}
