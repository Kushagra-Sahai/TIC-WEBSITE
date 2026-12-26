import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Clock, Crosshair, ExternalLink, MapPin, Phone, Plus, Route, Trash2, Users } from 'lucide-react';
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
  onPickupChange?: (value: string) => void;
  onDestinationChange?: (value: string) => void;
  onRouteEstimate?: (value: (Pick<RouteEstimate, 'distance_km' | 'duration_minutes' | 'provider'> & { stops: string[] }) | null) => void;
}

type LatLng = [number, number];
interface LeafletPolyline {
  addTo(map: LeafletMap): LeafletPolyline;
  remove(): void;
}
interface LeafletMarker { addTo(map: LeafletMap): LeafletMarker; bindPopup(text: string): LeafletMarker; remove(): void }
interface LeafletMap {
  setView(center: LatLng, zoom: number): LeafletMap;
  fitBounds(bounds: unknown, options?: { padding: LatLng }): void;
  remove(): void;
  invalidateSize(): void;
  on(event: 'click', callback: (event: { latlng: { lat: number; lng: number } }) => void): LeafletMap;
  off(event: 'click', callback: (event: { latlng: { lat: number; lng: number } }) => void): LeafletMap;
}
interface LeafletApi {
  map(element: HTMLElement, options?: { scrollWheelZoom?: boolean }): LeafletMap;
  tileLayer(url: string, options: { maxZoom: number; attribution: string }): { addTo(map: LeafletMap): void };
  polyline(points: LatLng[], options: { color: string; weight: number; opacity: number; lineCap: string; lineJoin: string }): LeafletPolyline;
  marker(point: LatLng): LeafletMarker;
  latLngBounds(points: LatLng[]): unknown;
}
declare global {
  interface Window { L?: LeafletApi }
}

interface RouteEstimate {
  distance_km: number;
  duration_minutes: number;
  route_coordinates: [number, number][];
  alternatives?: { distance_km: number; duration_minutes: number; route_coordinates: [number, number][] }[];
  provider?: string;
  instructions?: { text: string; distance_m: number; duration_s: number }[];
}

interface SearchResult { latitude: number; longitude: number; address: string }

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
  onPickupChange,
  onDestinationChange,
  onRouteEstimate,
}: RoutePreviewMapProps) {
  const [estimate, setEstimate] = useState<RouteEstimate | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [mapError, setMapError] = useState('');
  const [mapReady, setMapReady] = useState(false);
  const [selecting, setSelecting] = useState<'pickup' | 'destination'>('pickup');
  const [searchText, setSearchText] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [stopText, setStopText] = useState('');
  const [stops, setStops] = useState<string[]>([]);
  const [mapActionError, setMapActionError] = useState('');
  const [routePaused, setRoutePaused] = useState(false);
  const mapElement = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<LeafletMap | null>(null);
  const routeLine = useRef<LeafletPolyline | null>(null);
  const alternativeLines = useRef<LeafletPolyline[]>([]);
  const markers = useRef<LeafletMarker[]>([]);
  const origin = pickup.trim() || 'Varanasi, Uttar Pradesh, India';
  const drop = destination.trim();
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
      alternativeLines.current.forEach((line) => line.remove());
      markers.current.forEach((marker) => marker.remove());
      mapInstance.current?.remove();
      routeLine.current = null;
      mapInstance.current = null;
    };
  }, []);

  useEffect(() => {
    setRoutePaused(false);
  }, [pickup, destination]);

  useEffect(() => {
    setEstimate(null);
    onRouteEstimate?.(null);
    setRouteError('');
    if (routePaused || pickup.trim().length < 2 || destination.trim().length < 2) return;
    const timer = window.setTimeout(() => { void calculateRoute(); }, 1500);
    return () => window.clearTimeout(timer);
  }, [pickup, destination, stops, routePaused]);

  useEffect(() => {
    const map = mapInstance.current;
    const L = window.L;
    if (!mapReady || !map || !L) return;
    routeLine.current?.remove();
    alternativeLines.current.forEach((line) => line.remove());
    markers.current.forEach((marker) => marker.remove());
    routeLine.current = null;
    alternativeLines.current = [];
    markers.current = [];
    if (!estimate?.route_coordinates?.length) return;
    const points = estimate.route_coordinates.map(([longitude, latitude]) => [latitude, longitude] as LatLng);
    routeLine.current = L.polyline(points, { color: '#0878D1', weight: 7, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(map);
    alternativeLines.current = (estimate.alternatives ?? []).map((alternative) => L.polyline(alternative.route_coordinates.map(([longitude, latitude]) => [latitude, longitude] as LatLng), { color: '#C8A65D', weight: 4, opacity: 0.75, lineCap: 'round', lineJoin: 'round' }).addTo(map));
    markers.current = [L.marker(points[0]).bindPopup('Pickup').addTo(map), L.marker(points[points.length - 1]).bindPopup('Destination').addTo(map)];
    map.fitBounds(L.latLngBounds(points), { padding: [28, 28] });
  }, [estimate, mapReady]);

  async function calculateRoute() {
    if (!pickup.trim() || !drop) {
      setRouteError('Enter both pickup and destination to calculate the route.');
      return;
    }
    setCalculating(true);
    setRouteError('');
    setEstimate(null);
    try {
      const response = await fetch(apiUrl('/api/v1/maps/routes/preview'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pickup: pickup.trim(), destination: drop, stops }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Could not calculate this route. Please try again.');
      setEstimate(result as RouteEstimate);
      onRouteEstimate?.({ ...(result as RouteEstimate), stops });
    } catch (error) {
      setRouteError(error instanceof Error ? error.message : 'Could not calculate this route. Please try again.');
    } finally {
      setCalculating(false);
    }
  }

  useEffect(() => {
    const map = mapInstance.current;
    if (!mapReady || !map) return;
    const choose = (event: { latlng: { lat: number; lng: number } }) => { void chooseCoordinate(event.latlng.lat, event.latlng.lng); };
    map.on('click', choose);
    return () => { map.off('click', choose); };
  }, [mapReady, selecting, pickup, destination]);

  async function searchPlaces(event: FormEvent) {
    event.preventDefault();
    if (searchText.trim().length < 3) return;
    setMapActionError('');
    try {
      const response = await fetch(apiUrl(`/api/v1/maps/search?query=${encodeURIComponent(searchText.trim())}&limit=5`));
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.detail || 'Location search is unavailable.');
      setSearchResults(Array.isArray(result.items) ? result.items : []);
      if (!result.items?.length) setMapActionError('No matching locations were found.');
    } catch (error) { setMapActionError(error instanceof Error ? error.message : 'Location search is unavailable.'); }
  }

  function choosePlace(place: SearchResult) {
    setRoutePaused(false);
    if (selecting === 'pickup') onPickupChange?.(place.address);
    else onDestinationChange?.(place.address);
    setSearchResults([]);
    setSearchText('');
    mapInstance.current?.setView([place.latitude, place.longitude], 15);
  }

  async function chooseCoordinate(latitude: number, longitude: number) {
    setRoutePaused(false);
    setMapActionError('');
    try {
      const response = await fetch(apiUrl(`/api/v1/maps/reverse-geocode?latitude=${latitude}&longitude=${longitude}`));
      const result = await response.json().catch(() => ({}));
      if (!response.ok || !result.address) throw new Error('Could not look up that map point.');
      if (selecting === 'pickup') onPickupChange?.(result.address);
      else onDestinationChange?.(result.address);
    } catch (error) { setMapActionError(error instanceof Error ? error.message : 'Could not look up that map point.'); }
  }

  function useCurrentLocation() {
    setMapActionError('');
    if (!navigator.geolocation) { setMapActionError('This browser does not provide location access.'); return; }
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      mapInstance.current?.setView([coords.latitude, coords.longitude], 16);
      void chooseCoordinate(coords.latitude, coords.longitude);
    }, () => setMapActionError('Location permission was denied or unavailable.'), { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  function addStop(event: FormEvent) {
    event.preventDefault();
    const value = stopText.trim();
    if (value && stops.length < 10) { setStops((current) => [...current, value]); setStopText(''); }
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
        {estimate ? <p className="font-semibold text-[#102C52]">Shortest road route: {estimate.distance_km} km · estimated drive: {estimate.duration_minutes} min</p> : routeError ? <p className="text-red-700">{routeError}</p> : calculating ? <p className="text-[#102C52]/60">Calculating shortest road route…</p> : <p className="text-[#102C52]/60">Calculating the road route between these locations automatically.</p>}
      </div>
      <div className="relative h-[340px] bg-[#EEF1F5] sm:h-[420px]">
        <div ref={mapElement} className="absolute inset-0" role="img" aria-label={estimate ? `Calculated route, ${estimate.distance_km} kilometres` : 'OpenStreetMap centered on Varanasi'} />
        {mapError && <div className="absolute inset-0 grid place-items-center bg-[#EEF1F5] px-6 text-center text-sm text-[#102C52]">{mapError}</div>}
        {!mapReady && !mapError && <div className="absolute inset-0 grid place-items-center text-sm text-[#102C52]/60">Loading free map…</div>}
        {mapReady && <div className="absolute left-3 right-3 top-3 z-[500] flex flex-wrap items-start gap-2 sm:right-auto sm:max-w-[390px]">
          <form onSubmit={searchPlaces} className="flex min-w-0 flex-1 gap-1 rounded bg-white p-1.5 shadow-lg sm:min-w-[300px]">
            <input aria-label="Search map locations" className="min-w-0 flex-1 px-2 py-1.5 text-xs text-[#0B1D35] outline-none" placeholder={`Search ${selecting} address`} value={searchText} onChange={(event) => setSearchText(event.target.value)} />
            <button type="submit" className="rounded bg-[#102C52] px-3 py-1.5 text-xs font-semibold text-white">Search</button>
          </form>
          <div className="flex gap-1 rounded bg-white p-1 shadow-lg">
            <button type="button" onClick={() => setSelecting('pickup')} className={`rounded px-2 py-1.5 text-xs ${selecting === 'pickup' ? 'bg-[#102C52] text-white' : 'text-[#102C52]'}`}>Pickup</button>
            <button type="button" onClick={() => setSelecting('destination')} className={`rounded px-2 py-1.5 text-xs ${selecting === 'destination' ? 'bg-[#102C52] text-white' : 'text-[#102C52]'}`}>Drop-off</button>
            <button type="button" onClick={useCurrentLocation} aria-label="Use current location" title="Use current location" className="rounded px-2 py-1.5 text-[#102C52]"><Crosshair className="h-4 w-4" /></button>
          </div>
          {!!searchResults.length && <div className="basis-full overflow-hidden rounded bg-white shadow-lg">{searchResults.map((place) => <button key={`${place.latitude}:${place.longitude}:${place.address}`} type="button" onClick={() => choosePlace(place)} className="block w-full border-b border-slate-100 px-3 py-2 text-left text-xs text-[#102C52] hover:bg-slate-50">{place.address}</button>)}</div>}
        </div>}
      </div>
      <div className="space-y-4 border-t border-[#102C52]/10 p-5">
        {mapActionError && <p role="status" className="text-xs text-red-700">{mapActionError}</p>}
        <form onSubmit={addStop} className="flex gap-2">
          <input aria-label="Add route stop" value={stopText} onChange={(event) => setStopText(event.target.value)} className="min-w-0 flex-1 rounded border border-[#102C52]/20 px-3 py-2 text-xs" placeholder="Add an intermediate stop" />
          <button type="submit" className="inline-flex items-center gap-1 rounded border border-[#102C52]/20 px-3 py-2 text-xs font-semibold text-[#102C52]"><Plus className="h-3.5 w-3.5" /> Add stop</button>
          <button type="button" onClick={() => { setStops([]); setRoutePaused(true); setRouteError(''); setEstimate(null); }} aria-label="Clear route and stops" className="rounded border border-[#102C52]/20 px-3 text-[#102C52]"><Trash2 className="h-3.5 w-3.5" /></button>
        </form>
        {!!stops.length && <ol className="flex flex-wrap gap-2 text-xs text-[#102C52]/75">{stops.map((stop, index) => <li key={`${stop}-${index}`} className="rounded bg-slate-100 px-2 py-1">{index + 1}. {stop}</li>)}</ol>}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#A8873F]">{mode === 'local' ? `Local trip · ${localPackageLabel}` : `${mode} trip`}</p>
          <p className="mt-1 break-words text-sm font-semibold text-[#0B1D35]">{origin} → {drop || 'Choose a destination'}</p>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#102C52]/65">
            <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" /> {passengers} passengers · {selectedVehicle.name}</span>
            <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" /> {pickupTime || 'Flexible'}{date ? ` · ${date}` : ''}</span>
          </div>
        </div>
        {estimate?.instructions?.length ? <details className="border-t border-[#102C52]/10 pt-3"><summary className="cursor-pointer text-xs font-semibold text-[#102C52]"><Route className="mr-1 inline h-3.5 w-3.5" /> Turn-by-turn directions</summary><ol className="mt-2 max-h-40 space-y-1 overflow-auto pl-5 text-xs text-[#102C52]/70">{estimate.instructions.map((step, index) => <li key={`${step.text}-${index}`}>{step.text} · {(step.distance_m / 1000).toFixed(1)} km</li>)}</ol></details> : null}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#102C52]/10 pt-3 text-xs">
          <div className="flex flex-wrap items-center gap-3 text-[#102C52]/80">
            {COMPANY.phones.slice(0, 2).map((phone) => <a key={phone} href={formatPhoneHref(phone)} className="inline-flex items-center gap-1.5 font-medium hover:text-[#A8873F]"><Phone className="h-3.5 w-3.5 text-[#C8A65D]" />{phone}</a>)}
          </div>
          <a href={buildWhatsAppUrl(COMPANY.primaryMobile, whatsappText)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#102C52] underline underline-offset-4 hover:text-[#A8873F]">Send on WhatsApp</a>
        </div>
        <p className="text-[10px] text-[#102C52]/50">Road route: {estimate?.provider === 'openrouteservice' ? <a href="https://openrouteservice.org/" target="_blank" rel="noopener noreferrer" className="underline">OpenRouteService</a> : 'OpenStreetMap OSRM'} · Map data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer" className="underline">OpenStreetMap contributors</a>. Times are estimates; live traffic is not included.</p>
      </div>
    </section>
  );
}
