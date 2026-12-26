import React, { useId } from 'react';

/**
 * Self-contained copy of the official Travel Info Centre (TIC), Varanasi circular seal
 * so the staff-portal folder can be extracted cleanly as a standalone app.
 */
export function PortalBrandLogo({
  className = 'h-10 w-10',
  variant = 'badge',
}: {
  className?: string;
  variant?: 'badge' | 'navy';
}) {
  const uid = useId().replace(/:/g, '');
  const topArcId = `sp-top-${uid}`;
  const bottomArcId = `sp-bot-${uid}`;
  const ink = variant === 'navy' ? '#102C52' : '#0B1D35';

  return (
    <svg
      viewBox="0 0 200 200"
      role="img"
      aria-label="Travel Info Centre Logo"
      className={`shrink-0 select-none ${className}`}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <path id={topArcId} d="M 33,112 A 68,68 0 1,1 167,112" fill="none" />
        <path id={bottomArcId} d="M 27,130 A 79,79 0 0,0 173,130" fill="none" />
      </defs>
      {variant === 'badge' && <circle cx="100" cy="100" r="98" fill="#FFFFFF" />}
      <circle cx="100" cy="100" r="94" fill="none" stroke={ink} strokeWidth="3.5" />
      <circle cx="100" cy="100" r="88.5" fill="none" stroke={ink} strokeWidth="1.5" />
      <circle cx="100" cy="100" r="56.5" fill="none" stroke={ink} strokeWidth="2" />
      <text
        fill={ink}
        fontSize="16.5"
        fontWeight="700"
        letterSpacing="1.6"
        fontFamily="'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif"
      >
        <textPath href={`#${topArcId}`} startOffset="50%" textAnchor="middle">
          TRAVEL INFO CENTRE
        </textPath>
      </text>
      <text
        fill={ink}
        fontSize="17"
        fontWeight="700"
        letterSpacing="1.8"
        fontFamily="'Plus Jakarta Sans', 'Helvetica Neue', Arial, sans-serif"
      >
        <textPath href={`#${bottomArcId}`} startOffset="50%" textAnchor="middle">
          VARANASI
        </textPath>
      </text>
      <g fill={ink} aria-hidden="true">
        <polygon points="36,125 38.2,131.2 44.8,131.2 39.5,135.1 41.5,141.3 36,137.4 30.5,141.3 32.5,135.1 27.2,131.2 33.8,131.2" />
        <polygon points="164,125 166.2,131.2 172.8,131.2 167.5,135.1 169.5,141.3 164,137.4 158.5,141.3 160.5,135.1 155.2,131.2 161.8,131.2" />
        <path d="M 55,83 C 62,71 74,62 86,60 L 87,66 C 81,67 77,69 75,72 L 75,131 L 78,137 L 66,137 L 69,131 L 69,75 C 65,78 61,81 58,86 Z" />
        <path d="M 90,54 L 110,54 L 110,59 L 105,60 L 105,141 L 110,142 L 110,147 L 90,147 L 90,142 L 95,141 L 95,60 L 90,59 Z" />
        <path d="M 142,84 C 139,71 134,65 128,65 C 122,65 119,77 119,101 C 119,124 123,135 129,135 C 135,135 140,127 143,115 L 147,118 C 143,134 136,142 127,142 C 117,142 112,126 112,101 C 112,74 118,59 128,59 C 135,59 141,65 145,78 L 142,84 Z" />
      </g>
    </svg>
  );
}
