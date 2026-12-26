import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, Calendar, Check, CheckCircle2, Clock, Loader2, MapPin, X } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { TOUR_PACKAGES } from '../data/packages';
import { quickEnquirySchema, type QuickEnquiryValues } from '../lib/validation';
import { buildBookingUrl, submitEnquiry } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { MediaFrame } from '../components/shared/MediaFrame';
import { Input, Label, Textarea } from '../components/ui/fields';
import { Button } from '../components/ui/button';
import { NotFoundPage } from './NotFoundPage';

export function PackageDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const pkg = TOUR_PACKAGES.find((p) => p.slug === slug);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');

  useSeo(pkg ? pkg.title : 'Package Not Found', pkg?.summary);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<QuickEnquiryValues>({
    resolver: zodResolver(quickEnquirySchema),
    defaultValues: {
      name: '',
      phone: '',
      travelDate: '',
      travelers: 4,
      notes: '',
    },
  });

  if (!pkg) return <NotFoundPage />;

  const onSubmit = async (values: QuickEnquiryValues) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      setSubmittedRef(await submitEnquiry('package', { ...values, package: pkg.title }));
      reset();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save package enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        title={pkg.title}
        subtitle={`${pkg.category} · ${pkg.duration} · ${pkg.destination}`}
        breadcrumb={pkg.title}
        parentLink={{ label: 'Packages', path: '/packages' }}
        image={pkg.image}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <Link
            to="/packages"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#102C52]/75 hover:text-[#102C52] mb-8"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to All Packages
          </Link>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
            {/* Main Details */}
            <div className="lg:col-span-8 space-y-12">
              <MediaFrame
                src={pkg.image}
                alt={pkg.title}
                priority
                className="aspect-[16/9] w-full rounded-sm"
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 border-y border-[#102C52]/12 py-6 text-sm">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#A8873F]">
                    <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Duration
                  </p>
                  <p className="mt-1 font-semibold text-[#102C52] tabular-nums">{pkg.duration}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#A8873F]">
                    <MapPin className="h-3.5 w-3.5" aria-hidden="true" /> Route / Cities
                  </p>
                  <p className="mt-1 font-semibold text-[#102C52]">{pkg.destination}</p>
                </div>
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#A8873F]">
                    <Calendar className="h-3.5 w-3.5" aria-hidden="true" /> Best Season
                  </p>
                  <p className="mt-1 font-semibold text-[#102C52]">{pkg.bestSeason}</p>
                </div>
              </div>

              <div>
                <h2 className="font-display text-3xl font-semibold text-[#102C52]">
                  Journey Overview
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#102C52]/75">
                  {pkg.summary}
                </p>

                <h3 className="mt-8 font-display text-2xl font-semibold text-[#102C52]">
                  Highlights
                </h3>
                <ul className="mt-4 space-y-2.5 text-sm text-[#102C52]/85">
                  {pkg.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2.5">
                      <Check className="h-4 w-4 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h2 className="font-display text-3xl font-semibold text-[#102C52] mb-6">
                  Sample Day-by-Day Itinerary
                </h2>
                <div className="divide-y divide-[#102C52]/12 border-y border-[#102C52]/12">
                  {pkg.itinerary.map((step) => (
                    <div key={step.day} className="py-6 flex flex-col sm:flex-row gap-4 sm:gap-8">
                      <div className="sm:w-24 shrink-0">
                        <span className="text-xs font-semibold tracking-[0.14em] text-[#C8A65D] tabular-nums">
                          Day {String(step.day).padStart(2, '0')}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-display text-2xl font-semibold text-[#102C52]">
                          {step.title}
                        </h3>
                        <p className="mt-2 text-sm leading-relaxed text-[#102C52]/75">
                          {step.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="border border-[#102C52]/12 p-6 rounded-sm bg-[#F4F5F7]">
                  <h3 className="font-display text-2xl font-semibold text-[#102C52] mb-4">
                    Inclusions (Sample)
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#102C52]/80">
                    {pkg.inclusions.map((inc) => (
                      <li key={inc} className="flex items-start gap-2.5">
                        <Check className="h-4 w-4 text-[#102C52] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="border border-[#102C52]/12 p-6 rounded-sm bg-white">
                  <h3 className="font-display text-2xl font-semibold text-[#102C52] mb-4">
                    Exclusions
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#102C52]/75">
                    {pkg.exclusions.map((exc) => (
                      <li key={exc} className="flex items-start gap-2.5">
                        <X className="h-4 w-4 text-[#A8873F] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{exc}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            {/* Sticky Enquiry Sidebar */}
            <aside className="lg:col-span-4 border border-[#102C52]/12 bg-[#F4F5F7] p-7 rounded-sm lg:sticky lg:top-24">
              <p className="text-xs font-semibold tracking-[0.14em] text-[#A8873F]">
                Indicative Price Placeholder
              </p>
              <p className="mt-1.5 font-display text-2xl font-semibold text-[#102C52] tabular-nums">
                {pkg.pricePlaceholder}
              </p>
              <p className="mt-1 text-xs text-[#102C52]/65">
                Final quote depends on dates, hotel tier, and chosen vehicle class.
              </p>

              <div className="mt-6 border-t border-[#102C52]/12 pt-6">
                <h3 className="font-display text-2xl font-semibold text-[#102C52] mb-4">
                  Enquire About This Tour
                </h3>

                {submittedRef ? (
                  <div className="bg-white border border-[#102C52]/15 p-5 rounded-sm space-y-2">
                    <div className="flex items-center gap-2 text-[#102C52] font-semibold text-sm">
                      <CheckCircle2 className="h-5 w-5 text-[#C8A65D]" />
                      Enquiry Received
                    </div>
                    <p className="text-xs text-[#102C52]/75">
                      Reference: <strong className="tabular-nums">{submittedRef}</strong>
                    </p>
                    <p className="text-xs text-[#102C52]/65 leading-relaxed">
                      Our team will contact you to discuss availability and itinerary details.
                    </p>
                    <Button variant="outline" size="sm" onClick={() => setSubmittedRef(null)} className="mt-2">
                      Send Another Enquiry
                    </Button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
                    {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                    <div>
                      <Label htmlFor="pkg-name">Full Name</Label>
                      <Input id="pkg-name" placeholder="Your full name" {...register('name')} />
                      {errors.name && (
                        <p className="mt-1 text-xs text-red-700">{errors.name.message}</p>
                      )}
                    </div>
                    <div>
                      <Label htmlFor="pkg-phone">Phone Number</Label>
                      <Input id="pkg-phone" type="tel" placeholder="10-digit mobile number" {...register('phone')} />
                      {errors.phone && (
                        <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <Label htmlFor="pkg-date">Travel Date</Label>
                        <Input id="pkg-date" type="date" {...register('travelDate')} />
                        {errors.travelDate && (
                          <p className="mt-1 text-xs text-red-700">{errors.travelDate.message}</p>
                        )}
                      </div>
                      <div>
                        <Label htmlFor="pkg-travelers">Travellers</Label>
                        <Input id="pkg-travelers" type="number" min={1} max={60} {...register('travelers', { valueAsNumber: true })} />
                      </div>
                    </div>
                    <div>
                      <Label htmlFor="pkg-notes">Customization Notes (Optional)</Label>
                      <Textarea
                        id="pkg-notes"
                        rows={3}
                        placeholder="Hotel preferences, senior citizen pacing, pickup hub..."
                        {...register('notes')}
                      />
                    </div>
                    <Button type="submit" disabled={submitting} className="w-full min-h-[46px]">
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      {submitting ? 'Preparing Enquiry...' : 'Submit Package Enquiry'}
                    </Button>
                  </form>
                )}

                <div className="mt-5 pt-4 border-t border-[#102C52]/10 text-center">
                  <Link
                    to={buildBookingUrl({
                      destination: pkg.destination,
                      packageTitle: pkg.title,
                      serviceType: 'Customized Holiday Package',
                    })}
                    className="text-xs font-semibold text-[#102C52] hover:text-[#A8873F]"
                  >
                    Open Full Booking Form →
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}
