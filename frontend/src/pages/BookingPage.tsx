import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Briefcase,
  Check,
  CheckCircle2,
  Loader2,
  Minus,
  Plus,
  Users,
} from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { COMPANY, PICKUP_LOCATIONS, POPULAR_DROP_LOCATIONS } from '../data/company';
import { VEHICLES } from '../data/vehicles';
import { bookingFormSchema, type BookingFormValues } from '../lib/validation';
import { buildWhatsAppUrl, submitEnquiry } from '../lib/utils';
import { RoutePreviewMap } from './RoutePreviewMap';
import { Button } from '../components/ui/button';

type TripMode = 'local' | 'airport' | 'outstation' | 'tour';

const MODE_TABS: { id: TripMode; label: string; serviceType: string }[] = [
  { id: 'local', label: 'Local Rental', serviceType: 'Local Car Rental' },
  { id: 'airport', label: 'Airport / Rail', serviceType: 'Airport Transfer' },
  { id: 'outstation', label: 'Outstation', serviceType: 'Outstation Travel' },
  { id: 'tour', label: 'Tour Package', serviceType: 'Pilgrimage Tour' },
];

const LOCAL_PACKAGES = [
  { id: '4h40k', label: '4 Hr / 40 km', multiplier: 0.65 },
  { id: '8h80k', label: '8 Hr / 80 km', multiplier: 1 },
  { id: '12h120k', label: '12 Hr / 120 km', multiplier: 1.35 },
] as const;

const TIME_SLOTS = [
  '05:30 AM',
  '07:00 AM',
  '08:30 AM',
  '10:00 AM',
  '12:00 PM',
  '02:30 PM',
  '04:30 PM',
  '06:30 PM',
  '09:00 PM',
];

function inferMode(serviceParam: string | null): TripMode {
  const s = (serviceParam || '').toLowerCase();
  if (s.includes('airport') || s.includes('railway') || s.includes('station')) return 'airport';
  if (s.includes('outstation') || s.includes('one-way') || s.includes('round')) return 'outstation';
  if (s.includes('tour') || s.includes('pilgrim') || s.includes('spiritual') || s.includes('package')) {
    return 'tour';
  }
  return 'local';
}

export function BookingPage() {
  useSeo(
    'Book Your Ride',
    'Select your pickup, destination, hourly package or outstation trip, and preferred vehicle class in Varanasi with Travel Info Centre (TIC).'
  );

  const [searchParams] = useSearchParams();
  const initialMode = inferMode(searchParams.get('service'));
  const [mode, setMode] = useState<TripMode>(initialMode);
  const [localPkg, setLocalPkg] = useState<(typeof LOCAL_PACKAGES)[number]>(LOCAL_PACKAGES[1]);
  const [pickupTime, setPickupTime] = useState('08:30 AM');
  const [routeSummary, setRouteSummary] = useState<{ distance_km: number; duration_minutes: number; provider?: string; stops: string[] } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showErrorBanner, setShowErrorBanner] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submission, setSubmission] = useState<{
    reference: string;
    summary: BookingFormValues;
    time: string;
    packageLabel: string;
  } | null>(null);

  const defaultValues = useMemo<BookingFormValues>(() => {
    const pkgTitle = searchParams.get('package');
    const modeDefaultService =
      MODE_TABS.find((t) => t.id === initialMode)?.serviceType || 'Local Car Rental';
    return {
      customerName: '',
      phone: '',
      email: '',
      serviceType: searchParams.get('service') || modeDefaultService,
      pickupLocation: searchParams.get('pickup') || 'Varanasi Airport (VNS)',
      destination:
        searchParams.get('destination') ||
        (initialMode === 'local' ? 'Varanasi Local Sightseeing' : 'Ayodhya'),
      journeyDate: searchParams.get('date') || new Date(Date.now() + 86400000).toISOString().slice(0, 10),
      returnDate: '',
      passengerCount: Number(searchParams.get('passengers')) || 4,
      vehiclePreference: searchParams.get('vehicle') || VEHICLES[2].name,
      additionalRequirements: pkgTitle ? `Interested in package: ${pkgTitle}` : '',
    };
  }, [searchParams, initialMode]);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues,
  });

  const watchedPickup = watch('pickupLocation');
  const watchedDest = watch('destination');
  const watchedDate = watch('journeyDate');
  const watchedPassengers = watch('passengerCount') || 1;
  const watchedVehicleName = watch('vehiclePreference');

  const selectedVehicle =
    VEHICLES.find((v) => v.name === watchedVehicleName) ?? VEHICLES[2];

  const handleModeChange = (nextMode: TripMode) => {
    setMode(nextMode);
    const tab = MODE_TABS.find((t) => t.id === nextMode);
    if (tab) setValue('serviceType', tab.serviceType);
    if (nextMode === 'local') {
      setValue('destination', 'Varanasi Local Sightseeing');
    } else if (watchedDest === 'Varanasi Local Sightseeing') {
      setValue('destination', nextMode === 'airport' ? 'Varanasi Cantt Station (BSB)' : 'Ayodhya');
    }
  };

  const swapLocations = () => {
    const prevP = watchedPickup;
    const prevD = watchedDest;
    setValue('pickupLocation', prevD || 'Varanasi Cantt Station (BSB)');
    setValue('destination', prevP || 'Varanasi Airport (VNS)');
  };

  const adjustPassengers = (delta: number) => {
    const next = Math.min(60, Math.max(1, watchedPassengers + delta));
    setValue('passengerCount', next, { shouldValidate: true });
  };

  const onSubmit = async (values: BookingFormValues) => {
    setShowErrorBanner(false);
    setSubmitError('');
    setSubmitting(true);
    const summary: BookingFormValues = {
      ...values,
      additionalRequirements: [
        mode === 'local' ? `Local package: ${localPkg.label}` : '',
        `Pickup time: ${pickupTime}`,
        routeSummary ? `Estimated road route: ${routeSummary.distance_km} km, about ${routeSummary.duration_minutes} minutes (${routeSummary.provider || 'OpenStreetMap'}; no live traffic).` : '',
        routeSummary?.stops.length ? `Intermediate stops: ${routeSummary.stops.join(' -> ')}` : '',
        values.additionalRequirements,
      ].filter(Boolean).join('\n'),
    };
    try {
      const reference = await submitEnquiry('booking', summary);
      setSubmission({ reference, summary, time: pickupTime, packageLabel: localPkg.label });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save your enquiry. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F4F5F7] min-h-screen pt-24 sm:pt-28 pb-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Compact Uber-style Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 mb-6">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#A8873F]">
              Travel Info Centre · Varanasi
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#0B1D35] leading-tight">
              Plan Your Ride
            </h1>
          </div>
          <p className="text-xs text-[#102C52]/65">
            Share your route and schedule. Our team will confirm availability and pricing.
          </p>
        </div>

        {/* Main Split Layout: Left Ride Selector Sheet + Right Route Preview */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* LEFT: Uber-style Booking Sheet */}
          <div className="lg:col-span-5">
            {submission ? (
              <div
                role="status"
                className="bg-white border border-[#102C52]/12 rounded-sm p-6 sm:p-7 space-y-5 shadow-sm"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="h-7 w-7 text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                      Enquiry Saved
                    </p>
                    <h2 className="font-sans text-xl font-bold text-[#0B1D35] mt-0.5">
                      {submission.summary.customerName}
                    </h2>
                    <p className="text-xs text-[#102C52]/65 mt-0.5 tabular-nums">
                      Ref: <strong className="text-[#102C52]">{submission.reference}</strong>
                    </p>
                  </div>
                </div>

                <div className="bg-[#F4F5F7] border border-[#102C52]/10 rounded-sm p-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[#102C52]/60">Route</span>
                    <span className="font-semibold text-[#0B1D35] text-right">
                      {submission.summary.pickupLocation} → {submission.summary.destination}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#102C52]/60">Schedule</span>
                    <span className="font-semibold text-[#0B1D35] tabular-nums">
                      {submission.summary.journeyDate} · {submission.time}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#102C52]/60">Vehicle</span>
                    <span className="font-semibold text-[#0B1D35]">
                      {submission.summary.vehiclePreference}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[#102C52]/60">Passengers</span>
                    <span className="font-semibold text-[#0B1D35] tabular-nums">
                      {submission.summary.passengerCount}
                    </span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2.5">
                  <a
                    href={buildWhatsAppUrl(
                      COMPANY.primaryMobile,
                      `Ref ${submission.reference}: ${submission.summary.customerName} (${submission.summary.phone}) — ${submission.summary.pickupLocation} to ${submission.summary.destination} on ${submission.summary.journeyDate} at ${submission.time}, ${submission.summary.passengerCount} pax, ${submission.summary.vehiclePreference}.`
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 inline-flex items-center justify-center rounded-sm bg-[#102C52] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0B1D35] transition-colors"
                  >
                    Share via WhatsApp
                  </a>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSubmission(null);
                      reset(defaultValues);
                    }}
                    className="flex-1"
                  >
                    Book Another Ride
                  </Button>
                </div>

                <p className="text-[11px] text-[#102C52]/55 text-center">
                  Your enquiry has been saved and is available to the TIC team.{' '}
                  <Link to="/" className="underline text-[#102C52]">
                    Return Home
                  </Link>
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit, () => setShowErrorBanner(true))}
                noValidate
                className="bg-white border border-[#102C52]/12 rounded-sm shadow-sm overflow-hidden"
              >
                {submitError && <p role="alert" className="border-b border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">{submitError}</p>}
                {/* Mode Tabs (Uber-style segmented switcher) */}
                <div
                  role="tablist"
                  aria-label="Trip mode"
                  className="grid grid-cols-4 border-b border-[#102C52]/10 bg-[#F8F9FB]"
                >
                  {MODE_TABS.map((tab) => {
                    const active = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => handleModeChange(tab.id)}
                        className={`px-2 py-3 text-[11px] sm:text-xs font-semibold transition-colors border-b-2 whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#0B1D35] border-[#0B1D35]'
                            : 'text-[#102C52]/55 border-transparent hover:text-[#102C52]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="p-5 sm:p-6 space-y-5">
                  {showErrorBanner && Object.keys(errors).length > 0 && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-sm border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800"
                    >
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>Please complete the highlighted fields below.</span>
                    </div>
                  )}

                  {/* Pickup / Drop Vertical Connector */}
                  <div className="relative flex items-center gap-3">
                    {/* Graphic connector rail */}
                    <div className="flex flex-col items-center shrink-0 self-stretch py-3.5" aria-hidden="true">
                      <span className="h-2.5 w-2.5 rounded-full bg-[#102C52]" />
                      <span className="w-[1.5px] flex-1 bg-[#102C52]/30 my-1" />
                      <span className="h-2.5 w-2.5 rounded-[2px] bg-[#C8A65D] border border-[#0B1D35]" />
                    </div>

                    <div className="flex-1 space-y-2.5 min-w-0">
                      <div>
                        <label htmlFor="bk-pickup" className="sr-only">
                          Pickup location
                        </label>
                        <input
                          id="bk-pickup"
                          list="tic-pickup-options"
                          placeholder="Pickup location (airport, station, hotel)"
                          {...register('pickupLocation')}
                          className="w-full h-11 rounded-sm bg-[#F4F5F7] border border-transparent focus:border-[#102C52] focus:bg-white px-3.5 text-sm font-medium text-[#0B1D35] placeholder:text-[#102C52]/45 focus:outline-none transition-colors"
                        />
                        {errors.pickupLocation && (
                          <p className="mt-1 text-[11px] text-red-700">{errors.pickupLocation.message}</p>
                        )}
                      </div>

                      <div>
                        <label htmlFor="bk-dest" className="sr-only">
                          Destination
                        </label>
                        <input
                          id="bk-dest"
                          list="tic-drop-options"
                          placeholder={
                            mode === 'local'
                              ? 'Local sightseeing / drop area'
                              : 'Where to? (e.g. Ayodhya, Prayagraj)'
                          }
                          {...register('destination')}
                          className="w-full h-11 rounded-sm bg-[#F4F5F7] border border-transparent focus:border-[#102C52] focus:bg-white px-3.5 text-sm font-medium text-[#0B1D35] placeholder:text-[#102C52]/45 focus:outline-none transition-colors"
                        />
                        {errors.destination && (
                          <p className="mt-1 text-[11px] text-red-700">{errors.destination.message}</p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={swapLocations}
                      title="Swap pickup and drop"
                      aria-label="Swap pickup and destination"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-sm border border-[#102C52]/15 bg-white text-[#102C52] hover:bg-[#F4F5F7] transition-colors"
                    >
                      <ArrowUpDown className="h-4 w-4" />
                    </button>

                    <datalist id="tic-pickup-options">
                      {PICKUP_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                    <datalist id="tic-drop-options">
                      {POPULAR_DROP_LOCATIONS.map((loc) => (
                        <option key={loc} value={loc} />
                      ))}
                    </datalist>
                  </div>

                  {/* Local Hourly Package Chips */}
                  {mode === 'local' && (
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#102C52]/60 mb-2">
                        Hourly Rental Package
                      </p>
                      <div className="grid grid-cols-3 gap-2">
                        {LOCAL_PACKAGES.map((pkg) => {
                          const selected = localPkg.id === pkg.id;
                          return (
                            <button
                              key={pkg.id}
                              type="button"
                              onClick={() => setLocalPkg(pkg)}
                              className={`py-2 px-2 rounded-sm border text-xs font-semibold transition-colors tabular-nums ${
                                selected
                                  ? 'bg-[#102C52] border-[#102C52] text-white'
                                  : 'bg-white border-[#102C52]/15 text-[#102C52] hover:border-[#102C52]/40'
                              }`}
                            >
                              {pkg.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Compact Schedule & Passengers Bar */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label htmlFor="bk-date" className="block text-[10px] font-semibold uppercase tracking-wider text-[#102C52]/60 mb-1">
                        Date
                      </label>
                      <input
                        id="bk-date"
                        type="date"
                        {...register('journeyDate')}
                        className="w-full h-9 rounded-sm border border-[#102C52]/20 bg-white px-2.5 text-xs font-medium text-[#0B1D35] tabular-nums focus:border-[#102C52] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label htmlFor="bk-time" className="block text-[10px] font-semibold uppercase tracking-wider text-[#102C52]/60 mb-1">
                        Pickup Time
                      </label>
                      <select
                        id="bk-time"
                        value={pickupTime}
                        onChange={(e) => setPickupTime(e.target.value)}
                        className="w-full h-9 rounded-sm border border-[#102C52]/20 bg-white px-2 text-xs font-medium text-[#0B1D35] tabular-nums focus:border-[#102C52] focus:outline-none"
                      >
                        {TIME_SLOTS.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="col-span-2 sm:col-span-1">
                      <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#102C52]/60 mb-1">
                        Passengers
                      </span>
                      <div className="flex h-9 items-center justify-between rounded-sm border border-[#102C52]/20 bg-white px-1.5">
                        <button
                          type="button"
                          onClick={() => adjustPassengers(-1)}
                          aria-label="Decrease passengers"
                          className="h-6 w-6 flex items-center justify-center rounded-sm text-[#102C52] hover:bg-[#F4F5F7]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="text-xs font-bold text-[#0B1D35] tabular-nums">
                          {watchedPassengers}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustPassengers(1)}
                          aria-label="Increase passengers"
                          className="h-6 w-6 flex items-center justify-center rounded-sm text-[#102C52] hover:bg-[#F4F5F7]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Return date only when relevant */}
                  {(mode === 'outstation' || mode === 'tour') && (
                    <div>
                      <label htmlFor="bk-return" className="block text-[10px] font-semibold uppercase tracking-wider text-[#102C52]/60 mb-1">
                        Return Date (Optional for Round Trip)
                      </label>
                      <input
                        id="bk-return"
                        type="date"
                        {...register('returnDate')}
                        className="w-full h-9 rounded-sm border border-[#102C52]/20 bg-white px-2.5 text-xs font-medium text-[#0B1D35] tabular-nums focus:border-[#102C52] focus:outline-none"
                      />
                      {errors.returnDate && (
                        <p className="mt-1 text-[11px] text-red-700">{errors.returnDate.message}</p>
                      )}
                    </div>
                  )}

                  {/* Uber-style Selectable Ride Class List */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#102C52]/60">
                        Choose Vehicle
                      </p>
                      <span className="text-[11px] text-[#102C52]/50 tabular-nums">
                        {watchedPassengers} pax selected
                      </span>
                    </div>

                    <div className="space-y-2 max-h-[268px] overflow-y-auto pr-1">
                      {VEHICLES.map((v) => {
                        const isSelected = v.name === selectedVehicle.name;
                        const fits = v.passengers >= watchedPassengers;
                        return (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setValue('vehiclePreference', v.name)}
                            className={`w-full flex items-center gap-3 p-2.5 rounded-sm border text-left transition-all ${
                              isSelected
                                ? 'border-[#0B1D35] bg-[#F4F5F7] ring-1 ring-[#0B1D35]'
                                : 'border-[#102C52]/12 bg-white hover:border-[#C8A65D]'
                            } ${!fits && !isSelected ? 'opacity-55' : ''}`}
                          >
                            <div className="w-16 h-12 shrink-0 overflow-hidden rounded-sm border border-[#102C52]/10 bg-[#0B1D35] flex items-center justify-center">
                              {v.silhouetteType ? (
                                <svg
                                  viewBox="0 0 120 52"
                                  className="w-12 h-auto text-[#C8A65D]"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2.2"
                                  aria-hidden="true"
                                >
                                  {v.silhouetteType === 'economy' ? (
                                    <>
                                      <path d="M12 36h96M18 36v-8l16-4 14-10h28l14 10 14 4v8" />
                                      <circle cx="34" cy="38" r="6" fill="#102C52" />
                                      <circle cx="88" cy="38" r="6" fill="#102C52" />
                                    </>
                                  ) : (
                                    <>
                                      <rect x="10" y="10" width="100" height="27" rx="5" />
                                      <path d="M22 18h20v10H22zM48 18h20v10H48zM74 18h24v10H74z" strokeOpacity="0.65" />
                                      <circle cx="32" cy="39" r="6" fill="#102C52" />
                                      <circle cx="88" cy="39" r="6" fill="#102C52" />
                                    </>
                                  )}
                                </svg>
                              ) : (
                                <img
                                  src={v.image}
                                  alt={v.name}
                                  className="h-full w-full object-cover"
                                />
                              )}
                            </div>

                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-[#0B1D35] truncate">
                                  {v.name}
                                </span>
                                {isSelected && (
                                  <span className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[#C8A65D] text-[#0B1D35]">
                                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                                  </span>
                                )}
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 text-[11px] text-[#102C52]/60 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Users className="h-3 w-3" /> {v.passengers}
                                </span>
                                <span className="inline-flex items-center gap-1 truncate max-w-[110px]">
                                  <Briefcase className="h-3 w-3 shrink-0" /> {v.category}
                                </span>
                                {!fits && (
                                  <span className="text-amber-800 font-medium">Small for {watchedPassengers}</span>
                                )}
                              </div>
                            </div>

                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Compact Traveller Details */}
                  <div className="pt-4 border-t border-[#102C52]/10 space-y-2.5">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#102C52]/60">
                      Your Contact Details
                    </p>
                    <input
                      id="bk-name"
                      placeholder="Full name *"
                      {...register('customerName')}
                      className="w-full h-10 rounded-sm border border-[#102C52]/20 bg-white px-3 text-xs focus:border-[#102C52] focus:outline-none"
                    />
                    {errors.customerName && (
                      <p className="text-[11px] text-red-700">{errors.customerName.message}</p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <input
                          id="bk-phone"
                          type="tel"
                          placeholder="Mobile number *"
                          {...register('phone')}
                          className="w-full h-10 rounded-sm border border-[#102C52]/20 bg-white px-3 text-xs focus:border-[#102C52] focus:outline-none"
                        />
                        {errors.phone && (
                          <p className="mt-0.5 text-[11px] text-red-700">{errors.phone.message}</p>
                        )}
                      </div>
                      <div>
                        <input
                          id="bk-email"
                          type="email"
                          placeholder="Email address *"
                          {...register('email')}
                          className="w-full h-10 rounded-sm border border-[#102C52]/20 bg-white px-3 text-xs focus:border-[#102C52] focus:outline-none"
                        />
                        {errors.email && (
                          <p className="mt-0.5 text-[11px] text-red-700">{errors.email.message}</p>
                        )}
                      </div>
                    </div>

                    <input
                      id="bk-notes"
                      placeholder="Flight/train number or special request (optional)"
                      {...register('additionalRequirements')}
                      className="w-full h-9 rounded-sm border border-[#102C52]/15 bg-[#F8F9FB] px-3 text-xs focus:border-[#102C52] focus:bg-white focus:outline-none"
                    />
                  </div>

                  {/* Single Primary CTA */}
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-12 rounded-sm bg-[#0B1D35] text-white text-sm font-semibold hover:bg-[#102C52] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Submitting Enquiry…
                      </>
                    ) : (
                      <>
                        Request {selectedVehicle.name}
                        <ArrowRight className="h-4 w-4 text-[#C8A65D]" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* RIGHT: OpenStreetMap preview and free route estimate */}
          <div className="lg:col-span-7 lg:sticky lg:top-24">
            <RoutePreviewMap
              mode={mode}
              pickup={watchedPickup}
              destination={watchedDest}
              date={watchedDate}
              pickupTime={pickupTime}
              passengers={watchedPassengers}
              localPackageLabel={localPkg.label}
              selectedVehicle={selectedVehicle}
              onPickupChange={(value) => setValue('pickupLocation', value, { shouldDirty: true, shouldValidate: true })}
              onDestinationChange={(value) => setValue('destination', value, { shouldDirty: true, shouldValidate: true })}
              onRouteEstimate={setRouteSummary}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
