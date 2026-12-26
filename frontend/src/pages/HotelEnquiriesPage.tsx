import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Check, CheckCircle2, Loader2 } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { MEDIA } from '../data/media';
import { HOTEL_TIERS } from '../data/editorial';
import { hotelEnquirySchema, type HotelEnquiryValues } from '../lib/validation';
import { submitEnquiry } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { Input, Label, Select, Textarea } from '../components/ui/fields';
import { Button } from '../components/ui/button';

export function HotelEnquiriesPage() {
  useSeo(
    'Hotel Enquiries',
    'Request curated accommodation recommendations in Varanasi, Ayodhya, Prayagraj, Bodh Gaya, and Agra alongside your private transport.'
  );

  const [submitting, setSubmitting] = useState(false);
  const [refCode, setRefCode] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<HotelEnquiryValues>({
    resolver: zodResolver(hotelEnquirySchema),
    defaultValues: {
      guestName: '',
      phone: '',
      email: '',
      city: 'Varanasi',
      checkIn: '',
      checkOut: '',
      rooms: 2,
      category: HOTEL_TIERS[1].title,
      notes: '',
    },
  });

  const onSubmit = async (values: HotelEnquiryValues) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      setRefCode(await submitEnquiry('hotel', values));
      reset();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save hotel enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        title="Hotel & Stay Enquiries"
        subtitle="Pair your ground transportation with comfortable stays—from practical pilgrim guesthouses to serene heritage properties."
        breadcrumb="Hotel Enquiries"
        image={MEDIA.luxurySedan}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7 mb-16">
            {HOTEL_TIERS.map((tier) => (
              <div key={tier.title} className="border border-[#102C52]/12 bg-[#F4F5F7] p-7 rounded-sm flex flex-col">
                <p className="text-xs font-medium text-[#A8873F] tabular-nums">{tier.priceRange}</p>
                <h2 className="mt-2 font-display text-2xl font-semibold text-[#102C52]">
                  {tier.title}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#102C52]/75 flex-1">
                  {tier.description}
                </p>
                <ul className="mt-5 pt-4 border-t border-[#102C52]/10 space-y-2 text-xs text-[#102C52]/80">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-center gap-2">
                      <Check className="h-3.5 w-3.5 text-[#C8A65D]" aria-hidden="true" />
                      {f}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="max-w-3xl mx-auto border border-[#102C52]/12 bg-white p-7 sm:p-10 rounded-sm">
            <h2 className="font-display text-3xl font-semibold text-[#102C52]">
              Submit a Hotel Enquiry
            </h2>
            <p className="mt-2 text-sm text-[#102C52]/70 mb-7">
              Requests are saved on our self-hosted system. Room availability will be confirmed by our team.
            </p>

            {refCode ? (
              <div role="status" className="bg-[#F4F5F7] border border-[#102C52]/12 p-6 rounded-sm space-y-3">
                <div className="flex items-center gap-2 font-semibold text-[#102C52]">
                  <CheckCircle2 className="h-5 w-5 text-[#C8A65D]" />
                  Hotel Enquiry Received
                </div>
                <p className="text-sm text-[#102C52]/75">
                  Reference: <strong className="tabular-nums">{refCode}</strong>.
                </p>
                <Button variant="outline" size="sm" onClick={() => setRefCode(null)}>
                  Submit Another Request
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div className="sm:col-span-2">
                    <Label htmlFor="ht-name">Guest Name *</Label>
                    <Input id="ht-name" placeholder="Full name" {...register('guestName')} />
                    {errors.guestName && <p className="mt-1 text-xs text-red-700">{errors.guestName.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ht-phone">Phone *</Label>
                    <Input id="ht-phone" type="tel" {...register('phone')} />
                    {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ht-email">Email *</Label>
                    <Input id="ht-email" type="email" {...register('email')} />
                    {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ht-city">Destination City *</Label>
                    <Select id="ht-city" {...register('city')}>
                      {['Varanasi', 'Ayodhya', 'Prayagraj', 'Bodh Gaya', 'Lucknow', 'Agra', 'Mathura / Vrindavan'].map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ht-cat">Preferred Tier *</Label>
                    <Select id="ht-cat" {...register('category')}>
                      {HOTEL_TIERS.map((t) => (
                        <option key={t.title} value={t.title}>{t.title}</option>
                      ))}
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="ht-in">Check-In Date *</Label>
                    <Input id="ht-in" type="date" {...register('checkIn')} />
                    {errors.checkIn && <p className="mt-1 text-xs text-red-700">{errors.checkIn.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ht-out">Check-Out Date *</Label>
                    <Input id="ht-out" type="date" {...register('checkOut')} />
                    {errors.checkOut && <p className="mt-1 text-xs text-red-700">{errors.checkOut.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ht-rooms">Rooms Needed *</Label>
                    <Input id="ht-rooms" type="number" min={1} max={30} className="tabular-nums" {...register('rooms', { valueAsNumber: true })} />
                  </div>
                </div>
                <div>
                  <Label htmlFor="ht-notes">Stay Preferences (Optional)</Label>
                  <Textarea id="ht-notes" placeholder="Near ghats, elevator access, vegetarian meals, early check-in..." {...register('notes')} />
                </div>
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Preparing Request...' : 'Request Hotel Options'}
                </Button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
