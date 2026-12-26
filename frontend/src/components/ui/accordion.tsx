import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface AccordionEntry {
  id: string;
  title: string;
  meta?: string;
  content: React.ReactNode;
}

export function Accordion({ items, className }: { items: AccordionEntry[]; className?: string }) {
  const [openId, setOpenId] = useState<string | null>(items[0]?.id ?? null);

  return (
    <div className={cn('divide-y divide-[#102C52]/12 border-y border-[#102C52]/12', className)}>
      {items.map((item) => {
        const isOpen = openId === item.id;
        return (
          <div key={item.id}>
            <button
              type="button"
              onClick={() => setOpenId(isOpen ? null : item.id)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-4 py-5 text-left transition-colors hover:text-[#A8873F] cursor-pointer"
            >
              <div className="min-w-0">
                {item.meta && (
                  <p className="text-xs font-medium tracking-wide text-[#A8873F] mb-1">
                    {item.meta}
                  </p>
                )}
                <span className="text-base md:text-lg font-medium text-[#102C52]">
                  {item.title}
                </span>
              </div>
              <ChevronDown
                className={cn(
                  'h-5 w-5 shrink-0 text-[#C8A65D] transition-transform duration-200',
                  isOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>
            <div
              className={cn(
                'grid transition-all duration-200',
                isOpen ? 'grid-rows-[1fr] pb-6 opacity-100' : 'grid-rows-[0fr] opacity-0'
              )}
            >
              <div className="overflow-hidden text-sm md:text-[15px] leading-relaxed text-[#102C52]/75 max-w-3xl">
                {item.content}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
