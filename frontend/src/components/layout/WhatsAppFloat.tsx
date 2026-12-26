import React from 'react';
import { MessageCircle } from 'lucide-react';
import { COMPANY } from '../../data/company';
import { buildWhatsAppUrl } from '../../lib/utils';

export function WhatsAppFloat() {
  return (
    <a
      href={buildWhatsAppUrl(COMPANY.primaryMobile, COMPANY.whatsappMessage)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with Travel Info Centre on WhatsApp"
      className="fixed bottom-4 right-4 z-30 flex h-11 w-11 items-center justify-center rounded-full bg-[#102C52] text-[#C8A65D] border border-[#C8A65D]/60 shadow-lg transition-transform duration-200 hover:scale-105 hover:bg-[#0B1D35]"
    >
      <MessageCircle className="h-5 w-5" aria-hidden="true" />
    </a>
  );
}
