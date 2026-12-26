import { apiUrl } from './api';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { BookingPrefill, Destination, TourPackage, Vehicle, VehicleCategory, PackageCategory } from '../types/travel';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function filterVehicles(
  vehicles: Vehicle[],
  category: VehicleCategory | 'All',
  query: string
): Vehicle[] {
  const q = query.trim().toLowerCase();
  return vehicles.filter((v) => {
    const matchesCategory = category === 'All' || v.category === category;
    const matchesQuery =
      !q ||
      v.name.toLowerCase().includes(q) ||
      v.category.toLowerCase().includes(q) ||
      v.summary.toLowerCase().includes(q) ||
      v.features.some((f) => f.toLowerCase().includes(q));
    return matchesCategory && matchesQuery;
  });
}

export function filterPackages(
  packages: TourPackage[],
  category: PackageCategory | 'All',
  query: string
): TourPackage[] {
  const q = query.trim().toLowerCase();
  return packages.filter((p) => {
    const matchesCategory = category === 'All' || p.category === category;
    const matchesQuery =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.destination.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.highlights.some((h) => h.toLowerCase().includes(q));
    return matchesCategory && matchesQuery;
  });
}

export function filterDestinations(destinations: Destination[], query: string): Destination[] {
  const q = query.trim().toLowerCase();
  if (!q) return destinations;
  return destinations.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.region.toLowerCase().includes(q) ||
      d.tagline.toLowerCase().includes(q) ||
      d.attractions.some((a) => a.name.toLowerCase().includes(q))
  );
}

export function buildBookingUrl(prefill: BookingPrefill): string {
  const params = new URLSearchParams();
  if (prefill.pickup) params.set('pickup', prefill.pickup);
  if (prefill.destination) params.set('destination', prefill.destination);
  if (prefill.journeyDate) params.set('date', prefill.journeyDate);
  if (prefill.passengers) params.set('passengers', prefill.passengers);
  if (prefill.vehicle) params.set('vehicle', prefill.vehicle);
  if (prefill.serviceType) params.set('service', prefill.serviceType);
  if (prefill.packageTitle) params.set('package', prefill.packageTitle);
  const qs = params.toString();
  return qs ? `/booking?${qs}` : '/booking';
}

export function generateEnquiryReference(prefix = 'TIC'): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function formatPhoneHref(phone: string): string {
  return `tel:${phone.replace(/[^+\d]/g, '')}`;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const cleanDigits = phone.replace(/\D/g, '');
  const fullNumber = cleanDigits.length === 10 ? `91${cleanDigits}` : cleanDigits;
  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}

export async function submitEnquiry<T extends object>(kind: string, data: T): Promise<string> {
  const response = await fetch(apiUrl(`/enquiries/${kind}`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail || 'The enquiry could not be saved. Please try again or call our office.');
  }
  const result = await response.json();
  return result.reference as string;
}
