/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH FOR FILAMENTVAULT COLORS
 * ============================================================================
 * Change the 5 hex codes in DEFAULT_PALETTE below to re-theme the entire app
 * (both light and dark modes, headers, nav bar, buttons, filters, modals, and
 * highlights). You can also edit them live in the Account tab -> Color scheme.
 */

export interface ColorPalette {
  /** Slot 1: Lightest background / crisp text in dark mode */
  base: string;
  /** Slot 2: Soft muted surface tint / secondary text in dark mode */
  mist: string;
  /** Slot 3: Mid-tone accent / subtle interactive fills */
  mid: string;
  /** Slot 4: Deep primary brand band & structural anchor */
  deep: string;
  /** Slot 5: Brightest highlight / primary action color */
  vivid: string;
}

export type ThemeMode = 'light' | 'dark';

/** Active default palette — edit these 5 hex codes to re-theme everything. */
export const DEFAULT_PALETTE: ColorPalette = {
  base: '#A4ABBD',
  mist: '#707788',
  mid: '#61313C',
  deep: '#2A4063',
  vivid: '#96606B',
};

export interface PalettePreset {
  id: string;
  name: string;
  palette: ColorPalette;
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'navy-burgundy',
    name: 'Navy & Burgundy',
    palette: DEFAULT_PALETTE,
  },
  {
    id: 'ocean-teal',
    name: 'Ocean Teal',
    palette: {
      base: '#EAEBED',
      mist: '#A3BAC3',
      mid: '#5292A6',
      deep: '#006989',
      vivid: '#01A7C2',
    },
  },
  {
    id: 'harbor-amber',
    name: 'Harbor & Amber',
    palette: {
      base: '#E7F1F6',
      mist: '#86BBD8',
      mid: '#33658A',
      deep: '#2F4858',
      vivid: '#F6AE2D',
    },
  },
  {
    id: 'violet-horizon',
    name: 'Violet Horizon',
    palette: {
      base: '#EEF1F8',
      mist: '#BC86D9',
      mid: '#7489E6',
      deep: '#007465',
      vivid: '#008BE2',
    },
  },
];

export const PALETTE_STORAGE_KEY = 'filamentvault_palette_v2';
const CUSTOM_PALETTE_PRESETS_KEY = 'filamentvault_custom_palette_presets_v1';

export const PALETTE_SLOTS: Array<{
  key: keyof ColorPalette;
  label: string;
  role: string;
}> = [
  { key: 'base', label: 'Base', role: 'Canvas & dark text' },
  { key: 'mist', label: 'Mist', role: 'Tints & secondary ink' },
  { key: 'mid', label: 'Mid', role: 'Filters & secondary CTA' },
  { key: 'deep', label: 'Deep', role: 'Headers & nav shell' },
  { key: 'vivid', label: 'Vivid', role: 'Highlights & primary CTA' },
];

// ---------------------------------------------------------------------------
// Color Math Helpers (zero dependencies)
// ---------------------------------------------------------------------------

interface RGB {
  r: number;
  g: number;
  b: number;
}

export function normalizeHex(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    return `#${cleaned[0]}${cleaned[0]}${cleaned[1]}${cleaned[1]}${cleaned[2]}${cleaned[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

function hexToRgb(hex: string): RGB {
  const clean = normalizeHex(hex) ?? '#006989';
  const n = parseInt(clean.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex({ r, g, b }: RGB): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

/** Mix color A toward color B by weight t (0 = all A, 1 = all B). */
function mixHex(a: string, b: string, t: number): string {
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/** Relative WCAG luminance (0 = black, 1 = white). */
function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const light = Math.max(la, lb);
  const dark = Math.min(la, lb);
  return (light + 0.05) / (dark + 0.05);
}

/** Pick whichever of darkInk or lightInk has stronger contrast on bgHex. */
function pickContrastInk(bgHex: string, darkInk = '#0A1E26', lightInk = '#F6F8F9'): string {
  return contrastRatio(bgHex, lightInk) >= contrastRatio(bgHex, darkInk) ? lightInk : darkInk;
}

/** Slightly darken/lighten a hex for hover states depending on its luminance. */
function hoverShade(hex: string): string {
  return relativeLuminance(hex) > 0.35 ? mixHex(hex, '#000000', 0.14) : mixHex(hex, '#FFFFFF', 0.14);
}

/** Ensure readable text color when rendered directly on canvas/surface background. */
function ensureReadableOn(fgHex: string, bgHex: string, fallbackLight: string, fallbackDark: string): string {
  if (contrastRatio(fgHex, bgHex) >= 4.5) return fgHex;
  const target = relativeLuminance(bgHex) > 0.5 ? fallbackDark : fallbackLight;
  for (let step = 0.2; step <= 0.9; step += 0.15) {
    const candidate = mixHex(fgHex, target, step);
    if (contrastRatio(candidate, bgHex) >= 4.5) return candidate;
  }
  return target;
}

// ---------------------------------------------------------------------------
// Theme Variable Derivation
// ---------------------------------------------------------------------------

export function deriveThemeVars(rawPalette: ColorPalette, mode: ThemeMode): Record<string, string> {
  const p: ColorPalette = {
    base: normalizeHex(rawPalette.base) ?? DEFAULT_PALETTE.base,
    mist: normalizeHex(rawPalette.mist) ?? DEFAULT_PALETTE.mist,
    mid: normalizeHex(rawPalette.mid) ?? DEFAULT_PALETTE.mid,
    deep: normalizeHex(rawPalette.deep) ?? DEFAULT_PALETTE.deep,
    vivid: normalizeHex(rawPalette.vivid) ?? DEFAULT_PALETTE.vivid,
  };

  // Ensure light canvas & dark text stay crisp even when the user pastes a mid-tone swatch in Slot 1.
  const effectiveLightCanvas =
    relativeLuminance(p.base) < 0.72 ? mixHex(p.base, '#F6F7FA', 0.78) : p.base;
  const effectiveDarkInk =
    relativeLuminance(p.base) < 0.65 ? mixHex(p.base, '#F4F6FA', 0.72) : p.base;
  const effectiveMistTint =
    relativeLuminance(p.mist) < 0.3 ? mixHex(p.mist, '#D8DCE6', 0.52) : p.mist;

  // Anchor dark ink tinted by the deep palette hue (never pure #000000).
  const deepInk = mixHex(p.deep, '#060A12', 0.74);
  const brightInk = mixHex(effectiveDarkInk, '#FFFFFF', 0.32);

  const deepBand = p.deep;
  const deepBandAlt = mixHex(p.deep, '#070D17', 0.36);
  const bandInk = pickContrastInk(deepBand, deepInk, brightInk);
  const bandAltInk = pickContrastInk(deepBandAlt, deepInk, brightInk);
  const bandSub = mixHex(bandInk, deepBand, 0.22);
  const bandMuted = ensureReadableOn(
    effectiveMistTint,
    deepBand,
    mixHex(effectiveDarkInk, '#FFFFFF', 0.22),
    deepInk,
  );
  const bandAltSub = mixHex(bandAltInk, deepBandAlt, 0.22);
  const bandAltMuted = ensureReadableOn(
    effectiveMistTint,
    deepBandAlt,
    mixHex(effectiveDarkInk, '#FFFFFF', 0.22),
    deepInk,
  );

  const vividInk = pickContrastInk(p.vivid, deepInk, brightInk);
  const midInk = pickContrastInk(p.mid, deepInk, brightInk);

  // Subtle semantic coral-red for low-stock / destructive actions so warnings stay unambiguous.
  const dangerLight = '#B8392E';
  const dangerDark = '#EE786E';

  if (mode === 'light') {
    const canvas = effectiveLightCanvas;
    const surface = mixHex(canvas, '#FFFFFF', 0.56);
    const subtle = mixHex(canvas, p.base, 0.45);
    const filterBg = mixHex(canvas, p.base, 0.58);
    const ink = deepInk;
    const secondary = ensureReadableOn(mixHex(p.deep, p.mist, 0.25), canvas, brightInk, deepInk);
    const muted = ensureReadableOn(p.mist, canvas, brightInk, deepInk);
    const lightBand = mixHex(deepBand, canvas, 0.82);
    const lightBandAlt = mixHex(deepBandAlt, canvas, 0.88);
    const lightBandInk = ensureReadableOn(deepInk, lightBand, brightInk, deepInk);
    const lightBandAltInk = ensureReadableOn(deepInk, lightBandAlt, brightInk, deepInk);
    const lightBandSub = ensureReadableOn(mixHex(p.deep, p.mist, 0.25), lightBand, brightInk, deepInk);
    const lightBandAltSub = ensureReadableOn(mixHex(p.deep, p.mist, 0.25), lightBandAlt, brightInk, deepInk);
    const highlightText = ensureReadableOn(p.vivid, surface, brightInk, mixHex(p.vivid, p.mid, 0.45));
    const accentText = ensureReadableOn(p.deep, canvas, brightInk, deepInk);

    return {
      // Raw 5 swatches (exposed directly for inspection / styling)
      '--palette-base': p.base,
      '--palette-mist': p.mist,
      '--palette-mid': p.mid,
      '--palette-deep': p.deep,
      '--palette-vivid': p.vivid,

      // Surfaces
      '--vault-canvas': canvas,
      '--vault-surface': surface,
      '--vault-subtle': subtle,
      '--vault-filter-bg': filterBg,
      '--vault-filter-ink': deepInk,
      '--vault-border': withAlpha(p.deep, 0.18),
      '--vault-border-strong': withAlpha(p.deep, 0.34),
      '--vault-track': mixHex(p.base, p.mist, 0.72),
      '--vault-backdrop': withAlpha(deepInk, 0.62),

      // Text
      '--vault-ink': ink,
      '--vault-secondary': secondary,
      '--vault-muted': muted,

      // Primary Hero & Alternate Bands
      '--vault-band': lightBand,
      '--vault-band-ink': lightBandInk,
      '--vault-band-sub': lightBandSub,
      '--vault-band-muted': ensureReadableOn(effectiveMistTint, lightBand, brightInk, deepInk),
      '--vault-band-border': withAlpha(p.deep, 0.25),

      '--vault-band-alt': lightBandAlt,
      '--vault-band-alt-ink': lightBandAltInk,
      '--vault-band-alt-sub': lightBandAltSub,
      '--vault-band-alt-muted': ensureReadableOn(effectiveMistTint, lightBandAlt, brightInk, deepInk),

      // Bottom Pill Nav & Toast Shell
      '--vault-nav-bg': lightBandAlt,
      '--vault-nav-border': withAlpha(p.deep, 0.3),
      '--vault-nav-ink': lightBandAltSub,
      '--vault-nav-ink-hover': lightBandAltInk,
      '--vault-nav-pill': p.vivid,
      '--vault-nav-pill-ink': vividInk,

      // Primary Interactive Accent (Deep)
      '--vault-accent': p.deep,
      '--vault-accent-hover': hoverShade(p.deep),
      '--vault-accent-ink': bandInk,
      '--vault-accent-text': accentText,
      '--vault-accent-soft': withAlpha(p.mid, 0.16),
      '--vault-accent-border': withAlpha(p.deep, 0.38),

      // Secondary Accent (Mid)
      '--vault-accent2': p.mid,
      '--vault-accent2-hover': hoverShade(p.mid),
      '--vault-accent2-ink': midInk,

      // Highlight Accent (Vivid)
      '--vault-highlight': p.vivid,
      '--vault-highlight-hover': hoverShade(p.vivid),
      '--vault-highlight-ink': vividInk,
      '--vault-highlight-text': highlightText,
      '--vault-highlight-soft': withAlpha(p.vivid, 0.16),
      '--vault-highlight-border': withAlpha(p.vivid, 0.48),

      // Floating Action Buttons (stacked bottom-right on Inventory)
      '--vault-fab-top': p.deep,
      '--vault-fab-top-hover': hoverShade(p.deep),
      '--vault-fab-top-ink': bandInk,
      '--vault-fab-bottom': p.vivid,
      '--vault-fab-bottom-hover': hoverShade(p.vivid),
      '--vault-fab-bottom-ink': vividInk,

      // Soft Mist Rule / Reference
      '--vault-mist': p.mist,
      '--vault-mist-border': withAlpha(p.mid, 0.55),

      // Danger / Low-Stock
      '--vault-danger': dangerLight,
      '--vault-danger-bg': dangerLight,
      '--vault-danger-ink': '#FFFFFF',
      '--vault-danger-soft': 'rgba(194, 65, 45, 0.12)',
      '--vault-danger-border': 'rgba(194, 65, 45, 0.42)',

      // Skeleton shimmer
      '--vault-skeleton-base': mixHex(p.base, p.mist, 0.65),
      '--vault-skeleton-shine': mixHex(p.base, '#FFFFFF', 0.35),
    };
  }

  // Dark Mode
  const canvas = mixHex(p.deep, '#0C121D', 0.68);
  const surface = mixHex(p.deep, '#0E1522', 0.42);
  const subtle = mixHex(p.deep, '#0A101A', 0.78);
  const filterBg = surface;
  const ink = effectiveDarkInk;
  const secondary = ensureReadableOn(mixHex(p.base, effectiveDarkInk, 0.35), canvas, brightInk, deepInk);
  const muted = ensureReadableOn(mixHex(p.mist, p.base, 0.62), canvas, brightInk, deepInk);
  const highlightText = ensureReadableOn(p.vivid, surface, mixHex(p.vivid, '#FFFFFF', 0.4), deepInk);
  const accentText = ensureReadableOn(mixHex(p.vivid, effectiveDarkInk, 0.32), canvas, brightInk, deepInk);

  return {
    '--palette-base': p.base,
    '--palette-mist': p.mist,
    '--palette-mid': p.mid,
    '--palette-deep': p.deep,
    '--palette-vivid': p.vivid,

    // Surfaces
    '--vault-canvas': canvas,
    '--vault-surface': surface,
    '--vault-subtle': subtle,
    '--vault-filter-bg': filterBg,
    '--vault-filter-ink': p.mist,
    '--vault-border': withAlpha(p.mist, 0.22),
    '--vault-border-strong': withAlpha(p.mist, 0.38),
    '--vault-track': mixHex(p.deep, '#040F13', 0.78),
    '--vault-backdrop': withAlpha('#040D11', 0.74),

    // Text
    '--vault-ink': ink,
    '--vault-secondary': secondary,
    '--vault-muted': muted,

    // Primary Hero & Alternate Bands
    '--vault-band': deepBand,
    '--vault-band-ink': bandInk,
    '--vault-band-sub': bandSub,
    '--vault-band-muted': bandMuted,
    '--vault-band-border': withAlpha(p.mist, 0.42),

    '--vault-band-alt': deepBandAlt,
    '--vault-band-alt-ink': bandAltInk,
    '--vault-band-alt-sub': bandAltSub,
    '--vault-band-alt-muted': bandAltMuted,

    // Bottom Pill Nav & Toast Shell
    '--vault-nav-bg': deepBandAlt,
    '--vault-nav-border': withAlpha(p.vivid, 0.55),
    '--vault-nav-ink': bandAltSub,
    '--vault-nav-ink-hover': bandAltInk,
    '--vault-nav-pill': p.vivid,
    '--vault-nav-pill-ink': vividInk,

    // Primary Interactive Accent
    '--vault-accent': p.vivid,
    '--vault-accent-hover': hoverShade(p.vivid),
    '--vault-accent-ink': vividInk,
    '--vault-accent-text': accentText,
    '--vault-accent-soft': withAlpha(p.vivid, 0.16),
    '--vault-accent-border': withAlpha(p.vivid, 0.48),

    // Secondary Accent (Mid)
    '--vault-accent2': p.mid,
    '--vault-accent2-hover': hoverShade(p.mid),
    '--vault-accent2-ink': midInk,

    // Highlight Accent (Vivid)
    '--vault-highlight': p.vivid,
    '--vault-highlight-hover': hoverShade(p.vivid),
    '--vault-highlight-ink': vividInk,
    '--vault-highlight-text': highlightText,
    '--vault-highlight-soft': withAlpha(p.vivid, 0.18),
    '--vault-highlight-border': withAlpha(p.vivid, 0.52),

    // Floating Action Buttons
    '--vault-fab-top': p.mid,
    '--vault-fab-top-hover': hoverShade(p.mid),
    '--vault-fab-top-ink': midInk,
    '--vault-fab-bottom': p.vivid,
    '--vault-fab-bottom-hover': hoverShade(p.vivid),
    '--vault-fab-bottom-ink': vividInk,

    // Soft Mist Rule / Reference
    '--vault-mist': p.mist,
    '--vault-mist-border': withAlpha(p.mist, 0.45),

    // Danger / Low-Stock
    '--vault-danger': dangerDark,
    '--vault-danger-bg': '#B8392E',
    '--vault-danger-ink': '#FFFFFF',
    '--vault-danger-soft': 'rgba(238, 120, 110, 0.18)',
    '--vault-danger-border': 'rgba(238, 120, 110, 0.48)',

    // Skeleton shimmer
    '--vault-skeleton-base': surface,
    '--vault-skeleton-shine': mixHex(p.deep, surface, 0.45),
  };
}

export function applyPaletteToDocument(palette: ColorPalette, mode: ThemeMode): void {
  if (typeof document === 'undefined') return;
  const vars = deriveThemeVars(palette, mode);
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  for (const [key, value] of Object.entries(vars)) {
    root.style.setProperty(key, value);
  }

  const themeColor =
    mode === 'dark'
      ? vars['--vault-canvas']
      : vars['--vault-band'];
  const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (themeMeta) themeMeta.setAttribute('content', themeColor);

  let favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!favicon) {
    favicon = document.createElement('link');
    favicon.rel = 'icon';
    document.head.appendChild(favicon);
  }

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const roundRect = (x: number, y: number, width: number, height: number, radius: number) => {
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + width - radius, y);
      ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
      ctx.lineTo(x + width, y + height - radius);
      ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
      ctx.lineTo(x + radius, y + height);
      ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    };

    ctx.fillStyle = palette.deep;
    roundRect(4, 4, 120, 120, 28);
    ctx.fill();
    ctx.fillStyle = palette.vivid;
    roundRect(23, 24, 82, 80, 14);
    ctx.fill();
    ctx.fillStyle = palette.base;
    roundRect(35, 39, 58, 50, 8);
    ctx.fill();
    ctx.fillStyle = palette.mid;
    ctx.fillRect(39, 50, 50, 6);
    ctx.fillRect(39, 61, 50, 6);
    ctx.fillRect(39, 72, 50, 6);
    const iconUrl = canvas.toDataURL('image/png');
    favicon.href = iconUrl;
    let touchIcon = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (!touchIcon) {
      touchIcon = document.createElement('link');
      touchIcon.rel = 'apple-touch-icon';
      document.head.appendChild(touchIcon);
    }
    touchIcon.href = iconUrl;
  }
}

export function loadSavedPalette(): ColorPalette {
  if (typeof window === 'undefined') return { ...DEFAULT_PALETTE };
  try {
    const raw = window.localStorage.getItem(PALETTE_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PALETTE };
    const parsed = JSON.parse(raw) as Partial<ColorPalette>;
    return {
      base: normalizeHex(parsed.base ?? '') ?? DEFAULT_PALETTE.base,
      mist: normalizeHex(parsed.mist ?? '') ?? DEFAULT_PALETTE.mist,
      mid: normalizeHex(parsed.mid ?? '') ?? DEFAULT_PALETTE.mid,
      deep: normalizeHex(parsed.deep ?? '') ?? DEFAULT_PALETTE.deep,
      vivid: normalizeHex(parsed.vivid ?? '') ?? DEFAULT_PALETTE.vivid,
    };
  } catch {
    return { ...DEFAULT_PALETTE };
  }
}

export function savePalette(palette: ColorPalette): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, JSON.stringify(palette));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function loadCustomPalettePresets(): PalettePreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_PALETTE_PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item): PalettePreset[] => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
      const preset = item as Partial<PalettePreset>;
      const palette = preset.palette;
      if (
        typeof preset.id !== 'string' ||
        typeof preset.name !== 'string' ||
        !preset.name.trim() ||
        !palette ||
        typeof palette !== 'object'
      ) return [];
      const base = normalizeHex(palette.base ?? '');
      const mist = normalizeHex(palette.mist ?? '');
      const mid = normalizeHex(palette.mid ?? '');
      const deep = normalizeHex(palette.deep ?? '');
      const vivid = normalizeHex(palette.vivid ?? '');
      if (!base || !mist || !mid || !deep || !vivid) return [];
      return [{
        id: preset.id,
        name: preset.name.trim(),
        palette: { base, mist, mid, deep, vivid },
      }];
    });
  } catch {
    return [];
  }
}

export function saveCustomPalettePresets(presets: PalettePreset[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CUSTOM_PALETTE_PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function palettesEqual(a: ColorPalette, b: ColorPalette): boolean {
  return (
    a.base.toUpperCase() === b.base.toUpperCase() &&
    a.mist.toUpperCase() === b.mist.toUpperCase() &&
    a.mid.toUpperCase() === b.mid.toUpperCase() &&
    a.deep.toUpperCase() === b.deep.toUpperCase() &&
    a.vivid.toUpperCase() === b.vivid.toUpperCase()
  );
}
