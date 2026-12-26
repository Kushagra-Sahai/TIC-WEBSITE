import { useEffect, useState } from 'react';
import { Clock, ExternalLink, MapPin, Phone, Users } from 'lucide-react';
import type { Vehicle } from '../types/travel';
import { COMPANY } from '../data/company';
import { apiUrl } from '../lib/api';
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

const VARANASI_MAP_URL = 'https://www.openstreetmap.org/export/embed.html?bbox=82.92%2C25.22%2C83.12%2C25.40&layer=mapnik';

interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
}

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
  const [estimate, setEstimate] = useState<RouteEstimate | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [routeError, setRouteError] = useState('');
  const origin = pickup.trim() || 'Varanasi, Uttar Pradesh, India';
  const drop = destination.trim();
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}${drop ? `&destination=${encodeURIComponent(drop)}` : ''}&travelmode=driving`;
  const whatsappText = `Hello TIC, I would like to enquire about a ${mode} trip (${origin} to ${drop || 'destination to be confirmed'}) on ${date || 'a flexible date'} at ${pickupTime} for ${passengers} passengers in ${selectedVehicle.name}.`;

  useEffect(() => {
    setEstimate(null);
    setRouteError('');
  }, [pickup, destination]);

  async function calculateRoute() {
    if (!pickup.trim() || !drop) {
      setRouteError('Enter both pickup and destination to calculate the road distance.');
      return;
    }
    setCalculating(true);
    setRouteError('');
    setEstimate(null);
    try {
      const response = await fetch(apiUrl('/routes/preview'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pickup: pickup.trim(), destination: drop }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Could not calculate this route. Please try Open directions.');
      setEstimate(result as RouteEstimate);
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Could not calculate this route. Please try Open directions.');
    } finally {
      setCalculating(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-sm border border-[#102C52]/12 bg-white" aria-label="OpenStreetMap preview and route distance calculator">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#102C52]/10 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#102C52]">
          <MapPin className="h-4 w-4 text-[#A8873F]" aria-hidden="true" />
          <span>OpenStreetMap · Varanasi</span>
        </div>
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C52] underline underline-offset-4">
          Open directions <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </header>
      <div className="relative h-[340px] bg-[#EEF1F5] sm:h-[420px]">
        <iframe
          title="Interactive OpenStreetMap view of Varanasi"
          src={VARANASI_MAP_URL}
          className="h-full w-full border-0"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          allowFullScreen
        />
      </div>
      <div className="space-y-4 border-t border-[#102C52]/10 p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A8873F]">
            {mode === 'local' ? `Local trip · ${localPackageLabel}` : `${mode} trip`}
          </p>
          <p className="mt-1 break-words text-sm font-semibold text-[#0B1D35]">{origin} → {drop || 'Choose a destination'}</p>
          <p className="mt-1 text-[11px] text-[#102C52]/55">The map shows Varanasi. Calculate the estimated road distance and driving time for your entered locations.</p>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button type="button" onClick={calculateRoute} disabled={calculating} className="rounded-sm bg-[#102C52] px-4 py-2 text-xs font-semibold text-white disabled:cursor-wait disabled:opacity-60">
              {calculating ? 'Calculating route…' : 'Calculate distance'}
            </button>
            {estimate && <p className="text-sm font-semibold text-[#102C52]" role="status">Estimated road distance: {estimate.distance_km} km · about {estimate.duration_minutes} min driving</p>}
          </div>
          {routeError && <p className="mt-2 text-xs text-red-700" role="alert">{routeError}</p>}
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
        <p className="text-[10px] text-[#102C52]/50">© <a href="https://openrouteservice.org/" target="_blank" rel="noopener noreferrer" className="underline">openrouteservice by HeiGIT</a> · Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>.</p>
      </div>
    </section>
  );
}
