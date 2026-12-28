import { useId } from 'react';
import type { FilamentFinish } from '../types/filament';

interface FilamentSpoolGraphicProps {
  colorHex: string;
  finish?: FilamentFinish;
  percentRemaining?: number;
  size?: number;
  variant?: 'spool' | 'swatch';
  className?: string;
}

function shiftHex(hex: string, amount: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const num = parseInt(clean, 16);
  const clamp = (v: number) => Math.max(0, Math.min(255, v));
  const r = clamp(((num >> 16) & 255) + amount);
  const g = clamp(((num >> 8) & 255) + amount);
  const b = clamp((num & 255) + amount);
  return `rgb(${r}, ${g}, ${b})`;
}

export function FilamentSpoolGraphic({
  colorHex,
  finish = 'basic',
  percentRemaining = 1,
  size = 68,
  variant = 'spool',
  className = '',
}: FilamentSpoolGraphicProps) {
  const uid = useId().replace(/:/g, '');
  const clamped = Math.max(0.04, Math.min(1, percentRemaining));

  // Inner cardboard core radius = 19, full outer filament radius = 40
  const coreR = 19;
  const maxFilR = 40;
  const currentFilR = coreR + (maxFilR - coreR) * Math.sqrt(clamped);

  const highlight = finish === 'silk' ? shiftHex(colorHex, 65) : shiftHex(colorHex, finish === 'matte' ? 18 : 34);
  const shadow = finish === 'silk' ? shiftHex(colorHex, -52) : shiftHex(colorHex, finish === 'matte' ? -24 : -36);

  // Subtle strand lines inside wound area
  const strandRadii: number[] = [];
  for (let r = coreR + 2.5; r < currentFilR - 1; r += 3.1) {
    strandRadii.push(Number(r.toFixed(1)));
  }

  if (variant === 'swatch') {
    return (
      <div
        className={`relative overflow-hidden rounded-xl border border-black/10 ${className}`}
        style={{
          background:
            finish === 'silk'
              ? `linear-gradient(135deg, ${shadow} 0%, ${colorHex} 32%, ${highlight} 50%, ${colorHex} 68%, ${shadow} 100%)`
              : finish === 'matte'
                ? `linear-gradient(160deg, ${highlight} 0%, ${colorHex} 55%, ${shadow} 100%)`
                : `linear-gradient(145deg, ${highlight} 0%, ${colorHex} 45%, ${shadow} 100%)`,
        }}
        aria-hidden="true"
      >
        {/* Subtle horizontal 3D-printed filament layer lines */}
        <svg className="h-full w-full opacity-25" preserveAspectRatio="none" viewBox="0 0 120 80">
          <defs>
            <pattern id={`layers-${uid}`} width="120" height="4" patternUnits="userSpaceOnUse">
              <line x1="0" y1="0.8" x2="120" y2="0.8" stroke="#ffffff" strokeWidth="0.6" strokeOpacity="0.45" />
              <line x1="0" y1="2.8" x2="120" y2="2.8" stroke="#000000" strokeWidth="0.6" strokeOpacity="0.35" />
            </pattern>
          </defs>
          <rect width="120" height="80" fill={`url(#layers-${uid})`} />
        </svg>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              finish === 'silk'
                ? 'radial-gradient(circle at 28% 22%, rgba(255,255,255,0.45) 0%, transparent 52%)'
                : 'radial-gradient(circle at 25% 20%, rgba(255,255,255,0.18) 0%, transparent 58%)',
          }}
        />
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

        <linearGradient id={`filament-${uid}`} x1="15%" y1="12%" x2="85%" y2="88%">
          {finish === 'silk' ? (
            <>
              <stop offset="0%" stopColor={shadow} />
              <stop offset="28%" stopColor={colorHex} />
              <stop offset="48%" stopColor={highlight} />
              <stop offset="68%" stopColor={colorHex} />
              <stop offset="100%" stopColor={shadow} />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor={highlight} />
              <stop offset="52%" stopColor={colorHex} />
              <stop offset="100%" stopColor={shadow} />
            </>
          )}
        </linearGradient>

        <radialGradient id={`core-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="55%" stopColor="#B89F82" />
          <stop offset="100%" stopColor="#8E7558" />
        </radialGradient>

        <mask id={`cutouts-${uid}`}>
          <rect width="100" height="100" fill="white" />
          {/* 3 realistic curved spool flange viewing windows */}
          <path d="M 50 50 L 34 11 A 42 42 0 0 1 66 11 Z" fill="black" transform="rotate(0 50 50)" opacity="0.22" />
          <circle cx="50" cy="50" r="14" fill="black" />
        </mask>
      </defs>

      {/* Subtle outer ring for crisp edge separation on white cards */}
      <circle cx="50" cy="50" r="47.5" fill="#1A1D22" />

      {/* Wound filament cavity base (shows dark recessed interior when low) */}
      <circle cx="50" cy="50" r={maxFilR + 2.5} fill="#2E333B" />

      {/* Dynamic filament mass proportional to remaining weight */}
      <circle cx="50" cy="50" r={currentFilR} fill={`url(#filament-${uid})`} stroke="rgba(0,0,0,0.16)" strokeWidth="0.6" />

      {/* Concentric wound filament strands */}
      {strandRadii.map((r) => (
        <circle
          key={r}
          cx="50"
          cy="50"
          r={r}
          fill="none"
          stroke={finish === 'silk' ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.14)'}
          strokeWidth="0.55"
        />
      ))}

      {/* Subtle silk/gloss specular reflection arc */}
      {finish !== 'matte' && (
        <path
          d={`M ${50 - currentFilR * 0.68} ${50 - currentFilR * 0.45} A ${currentFilR * 0.82} ${currentFilR * 0.82} 0 0 1 ${50 + currentFilR * 0.35} ${50 - currentFilR * 0.72}`}
          fill="none"
          stroke="rgba(255,255,255,0.38)"
          strokeWidth={finish === 'silk' ? '2.2' : '1.2'}
          strokeLinecap="round"
        />
      )}

      {/* Spool outer polycarbonate flange ring */}
      <circle cx="50" cy="50" r="44.2" fill="none" stroke={`url(#flange-${uid})`} strokeWidth="6.4" />
      <circle cx="50" cy="50" r="47.2" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="0.6" />

      {/* Spool flange structural spokes (subtle translucent frame over wound filament) */}
      <g opacity="0.92">
        {[0, 120, 240].map((angle) => (
          <g key={angle} transform={`rotate(${angle} 50 50)`}>
            <rect x="46.6" y="7" width="6.8" height="17" rx="1.6" fill="#2A2F36" />
            <circle cx="50" cy="11.5" r="1.25" fill="#14171A" />
          </g>
        ))}
      </g>

      {/* Inner cardboard / ABS hub ring */}
      <circle cx="50" cy="50" r={coreR} fill={`url(#core-${uid})`} stroke="#1C2026" strokeWidth="1.2" />
      <circle cx="50" cy="50" r="15.8" fill="#1E2228" />

      {/* Center AMS spindle bore + keying notch */}
      <circle cx="50" cy="50" r="11.5" fill="var(--vault-surface)" stroke="rgba(0,0,0,0.18)" strokeWidth="0.8" />
      <rect x="48.2" y="37" width="3.6" height="4" rx="0.8" fill="var(--vault-surface)" />

      {/* Tiny rim notch mark to make it read like a Bambu/AMS reusable spool */}
      <circle cx="50" cy="50" r="41" fill="none" stroke="rgba(0,0,0,0.22)" strokeWidth="0.8" />
    </svg>
  );
}
