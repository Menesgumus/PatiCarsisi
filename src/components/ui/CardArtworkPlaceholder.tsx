'use client';

import type { CardCategory, CardId, SpecialEventId } from '@/types';

const PALETTE: Record<
  CardCategory,
  { bg: string; ring: string; accent: string; soft: string; ink: string }
> = {
  POSITIVE: {
    bg: '#EAF5ED',
    ring: '#51725D',
    accent: '#3D7A52',
    soft: '#CBE6D2',
    ink: '#245234',
  },
  NEGATIVE: {
    bg: '#FDEEEE',
    ring: '#C9555A',
    accent: '#B44247',
    soft: '#F8D0D2',
    ink: '#7D2328',
  },
  CHOICE: {
    bg: '#F4EDFC',
    ring: '#865BB8',
    accent: '#6F42A3',
    soft: '#E3D3F7',
    ink: '#4D2B75',
  },
  SHARED: {
    bg: '#EAF6F9',
    ring: '#2F849A',
    accent: '#236D80',
    soft: '#CBE8F0',
    ink: '#1A5260',
  },
  REWARD: {
    bg: '#FFF6DF',
    ring: '#B88D49',
    accent: '#D49A28',
    soft: '#F6E0A6',
    ink: '#745012',
  },
  SPECIAL_EVENT: {
    bg: '#FFF2E6',
    ring: '#D97834',
    accent: '#C46221',
    soft: '#FAD7BA',
    ink: '#7E3C11',
  },
};

export function CardArtworkPlaceholder({
  category,
  cardId,
  eventId,
}: {
  category: CardCategory;
  cardId?: CardId;
  eventId?: SpecialEventId;
}) {
  const c = PALETTE[category];

  return (
    <svg
      viewBox="0 0 260 150"
      className="h-full w-full"
      aria-hidden="true"
    >
      <rect width="260" height="150" rx="16" fill={c.bg} />
      <rect
        x="7"
        y="7"
        width="246"
        height="136"
        rx="12"
        fill="none"
        stroke={c.ring}
        strokeWidth="2"
        strokeDasharray="6 4"
        opacity="0.6"
      />
      <circle cx="130" cy="75" r="46" fill={c.soft} opacity="0.85" />
      <circle
        cx="130"
        cy="75"
        r="54"
        fill="none"
        stroke={c.ring}
        strokeWidth="1.5"
        opacity="0.35"
      />

      {/* Decorative corner sparkles */}
      <circle cx="42" cy="34" r="5" fill={c.accent} opacity="0.35" />
      <circle cx="218" cy="34" r="4" fill={c.accent} opacity="0.35" />
      <circle cx="44" cy="116" r="4" fill={c.accent} opacity="0.25" />
      <circle cx="216" cy="116" r="5" fill={c.accent} opacity="0.25" />

      {eventId === 'flower-festival' ? (
        <g transform="translate(130 75)">
          {[0, 60, 120, 180, 240, 300].map((deg) => (
            <ellipse
              key={deg}
              cx="0"
              cy="-20"
              rx="10"
              ry="18"
              fill={deg % 120 === 0 ? '#E88378' : '#F4C55F'}
              stroke={c.ink}
              strokeWidth="1.8"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="11" fill="#FFFBF2" stroke={c.ink} strokeWidth="2" />
          <circle cx="0" cy="0" r="5" fill={c.accent} />
        </g>
      ) : eventId === 'night-market' ? (
        <g transform="translate(130 75)">
          <path d="M-38 -20 Q0 -34 38 -20" fill="none" stroke={c.ink} strokeWidth="2.5" />
          {[-24, 0, 24].map((x, idx) => (
            <g key={x} transform={`translate(${x} ${idx === 1 ? -14 : -8})`}>
              <line x1="0" y1="-10" x2="0" y2="0" stroke={c.ink} strokeWidth="2" />
              <ellipse
                cx="0"
                cy="12"
                rx="11"
                ry="14"
                fill={idx === 1 ? '#F6B94E' : '#EB7D49'}
                stroke={c.ink}
                strokeWidth="2"
              />
              <line x1="-8" y1="12" x2="8" y2="12" stroke={c.ink} strokeWidth="1.2" opacity="0.6" />
            </g>
          ))}
          <path d="M-26 26 H26 L22 36 H-22 Z" fill={c.accent} stroke={c.ink} strokeWidth="2" />
        </g>
      ) : category === 'POSITIVE' ? (
        <g transform="translate(130 75)">
          <circle cx="-16" cy="8" r="18" fill="#F4C55F" stroke={c.ink} strokeWidth="2.5" />
          <circle cx="14" cy="-4" r="20" fill="#FCE08B" stroke={c.ink} strokeWidth="2.5" />
          <path
            d="M8 -10 L14 -20 L20 -10 L14 4 Z"
            fill="#51725D"
            opacity="0.8"
          />
          <path
            d="M-24 -22 L-20 -14 L-12 -14 L-18 -8 L-16 0 L-24 -5 L-32 0 L-30 -8 L-36 -14 L-28 -14 Z"
            fill="#3D7A52"
            opacity="0.7"
          />
        </g>
      ) : category === 'NEGATIVE' ? (
        <g transform="translate(130 75)">
          <path
            d="M-24 6 Q-28 -14 -8 -18 Q4 -28 22 -14 Q34 -10 28 8 Q26 16 14 16 H-16 Q-24 16 -24 6 Z"
            fill="#FFFBF2"
            stroke={c.ink}
            strokeWidth="2.5"
          />
          <path
            d="M-4 -4 L-12 16 H-2 L-8 34 L12 10 H2 L8 -4 Z"
            fill="#F4C55F"
            stroke={c.ink}
            strokeWidth="2"
          />
        </g>
      ) : category === 'CHOICE' ? (
        <g transform="translate(130 75)">
          <path d="M-28 24 L-14 0 L-28 -16 H-8 L0 -30 L8 -16 H28 L14 0 L28 24" fill="none" stroke={c.ink} strokeWidth="2.5" strokeLinejoin="round" />
          <circle cx="-22" cy="-12" r="12" fill="#E3D3F7" stroke={c.ink} strokeWidth="2.2" />
          <circle cx="22" cy="-12" r="12" fill="#F6E0A6" stroke={c.ink} strokeWidth="2.2" />
          <circle cx="0" cy="20" r="9" fill={c.accent} />
        </g>
      ) : category === 'SHARED' ? (
        <g transform="translate(130 75)">
          <circle cx="-18" cy="-4" r="17" fill="#CBE8F0" stroke={c.ink} strokeWidth="2.4" />
          <circle cx="18" cy="-4" r="17" fill="#F8D9E0" stroke={c.ink} strokeWidth="2.4" />
          <path
            d="M-6 14 C-14 4 -2 0 0 8 C2 0 14 4 6 14 L0 22 Z"
            fill="#C9555A"
            stroke={c.ink}
            strokeWidth="1.8"
          />
        </g>
      ) : (
        <g transform="translate(130 75)">
          <rect x="-24" y="-12" width="48" height="36" rx="8" fill="#FFFBF2" stroke={c.ink} strokeWidth="2.5" />
          <rect x="-28" y="-20" width="56" height="12" rx="4" fill="#F4C55F" stroke={c.ink} strokeWidth="2.5" />
          <line x1="0" y1="-20" x2="0" y2="24" stroke="#B88D49" strokeWidth="5" />
          <path d="M0 -20 C-14 -34 -22 -22 -2 -20 C18 -22 14 -34 0 -20 Z" fill="#C9555A" stroke={c.ink} strokeWidth="2" />
        </g>
      )}

      {cardId && (
        <text
          x="130"
          y="135"
          textAnchor="middle"
          fontSize="11"
          fontWeight="800"
          fill={c.ink}
          opacity="0.7"
        >
          {cardId}
        </text>
      )}
    </svg>
  );
}
