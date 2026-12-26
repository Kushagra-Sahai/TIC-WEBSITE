import React, { useMemo, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, Info, Loader2, Phone } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { COMPANY } from '../data/company';
import { MEDIA } from '../data/media';
import { SERVICES } from '../data/services';
import { VEHICLES } from '../data/vehicles';
import { bookingFormSchema, type BookingFormValues } from '../lib/validation';
import { formatPhoneHref, submitEnquiry } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { Input, Label, Select, Textarea } from '../components/ui/fields';
import { Button } from '../components/ui/button';

const SERVICE_OPTIONS = SERVICES.map((s) => s.defaultServiceType);

export function BookingPage() {
  useSeo(
    'Booking Enquiry',
    'Submit a journey enquiry for Varanasi car rentals, airport transfers, pilgrimage tours, corporate travel, or custom Uttar Pradesh packages.'
  );

  const [searchParams] = useSearchParams();
  const [submitting, setSubmitting] = useState(false);
  const [submission, setSubmission] = useState<{
    reference: string;
    summary: BookingFormValues;
  } | null>(null);
  const [simulateError, setSimulateError] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const defaultValues = useMemo<BookingFormValues>(() => {
    const pkgTitle = searchParams.get('package');
    return {
      customerName: '',
      phone: '',
      email: '',
      serviceType: searchParams.get('service') || SERVICE_OPTIONS[0],
      pickupLocation: searchParams.get('pickup') || 'Varanasi Airport (VNS)',
      destination: searchParams.get('destination') || '',
      journeyDate: searchParams.get('date') || '',
      returnDate: '',
      passengerCount: Number(searchParams.get('passengers')) || 4,
      vehiclePreference: searchParams.get('vehicle') || VEHICLES[2].name,
      additionalRequirements: pkgTitle ? `Interested in package: ${pkgTitle}` : '',
    };
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues,
  });

  const onSubmit = async (values: BookingFormValues) => {
    setSimulateError(false);
    setSubmitError('');
    setSubmitting(true);
    try {
      const reference = await submitEnquiry('booking', values);
      setSubmission({ reference, summary: values });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        title="Booking Enquiry"
        subtitle="Share your travel dates, pickup hub, destination, and vehicle preference. Our team will follow up to confirm availability."
        breadcrumb="Booking"
        image={MEDIA.heroVaranasi}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-8">
            <div className="mb-8 flex items-start gap-3 border border-[#C8A65D]/40 bg-[#C8A65D]/8 p-4 rounded-sm text-xs sm:text-sm text-[#102C52]/85">
              <Info className="h-4 w-4 text-[#A8873F] shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Your enquiry will be saved on our self-hosted system. A reference confirms receipt; our team will contact you to confirm availability and booking details.
              </p>
            </div>

            {submission ? (
              <div
                role="status"
                className="border border-[#102C52]/15 bg-[#F4F5F7] p-8 sm:p-10 rounded-sm space-y-6"
              >
                <div className="flex items-start gap-4">
                  <CheckCircle2 className="h-8 w-8 text-[#C8A65D] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-semibold tracking-[0.14em] text-[#A8873F]">
                      Enquiry Received
                    </p>
                    <h2 className="mt-1 font-display text-3xl font-semibold text-[#102C52]">
                      Thank You, {submission.summary.customerName}
                    </h2>
                    <p className="mt-2 text-sm text-[#102C52]/75">
                      Reference: <strong className="tabular-nums text-[#102C52]">{submission.reference}</strong>
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white border border-[#102C52]/10 p-5 rounded-sm text-sm">
                  <div>
                    <dt className="text-xs text-[#102C52]/55">Service Type</dt>
                    <dd className="font-semibold text-[#102C52]">{submission.summary.serviceType}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#102C52]/55">Vehicle Preference</dt>
                    <dd className="font-semibold text-[#102C52]">{submission.summary.vehiclePreference}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#102C52]/55">Pickup → Destination</dt>
                    <dd className="font-semibold text-[#102C52]">
                      {submission.summary.pickupLocation} → {submission.summary.destination}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#102C52]/55">Journey Date & Passengers</dt>
                    <dd className="font-semibold text-[#102C52] tabular-nums">
                      {submission.summary.journeyDate} · {submission.summary.passengerCount} Passengers
                    </dd>
                  </div>
                </dl>

                <p className="text-xs leading-relaxed text-[#102C52]/65">Our team will contact you using the details provided to discuss availability and next steps.</p>

                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={() => {
                      setSubmission(null);
                      reset(defaultValues);
                    }}
                  >
                    Start Another Enquiry
                  </Button>
                  <Link
                    to="/"
                    className="inline-flex items-center justify-center rounded-sm border border-[#102C52]/25 px-5 py-2.5 text-sm font-medium text-[#102C52] hover:border-[#102C52]"
                  >
                    Return Home
                  </Link>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit(onSubmit, () => setSimulateError(true))}
                className="space-y-8 border border-[#102C52]/12 bg-white p-6 sm:p-8 lg:p-10 rounded-sm"
                noValidate
              >
                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                {simulateError && Object.keys(errors).length > 0 && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 border border-red-200 bg-red-50 px-4 py-3 text-xs sm:text-sm text-red-800 rounded-sm"
                  >
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Please review and correct the highlighted fields before submitting your enquiry.</span>
                  </div>
                )}

                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-5 pb-2 border-b border-[#102C52]/10">
                    1. Traveller Details
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="sm:col-span-2">
                      <Label htmlFor="bk-name">Customer Name *</Label>
                      <Input id="bk-name" placeholder="Full name" {...register('customerName')} />
                      {errors.customerName && (
                        <p className="mt-1 text-xs text-red-700">{errors.customerName.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-phone">Phone Number *</Label>
                      <Input id="bk-phone" type="tel" placeholder="e.g. 9795903030" {...register('phone')} />
                      {errors.phone && (
                        <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-email">Email Address *</Label>
                      <Input id="bk-email" type="email" placeholder="you@example.com" {...register('email')} />
                      {errors.email && (
                        <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-5 pb-2 border-b border-[#102C52]/10">
                    2. Journey Details
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div>
                      <Label htmlFor="bk-service">Service Type *</Label>
                      <Select id="bk-service" {...register('serviceType')}>
                        {SERVICE_OPTIONS.map((opt) => (
                          <option key={opt} value={opt}>
                            {opt}
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="bk-vehicle">Vehicle Preference (Sample) *</Label>
                      <Select id="bk-vehicle" {...register('vehiclePreference')}>
                        {VEHICLES.map((v) => (
                          <option key={v.id} value={v.name}>
                            {v.name} ({v.category} · {v.passengers} seats)
                          </option>
                        ))}
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="bk-pickup">Pickup Location *</Label>
                      <Input id="bk-pickup" placeholder="Airport, station, or hotel" {...register('pickupLocation')} />
                      {errors.pickupLocation && (
                        <p className="mt-1 text-xs text-red-700">{errors.pickupLocation.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-dest">Destination *</Label>
                      <Input id="bk-dest" placeholder="e.g. Ayodhya, Prayagraj, Bodh Gaya" {...register('destination')} />
                      {errors.destination && (
                        <p className="mt-1 text-xs text-red-700">{errors.destination.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-date">Journey Date *</Label>
                      <Input id="bk-date" type="date" {...register('journeyDate')} />
                      {errors.journeyDate && (
                        <p className="mt-1 text-xs text-red-700">{errors.journeyDate.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-return">Return Date (Optional)</Label>
                      <Input id="bk-return" type="date" {...register('returnDate')} />
                      {errors.returnDate && (
                        <p className="mt-1 text-xs text-red-700">{errors.returnDate.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="bk-passengers">Passenger Count *</Label>
                      <Input
                        id="bk-passengers"
                        type="number"
                        min={1}
                        max={60}
                        className="tabular-nums"
                        {...register('passengerCount', { valueAsNumber: true })}
                      />
                      {errors.passengerCount && (
                        <p className="mt-1 text-xs text-red-700">{errors.passengerCount.message}</p>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <Label htmlFor="bk-notes">Additional Requirements (Optional)</Label>
                  <Textarea
                    id="bk-notes"
                    placeholder="Flight/train number, luggage count, senior citizen pacing, hotel preference, or multi-city stopovers..."
                    {...register('additionalRequirements')}
                  />
                </div>

                <Button type="submit" size="lg" disabled={submitting} className="w-full sm:w-auto min-w-[240px]">
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Submitting Enquiry...' : 'Submit Booking Enquiry'}
                </Button>
              </form>
            )}
          </div>

          <aside className="lg:col-span-4 space-y-6 lg:sticky lg:top-24">
            <div className="bg-[#0B1D35] text-white p-7 sm:p-8 rounded-sm space-y-5">
              <p className="text-xs font-semibold tracking-[0.16em] text-[#C8A65D]">
                Prefer Speaking Directly?
              </p>
              <h2 className="font-display text-3xl font-semibold">
                Varanasi Travel Desk
              </h2>
              <p className="text-sm text-white/75 leading-relaxed">
                For urgent airport pickups, same-day excursions, or group coach requirements, speak directly with our team.
              </p>
              <div className="space-y-2.5 pt-2 text-sm tabular-nums">
                {COMPANY.phones.map((ph) => (
                  <a
                    key={ph}
                    href={formatPhoneHref(ph)}
                    className="flex items-center gap-2.5 text-white hover:text-[#C8A65D] transition-colors"
                  >
                    <Phone className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
                    {ph}
                  </a>
                ))}
              </div>
              <p className="text-xs text-white/60 pt-2 border-t border-white/10">
                Email: {COMPANY.email}
              </p>
            </div>

            <div className="border border-[#102C52]/12 bg-[#F4F5F7] p-6 rounded-sm text-sm space-y-3">
              <h3 className="font-display text-2xl font-semibold text-[#102C52]">
                Helpful Booking Tips
              </h3>
              <ul className="space-y-2 text-xs leading-relaxed text-[#102C52]/75">
                <li>• Mention checked suitcase count when choosing between sedans and MUVs.</li>
                <li>• Share VNS flight or BSB/DDU train numbers for timely arrivals.</li>
                <li>• Peak festival seasons (Dev Deepawali, winter holidays) merit advance enquiries.</li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
