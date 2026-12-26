import React from 'react';
import { useSeo } from '../hooks/useSeo';
import { COMPANY } from '../data/company';
import { PageHero } from '../components/shared/PageHero';

export function PrivacyPolicyPage() {
  useSeo('Privacy Policy', 'How Travel Info Centre handles information submitted through website enquiries.');

  return (
    <div>
      <PageHero
        title="Privacy Policy"
        subtitle="How this website handles information entered into enquiry forms."
        breadcrumb="Privacy Policy"
      />
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-3xl px-5 sm:px-6 lg:px-8 space-y-8 text-[15px] leading-relaxed text-[#102C52]/80">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              1. Information We Receive
            </h2>
            <p>
              This website for {COMPANY.name} ({COMPANY.location}) stores booking, contact, package, and hotel enquiry details on a self-hosted system operated for the business. The site does not use a cloud database or cloud file storage.
            </p>
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              2. Enquiry Form Inputs
            </h2>
            <p>
              Form information is sent securely over HTTPS and saved in the business enquiry database so staff can respond and manage the request. Uploaded files are stored on local server storage. Enquiry submission does not confirm a booking or reserve a hotel room. Contact {COMPANY.name} using the details below to ask about a specific enquiry or request its handling.
            </p>
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              3. Direct Communication
            </h2>
            <p>
              If you choose to reach {COMPANY.name} directly via telephone ({COMPANY.phones.join(', ')}), email ({COMPANY.email}), or WhatsApp, those communications occur outside this website under your chosen provider’s policies.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export function TermsPage() {
  useSeo('Terms and Conditions', 'Terms and conditions for using the Travel Info Centre (TIC) website.');

  return (
    <div>
      <PageHero
        title="Terms & Conditions"
        subtitle="Usage guidelines for sample fleet listings, indicative tariffs, and tour itineraries."
        breadcrumb="Terms & Conditions"
      />
      <section className="py-16 bg-white">
        <div className="mx-auto max-w-3xl px-5 sm:px-6 lg:px-8 space-y-8 text-[15px] leading-relaxed text-[#102C52]/80">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              1. Indicative Information Only
            </h2>
            <p>
              Vehicle categories, passenger capacities, photographs, tour itineraries, hotel tiers, and tariff bands displayed across this site are representative placeholder data prepared for demonstration purposes. They do not represent guaranteed availability or binding commercial offers.
            </p>
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              2. Enquiries & Confirmations
            </h2>
            <p>
              Submitting an enquiry form saves a request and returns a reference. Real travel bookings, vehicle assignments, toll/parking arrangements, and cancellation terms are confirmed directly with {COMPANY.name}.
            </p>
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#102C52] mb-2">
              3. Contact for Clarifications
            </h2>
            <p>
              For official tariff quotations or booking policies, please contact {COMPANY.name} in Varanasi at {COMPANY.phones.join(', ')} or write to {COMPANY.email}.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
