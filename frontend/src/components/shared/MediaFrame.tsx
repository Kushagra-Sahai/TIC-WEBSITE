import React, { useState } from 'react';
import { Compass } from 'lucide-react';
import { cn } from '../../lib/utils';

interface MediaFrameProps {
  src?: string;
  alt: string;
  className?: string;
  silhouetteType?: 'traveller' | 'minibus' | 'coach' | 'economy';
  label?: string;
  sublabel?: string;
  priority?: boolean;
}

function VehicleSchematic({ type, label, sublabel }: { type: 'traveller' | 'minibus' | 'coach' | 'economy'; label?: string; sublabel?: string }) {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center bg-[#0B1D35] px-6 py-8 text-center">
      <svg
        viewBox="0 0 280 96"
        className="w-full max-w-[240px] h-auto text-[#C8A65D]"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        aria-hidden="true"
      >
        {type === 'economy' && (
          <>
            <path d="M22 66h236" />
            <path d="M28 66V52c0-4 3-7 7-8l28-6 26-17c5-3 11-5 18-5h60c8 0 15 3 21 8l20 14 26 5c6 1 10 6 10 12v11" />
            <path d="M90 38h46V23h-28l-18 15zM144 38h48l-18-15h-30v15z" strokeOpacity="0.65" />
            <circle cx="72" cy="68" r="12" fill="#102C52" />
            <circle cx="72" cy="68" r="5" strokeOpacity="0.7" />
            <circle cx="204" cy="68" r="12" fill="#102C52" />
            <circle cx="204" cy="68" r="5" strokeOpacity="0.7" />
          </>
        )}
        {type === 'traveller' && (
          <>
            <path d="M24 68V34c0-6 5-11 11-11h148c11 0 22 5 30 14l26 17c5 3 8 8 8 14v0" />
            <path d="M24 68h223" />
            <path d="M52 33h32v18H52zM94 33h32v18H94zM136 33h32v18h-32zM178 33h24l20 18h-44z" strokeOpacity="0.65" />
            <circle cx="72" cy="70" r="12" fill="#102C52" />
            <circle cx="72" cy="70" r="5" strokeOpacity="0.7" />
            <circle cx="204" cy="70" r="12" fill="#102C52" />
            <circle cx="204" cy="70" r="5" strokeOpacity="0.7" />
          </>
        )}
        {type === 'minibus' && (
          <>
            <rect x="20" y="20" width="234" height="50" rx="8" />
            <path d="M40 31h34v18H40zM84 31h34v18H84zM128 31h34v18h-34zM172 31h34v18h-34zM216 31h28v22h-28z" strokeOpacity="0.65" />
            <circle cx="70" cy="72" r="12" fill="#102C52" />
            <circle cx="70" cy="72" r="5" strokeOpacity="0.7" />
            <circle cx="204" cy="72" r="12" fill="#102C52" />
            <circle cx="204" cy="72" r="5" strokeOpacity="0.7" />
          </>
        )}
        {type === 'coach' && (
          <>
            <rect x="12" y="16" width="256" height="54" rx="7" />
            <path d="M28 28h36v18H28zM72 28h36v18H72zM116 28h36v18h-36zM160 28h36v18h-36zM204 28h36v18h-36z" strokeOpacity="0.65" />
            <path d="M24 55h232" strokeOpacity="0.35" strokeDasharray="4 4" />
            <circle cx="62" cy="72" r="12" fill="#102C52" />
            <circle cx="62" cy="72" r="5" strokeOpacity="0.7" />
            <circle cx="192" cy="72" r="12" fill="#102C52" />
            <circle cx="192" cy="72" r="5" strokeOpacity="0.7" />
            <circle cx="222" cy="72" r="12" fill="#102C52" />
            <circle cx="222" cy="72" r="5" strokeOpacity="0.7" />
          </>
        )}
      </svg>
      {label && (
        <p className="mt-4 font-display text-xl font-semibold text-white">
          {label}
        </p>
      )}
      {sublabel && (
        <p className="mt-1 text-xs tracking-wide text-[#C8A65D]">
          {sublabel}
        </p>
      )}
    </div>
  );
}

export function MediaFrame({
  src,
  alt,
  className,
  silhouetteType,
  label,
  sublabel,
  priority = false,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);

  if (silhouetteType) {
    return (
      <div className={cn('relative overflow-hidden bg-[#0B1D35]', className)}>
        <VehicleSchematic type={silhouetteType} label={label} sublabel={sublabel} />
      </div>
    );
  }

  return (
    <div className={cn('relative overflow-hidden bg-[#0B1D35]', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          loading={priority ? 'eager' : 'lazy'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-center transition-transform duration-500"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#0B1D35] to-[#1B3B68] p-6 text-center text-white">
          <Compass className="h-8 w-8 text-[#C8A65D] mb-2" aria-hidden="true" />
          <p className="font-display text-lg font-medium">{label || alt}</p>
        </div>
      )}
    </div>
  );
}
