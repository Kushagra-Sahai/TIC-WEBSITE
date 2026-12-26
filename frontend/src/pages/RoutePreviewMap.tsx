import { useEffect, useRef, useState } from 'react';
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

type LatLng = [number, number];
interface LeafletPolyline {
  addTo(map: LeafletMap): LeafletPolyline;
  remove(): void;
}
interface LeafletMap {
  setView(center: LatLng, zoom: number): LeafletMap;
  fitBounds(bounds: unknown, options?: { padding: LatLng }): void;
  remove(): void;
  invalidateSize(): void;
}
interface LeafletApi {
  map(element: HTMLElement, options?: { scrollWheelZoom?: boolean }): LeafletMap;
  tileLayer(url: string, options: { maxZoom: number; attribution: string }): { addTo(map: LeafletMap): void };
  polyline(points: LatLng[], options: { color: string; weight: number; opacity: number; lineCap: string; lineJoin: string; dashArray?: string }): LeafletPolyline;
  latLngBounds(points: LatLng[]): unknown;
}
declare global {
  interface Window { L?: LeafletApi }
}

interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
  route_coordinates: [number, number][];
}

const knownLocationPoints: Array<{ terms: string[]; point: LatLng }> = [
  { terms: ['varanasi airport', 'lal bahadur shastri international', '(vns)'], point: [25.4524, 82.8593] },
  { terms: ['varanasi cantt', 'varanasi junction', '(bsb)'], point: [25.3301, 82.9873] },
  { terms: ['banaras station', '(bsbs)'], point: [25.2862, 82.9591] },
  { terms: ['ddu junction', 'mughalsarai'], point: [25.2814, 83.1191] },
  { terms: ['varanasi hotel', 'varanasi residence', 'local sightseeing'], point: [25.3176, 83.006] },
  { terms: ['sarnath'], point: [25.3811, 83.0257] },
  { terms: ['ayodhya airport', 'ayodhya station', 'ayodhya'], point: [26.799, 82.204] },
  { terms: ['prayagraj airport', 'prayagraj station', 'prayagraj'], point: [25.4358, 81.8463] },
  { terms: ['lucknow airport', '(lko)'], point: [26.7606, 80.8893] },
  { terms: ['lucknow'], point: [26.8467, 80.9462] },
  { terms: ['bodh gaya'], point: [24.6951, 84.9913] },
  { terms: ['chitrakoot'], point: [25.2, 80.85] },
  { terms: ['agra'], point: [27.1767, 78.0081] },
  { terms: ['mathura', 'vrindavan'], point: [27.4924, 77.6737] },
];

function knownPoint(place: string): LatLng | null {
  const normalized = place.trim().toLowerCase();
  return knownLocationPoints.find(({ terms }) => terms.some((term) => normalized.includes(term)))?.point ?? null;
}

const LEAFLET_SCRIPT = 'tic-leaflet-script';
const LEAFLET_CSS = 'tic-leaflet-css';

function loadLeaflet(): Promise<LeafletApi> {
  if (window.L) return Promise.resolve(window.L);
  const existing = document.getElementById(LEAFLET_SCRIPT) as HTMLScriptElement | null;
  return new Promise((resolve, reject) => {
    const finish = () => window.L ? resolve(window.L) : reject(new Error('Map library did not load.'));
    if (existing) {
      existing.addEventListener('load', finish, { once: true });
      existing.addEventListener('error', () => reject(new Error('Map library did not load.')), { once: true });
      return;
    }
    if (!document.getElementById(LEAFLET_CSS)) {
      const css = document.createElement('link');
      css.id = LEAFLET_CSS;
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(css);
    }
    const script = document.createElement('script');
    script.id = LEAFLET_SCRIPT;
    script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    script.async = true;
    script.onload = finish;
    script.onerror = () => reject(new Error('Map library did not load.'));
    document.body.appendChild(script);
  });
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
  const [mapError, setMapError] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const routeLine = useRef<LeafletPolyline | null>(null);
  const origin = pickup.trim() || 'Varanasi, Uttar Pradesh, India';
  const drop = destination.trim();
  const fallbackStart = knownPoint(pickup);
  const fallbackEnd = knownPoint(destination);
  const fallbackPoints = fallbackStart && fallbackEnd ? [fallbackStart, fallbackEnd] : null;
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}${drop ? `&destination=${encodeURIComponent(drop)}` : ''}&travelmode=driving`;
  const whatsappText = `Hello TIC, I would like to enquire about a ${mode} trip (${origin} to ${drop || 'destination to be confirmed'}) on ${date || 'a flexible date'} at ${pickupTime} for ${passengers} passengers in ${selectedVehicle.name}.`;

  useEffect(() => {
    let cancelled = false;
    loadLeaflet().then((L) => {
      if (cancelled || !mapElement.current) return;
      const map = L.map(mapElement.current, { scrollWheelZoom: false }).setView([25.3176, 83.006], 12);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(map);
      mapInstance.current = map;
      setMapReady(true);
      window.setTimeout(() => map.invalidateSize(), 50);
    }).catch((error: unknown) => {
      if (!cancelled) setMapError(error instanceof Error ? error.message : 'Map could not be loaded.');
    });
    return () => {
      cancelled = true;
      routeLine.current?.remove();
      mapInstance.current?.remove();
      routeLine.current = null;
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    setEstimate(null);
    setRouteError('');
    if (pickup.trim().length < 2 || destination.trim().length < 2) return;
    const timer = window.setTimeout(() => { void calculateRoute(); }, 1500);
    return () => window.clearTimeout(timer);
  }, [pickup, destination]);

  useEffect(() => {
    const map = mapInstance.current;
    const L = window.L;
    if (!mapReady || !map || !L) return;
    routeLine.current?.remove();
    routeLine.current = null;
    const points = estimate?.route_coordinates?.length
      ? estimate.route_coordinates.map(([longitude, latitude]) => [latitude, longitude] as LatLng)
      : fallbackPoints;
    if (!points?.length) return;
    routeLine.current = L.polyline(points, {
      color: estimate ? '#0878D1' : '#B78B34',
      weight: estimate ? 7 : 5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
      ...(estimate ? {} : { dashArray: '8 8' }),
    }).addTo(map);
    map.fitBounds(L.latLngBounds(points), { padding: [28, 28] });
  }, [estimate, fallbackPoints, mapReady]);

  async function calculateRoute() {
    if (!pickup.trim() || !drop) {
      setRouteError('Enter both pickup and destination to calculate the route.');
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
      if (!response.ok) throw new Error(result.detail || 'Could not calculate this route. Please try again.');
      setEstimate(result as RouteEstimate);
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Could not calculate this route. Please try again.');
    } finally {
      setCalculating(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-sm border border-[#102C52]/12 bg-white" aria-label="OpenStreetMap route and distance calculator">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#102C52]/10 px-4 py-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#102C52]">
          <MapPin className="h-4 w-4 text-[#A8873F]" aria-hidden="true" />
          <span>OpenStreetMap · Varanasi</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a href={directionsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#102C52] underline underline-offset-4">
            Open directions <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>
      <div className="min-h-10 border-b border-[#102C52]/10 px-4 py-2 text-xs" aria-live="polite">
        {estimate ? <p className="font-semibold text-[#102C52]">Shortest road route: {estimate.distance_km} km · estimated drive: {estimate.duration_minutes} min</p> : routeError && fallbackPoints ? <p className="text-[#102C52]/70">Road route unavailable; dashed line shows the direct line between these places.</p> : routeError ? <p className="text-red-700">{routeError}</p> : calculating ? <p className="text-[#102C52]/60">Calculating shortest road route…</p> : fallbackPoints ? <p className="text-[#102C52]/60">Dashed line marks the places while the road route is calculated.</p> : <p className="text-[#102C52]/60">Distance and driving time calculate automatically when both locations are set.</p>}
      </div>
      <div className="relative h-[340px] bg-[#EEF1F5] sm:h-[420px]">
        <div ref={mapElement} className="absolute inset-0" role="img" aria-label={estimate ? `Calculated route, ${estimate.distance_km} kilometres` : 'OpenStreetMap centered on Varanasi'} />
        {mapError && <div className="absolute inset-0 grid place-items-center bg-[#EEF1F5] px-6 text-center text-sm text-[#102C52]">{mapError}</div>}
        {!mapReady && !mapError && <div className="absolute inset-0 grid place-items-center text-sm text-[#102C52]/60">Loading free map…</div>}
      </div>
      <div className="space-y-4 border-t border-[#102C52]/10 p-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A8873F]">{mode === 'local' ? `Local trip · ${localPackageLabel}` : `${mode} trip`}</p>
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
        <p className="text-[10px] text-[#102C52]/50">Route distance by <a href="https://openrouteservice.org/" target="_blank" rel="noopener noreferrer" className="underline">openrouteservice by HeiGIT</a> · Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>.</p>
      </div>
    </section>
  );
}
