import { useId } from 'react';
import type { FilamentColorMode, FilamentFinish, FilamentLook } from '../types/filament';

interface FilamentSpoolGraphicProps {
  colorHex: string;
  secondaryColorHex?: string;
  tertiaryColorHex?: string;
  colorMode?: FilamentColorMode;
  transparencyPercent?: number;
  filamentLook?: FilamentLook;
  glitterColorHex?: string;
  finish?: FilamentFinish;
  percentRemaining?: number;
  size?: number;
  variant?: 'spool' | 'swatch';
  className?: string;
}

function colorWithOpacity(hex: string, opacity: number): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function getColorStops(
  mode: FilamentColorMode,
  first: string,
  second?: string,
  third?: string,
): Array<{ color: string; offset: number }> {
  if (mode === 'dual' && second) {
    return [
      { color: first, offset: 0 }, { color: first, offset: 50 },
      { color: second, offset: 50 }, { color: second, offset: 100 },
    ];
  }
  if (mode === 'triple' && second && third) {
    return [
      { color: first, offset: 0 }, { color: first, offset: 33 },
      { color: second, offset: 33 }, { color: second, offset: 66 },
      { color: third, offset: 66 }, { color: third, offset: 100 },
    ];
  }
  if (mode === 'gradient' && second) {
    return [{ color: first, offset: 0 }, { color: second, offset: 100 }];
  }
  return [{ color: first, offset: 0 }, { color: first, offset: 100 }];
}

export function FilamentSpoolGraphic({
  colorHex,
  secondaryColorHex,
  tertiaryColorHex,
  colorMode = 'solid',
  transparencyPercent = 0,
  filamentLook,
  glitterColorHex = '#FFFFFF',
  finish = 'basic',
  percentRemaining = 1,
  size = 68,
  variant = 'spool',
  className = '',
}: FilamentSpoolGraphicProps) {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0.04, Math.min(1, percentRemaining));
  const opacity = 1 - Math.max(0, Math.min(100, transparencyPercent)) / 100;
  const look = filamentLook ?? (finish === 'silk' ? 'shiny' : 'plain');
  const stops = getColorStops(colorMode, colorHex, secondaryColorHex, tertiaryColorHex);
  const coreR = 19;
  const maxFilR = 40;
  const currentFilR = coreR + (maxFilR - coreR) * Math.sqrt(clamped);
  const strandRadii: number[] = [];
  for (let r = coreR + 2.5; r < currentFilR - 1; r += 3.1) {
    strandRadii.push(Number(r.toFixed(1)));
  }

  if (variant === 'swatch') {
    const swatchStops = stops.map(({ color, offset }) =>
      `${colorWithOpacity(color, opacity)} ${offset}%`,
    );
    const background = `linear-gradient(90deg, ${swatchStops.join(', ')})`;
    return (
      <div
        className={`relative overflow-hidden rounded-xl border border-black/10 ${className}`}
        style={{ background }}
        aria-hidden="true"
      >
        <svg className="h-full w-full opacity-25" preserveAspectRatio="none" viewBox="0 0 120 80">
          <defs>
            <pattern id={`layers-${uid}`} width="120" height="4" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0.8" x2="120" y2="0.8" stroke="#ffffff" strokeWidth="0.6" strokeOpacity="0.45" />
              <line x1="0" y1="2.8" x2="120" y2="2.8" stroke="#000000" strokeWidth="0.6" strokeOpacity="0.35" />
            </pattern>
          </defs>
          <rect width="120" height="80" fill={`url(#layers-${uid})`} />
        </svg>
        {look === 'shiny' && (
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_28%_22%,rgba(255,255,255,0.45),transparent_52%)]" />
        )}
        {look === 'glitter' && (
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `radial-gradient(circle, ${glitterColorHex} 1px, transparent 1.5px)`,
              backgroundSize: '13px 11px',
              opacity: opacity * 0.9,
            }}
          />
        )}
      </div>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={`shrink-0 ${className}`}
      role="img"
      aria-label={`Filament spool graphic at ${Math.round(clamped * 100)}% remaining`}
    >
      <defs>
        <radialGradient id={`flange-${uid}`} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#3C424B" />
          <stop offset="65%" stopColor="#262A30" />
          <stop offset="100%" stopColor="#1A1D22" />
        </radialGradient>
        <linearGradient id={`filament-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          {stops.map(({ color, offset }, index) => (
            <stop key={`${offset}-${index}`} offset={`${offset}%`} stopColor={color} stopOpacity={opacity} />
          ))}
        </linearGradient>
        <radialGradient id={`core-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#B89F82" />
          <stop offset="100%" stopColor="#8E7558" />
        </radialGradient>
        <clipPath id={`filament-clip-${uid}`}>
          <circle cx="50" cy="50" r={currentFilR} />
        </clipPath>
      </defs>

      <circle cx="50" cy="50" r="47.5" fill="#1A1D22" />
      <circle cx="50" cy="50" r={maxFilR + 2.5} fill="#2E333B" />
      <circle cx="50" cy="50" r={currentFilR} fill={`url(#filament-${uid})`} stroke="rgba(0,0,0,0.16)" strokeWidth="0.6" />

      {strandRadii.map((r) => (
        <circle
          key={r}
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={look === 'shiny' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)'}
          strokeWidth="0.55"
        />
      ))}

      {look === 'glitter' && (
        <g clipPath={`url(#filament-clip-${uid})`} opacity={opacity}>
          {Array.from({ length: 28 }, (_, index) => {
            const x = 14 + ((index * 37) % 72);
            const y = 13 + ((index * 53) % 74);
            if (Math.hypot(x - 50, y - 50) > currentFilR - 2) return null;
            return (
              <circle
                key={index}
                cx={x}
                cy={y}
                r={index % 4 === 0 ? 1.25 : 0.8}
                fill={glitterColorHex}
                opacity={index % 3 === 0 ? 0.95 : 0.72}
              />
            );
          })}
        </g>
      )}

      {look === 'shiny' && (
        <path
          d={`M ${50 - currentFilR * 0.68} ${50 - currentFilR * 0.45} A ${currentFilR * 0.82} ${currentFilR * 0.82} 0 0 1 ${50 + currentFilR * 0.35} ${50 - currentFilR * 0.72}`}
          fill="none"
          stroke="rgba(255,255,255,0.38)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      <circle cx="50" cy="50" r="44.2" fill="none" stroke={`url(#flange-${uid})`} strokeWidth="6.4" />
      <circle cx="50" cy="50" r="47.2" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6" />
      <g opacity="0.92">
        {[0, 120, 240].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 50 50)`}>
            <rect x="46.6" y="7" width="6.8" height="17" rx="1.6" fill="#2A2F36" />
            <circle cx="50" cy="11.5" r="1.25" fill="#14171A" />
          </g>
        ))}
      </g>
      <circle cx="50" cy="50" r={coreR} fill={`url(#core-${uid})`} stroke="#1C2026" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="15.8" fill="#1E2228" />
      <circle cx="50" cy="50" r="11.5" fill="var(--vault-surface)" stroke="rgba(0,0,0,0.18)" strokeWidth="0.8" />
      <rect x="48.2" y="37" width="3.6" height="4" rx="0.8" fill="var(--vault-surface)" />
      <circle cx="50" cy="50" r="41" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="0.8" />
    </svg>
  );
}
