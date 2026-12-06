import { useId } from 'react';

interface SuperEditLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showWordmark?: boolean;
  showTagline?: boolean;
  tagline?: string;
}

export function SuperEditLogo({
  size = 'md',
  showWordmark = true,
  showTagline = false,
  tagline = 'AI Video & Shorts Studio',
}: SuperEditLogoProps) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `se-bg-${uid}`;
  const accentGradId = `se-accent-${uid}`;

  const iconDims =
    size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-14 h-14' : 'w-9 h-9';
  const titleSize =
    size === 'sm' ? 'text-sm' : size === 'lg' ? 'text-2xl' : 'text-base';

  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconDims} shrink-0`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={bgGradId} x1="2" y1="2" x2="46" y2="46" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7C3AED" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#0EA5E9" />
          </linearGradient>
          <linearGradient id={accentGradId} x1="12" y1="12" x2="38" y2="38" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>
        </defs>

        {/* Cinema squircle housing */}
        <rect x="2" y="2" width="44" height="44" rx="12" fill={`url(#${bgGradId})`} />
        <rect
          x="3"
          y="3"
          width="42"
          height="42"
          rx="11"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.2"
        />

        {/* Subtle editor timeline tick bars at bottom */}
        <rect x="11" y="36.5" width="7" height="2.2" rx="1.1" fill="rgba(255,255,255,0.45)" />
        <rect x="20" y="36.5" width="11" height="2.2" rx="1.1" fill="rgba(255,255,255,0.85)" />
        <rect x="33" y="36.5" width="4" height="2.2" rx="1.1" fill="rgba(255,255,255,0.45)" />

        {/* Precision Play Triangle with clean editing slice */}
        <path
          d="M16.5 14.5C16.5 13.15 17.98 12.32 19.13 13.02L32.4 21.12C33.49 21.79 33.49 23.38 32.4 24.05L19.13 32.15C17.98 32.85 16.5 32.02 16.5 30.67V14.5Z"
          fill={`url(#${accentGradId})`}
        />

        {/* Diagonal editing cut line across play icon */}
        <path
          d="M20.5 31.8L29.2 15.8"
          stroke="#1E1B4B"
          strokeOpacity="0.45"
          strokeWidth="2.1"
          strokeLinecap="round"
        />

        {/* Crisp 4-point AI spark symbol in top-right studio corner */}
        <path
          d="M35.5 8.5L36.7 12.1L40.3 13.3L36.7 14.5L35.5 18.1L34.3 14.5L30.7 13.3L34.3 12.1L35.5 8.5Z"
          fill="#E0F2FE"
        />
      </svg>

      {showWordmark && (
        <div className="min-w-0 leading-tight">
          <div
            className={`${titleSize} font-extrabold tracking-tight font-display whitespace-nowrap bg-gradient-to-r from-white via-indigo-100 to-sky-300 bg-clip-text text-transparent`}
          >
            SUPER EDIT
          </div>
          {showTagline && (
            <div className="text-[11px] font-medium text-slate-400 tracking-wide whitespace-nowrap mt-0.5">
              {tagline}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
