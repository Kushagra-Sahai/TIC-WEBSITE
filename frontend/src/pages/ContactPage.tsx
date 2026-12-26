import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { CheckCircle2, Clock, Loader2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useSeo } from '../hooks/useSeo';
import { COMPANY } from '../data/company';
import { MEDIA } from '../data/media';
import { contactFormSchema, type ContactFormValues } from '../lib/validation';
import { buildWhatsAppUrl, formatPhoneHref, submitEnquiry } from '../lib/utils';
import { PageHero } from '../components/shared/PageHero';
import { Input, Label, Textarea } from '../components/ui/fields';
import { Button } from '../components/ui/button';
import { TicLogo } from '../components/shared/TicLogo';

export function ContactPage() {
  useSeo(
    'Contact Us',
    'Reach Travel Info Centre (TIC) in Varanasi, Uttar Pradesh. Phone: 0542-4543026, 9795903030, 8081947598. Email: ticvns@gmail.com.'
  );

  const [submitting, setSubmitting] = useState(false);
  const [sentRef, setSentRef] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState('');

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: { name: '', phone: '', email: '', subject: '', message: '' },
  });

  const onSubmit = async (values: ContactFormValues) => {
    setSubmitError('');
    setSubmitting(true);
    try {
      setSentRef(await submitEnquiry('contact', values));
      reset();
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Unable to save message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PageHero
        title="Contact Travel Info Centre"
        subtitle="Speak with our Varanasi desk for car rental enquiries, pilgrimage itinerary planning, corporate transport, and hotel coordination."
        breadcrumb="Contact Us"
        image={MEDIA.heroVaranasi}
      />

      <section className="py-16 lg:py-20 bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          {/* Office Information */}
          <div className="lg:col-span-5 space-y-8">
            <div className="flex items-center gap-4">
              <TicLogo className="h-16 w-16" variant="navy" />
              <div>
                <p className="text-xs font-semibold tracking-[0.16em] text-[#A8873F] mb-1">
                  Office Information
                </p>
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#102C52]">
                  {COMPANY.name}
                </h2>
                <p className="mt-1 text-sm text-[#102C52]/70">{COMPANY.tagline}</p>
              </div>
            </div>

            <div className="space-y-6 border-t border-[#102C52]/12 pt-6 text-sm">
              <div className="flex items-start gap-3.5">
                <MapPin className="h-5 w-5 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102C52]">Location</p>
                  <p className="text-[#102C52]/75 mt-0.5">{COMPANY.location}</p>
                  <p className="text-xs text-[#102C52]/55 mt-1">{COMPANY.addressPlaceholder}</p>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Phone className="h-5 w-5 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102C52]">Telephone & Mobile</p>
                  <div className="mt-1 flex flex-col gap-1 tabular-nums">
                    {COMPANY.phones.map((ph) => (
                      <a
                        key={ph}
                        href={formatPhoneHref(ph)}
                        className="text-[#102C52]/80 hover:text-[#A8873F] transition-colors w-fit"
                      >
                        {ph}
                      </a>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Mail className="h-5 w-5 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102C52]">Email</p>
                  <a
                    href={`mailto:${COMPANY.email}`}
                    className="text-[#102C52]/80 hover:text-[#A8873F] transition-colors"
                  >
                    {COMPANY.email}
                  </a>
                </div>
              </div>

              <div className="flex items-start gap-3.5">
                <Clock className="h-5 w-5 text-[#C8A65D] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-[#102C52]">Business Hours (Placeholder)</p>
                  <ul className="mt-1 space-y-1 text-xs text-[#102C52]/75">
                    {COMPANY.hours.map((h) => (
                      <li key={h.day}>
                        <strong className="text-[#102C52]">{h.day}:</strong> {h.time}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>

            <a
              href={buildWhatsAppUrl(COMPANY.primaryMobile, COMPANY.whatsappMessage)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-sm bg-[#102C52] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#0B1D35] transition-colors"
            >
              <MessageCircle className="h-4 w-4 text-[#C8A65D]" aria-hidden="true" />
              Chat on WhatsApp ({COMPANY.primaryMobile})
            </a>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7 border border-[#102C52]/12 bg-[#F4F5F7] p-7 sm:p-10 rounded-sm">
            <h2 className="font-display text-3xl font-semibold text-[#102C52]">
              Send Us a Message
            </h2>
            <p className="mt-2 text-sm text-[#102C52]/70 mb-7">
              Messages are saved securely on our self-hosted system so our team can respond.
            </p>

            {sentRef ? (
              <div role="status" className="bg-white border border-[#102C52]/12 p-6 rounded-sm space-y-3">
                <div className="flex items-center gap-2 font-semibold text-[#102C52]">
                  <CheckCircle2 className="h-5 w-5 text-[#C8A65D]" />
                  Message Received
                </div>
                <p className="text-sm text-[#102C52]/75">
                  Reference: <strong className="tabular-nums">{sentRef}</strong>. For follow-up, please telephone or email {COMPANY.email}.
                </p>
                <Button variant="outline" size="sm" onClick={() => setSentRef(null)}>
                  Send Another Message
                </Button>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
                {submitError && <p role="alert" className="text-sm text-red-700">{submitError}</p>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  <div>
                    <Label htmlFor="ct-name">Full Name *</Label>
                    <Input id="ct-name" placeholder="Your name" {...register('name')} />
                    {errors.name && <p className="mt-1 text-xs text-red-700">{errors.name.message}</p>}
                  </div>
                  <div>
                    <Label htmlFor="ct-phone">Phone Number *</Label>
                    <Input id="ct-phone" type="tel" placeholder="10-digit mobile" {...register('phone')} />
                    {errors.phone && <p className="mt-1 text-xs text-red-700">{errors.phone.message}</p>}
                  </div>
                </div>
                <div>
                  <Label htmlFor="ct-email">Email Address *</Label>
                  <Input id="ct-email" type="email" placeholder="you@example.com" {...register('email')} />
                  {errors.email && <p className="mt-1 text-xs text-red-700">{errors.email.message}</p>}
                </div>
                <div>
                  <Label htmlFor="ct-subject">Subject *</Label>
                  <Input id="ct-subject" placeholder="Airport transfer / Tour package / Corporate enquiry" {...register('subject')} />
                  {errors.subject && <p className="mt-1 text-xs text-red-700">{errors.subject.message}</p>}
                </div>
                <div>
                  <Label htmlFor="ct-message">Message *</Label>
                  <Textarea id="ct-message" placeholder="Tell us about your travel dates, group size, and questions..." {...register('message')} />
                  {errors.message && <p className="mt-1 text-xs text-red-700">{errors.message.message}</p>}
                </div>
                <Button type="submit" size="lg" disabled={submitting}>
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {submitting ? 'Sending...' : 'Send Message'}
                </Button>
              </form>
            )}
          </div>
        </div>

        {/* Map Section */}
        <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8 mt-16">
          <div className="border border-[#102C52]/12 rounded-sm overflow-hidden bg-[#F4F5F7]">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-6 py-4 bg-[#0B1D35] text-white">
              <div>
                <p className="text-xs font-semibold tracking-[0.14em] text-[#C8A65D]">
                  Varanasi, Uttar Pradesh
                </p>
                <p className="text-sm text-white/85">
                  Regional Service Map — Varanasi Cantt, Ghats, Sarnath & Airport Corridor
                </p>
              </div>
              <span className="text-xs text-white/60 tabular-nums">25.3176° N, 82.9739° E</span>
            </div>
            <iframe
              title="Map of Varanasi, Uttar Pradesh"
              src="https://www.openstreetmap.org/export/embed.html?bbox=82.91%2C25.27%2C83.06%2C25.36&layer=mapnik"
              className="w-full h-[360px] border-0"
              loading="lazy"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
