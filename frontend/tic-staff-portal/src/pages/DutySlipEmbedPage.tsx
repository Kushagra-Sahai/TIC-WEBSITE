import React from 'react';

export type DutySlipSection = 'register' | 'records' | 'fleet' | 'providers' | 'submissions' | 'users';

const DUTY_SLIP_PAGES: Record<DutySlipSection, { title: string; src: string }> = {
  register: { title: 'Duty Slip Register', src: '/duty-slip/?portalEmbed=1' },
  records: { title: 'Duty Slip Records and Exports', src: '/duty-slip/?portalEmbed=1#duty-slip-records' },
  fleet: { title: 'Duty Slip Fleet and Drivers', src: '/duty-slip/admin.html?portalEmbed=1#duty-slip-fleet' },
  providers: { title: 'Car Providers, Cars and Drivers', src: '/duty-slip/providers.html?portalEmbed=1' },
  submissions: { title: 'Driver Submission Monitor', src: '/duty-slip/admin.html?portalEmbed=1#duty-slip-submissions' },
  users: { title: 'Duty Slip User Accounts', src: '/duty-slip/employees.html?portalEmbed=1' },
};

export function DutySlipEmbedPage({ section }: { section: DutySlipSection }) {
  const page = DUTY_SLIP_PAGES[section];
  return (
    <section className="-m-4 min-w-0 sm:-m-6 lg:-m-8">
      <iframe
        key={page.src}
        title={page.title}
        src={page.src}
        className="block w-full border-0 bg-white"
        style={{ height: 'calc(100vh - 146px)', minHeight: 720 }}
        allow="camera; geolocation"
        referrerPolicy="same-origin"
      />
    </section>
  );
}
