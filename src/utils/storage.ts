import { INITIAL_SPOOLS } from '../data/presets';
import {
  DEFAULT_SPOOL_LOCATIONS,
  LOW_STOCK_THRESHOLD_G,
  type FilamentFinish,
  type MaterialCategory,
  type MaterialPrintDefaults,
  type PrinterConfig,
  type PrinterRecord,
  type PrintLogEntry,
  type Spool,
  type UidBinding,
} from '../types/filament';
import { normalizeRfidUids } from './nfc';

const SPOOLS_KEY = 'filamentvault_spools_v1';
const BINDINGS_KEY = 'filamentvault_uid_bindings_v1';
const LOGS_KEY = 'filamentvault_print_logs_v1';
const BRANDS_KEY = 'filamentvault_brands_v1';
const MATERIALS_KEY = 'filamentvault_materials_v1';
const MATERIAL_DEFAULTS_KEY = 'filamentvault_material_defaults_v1';
const LOCATIONS_KEY = 'filamentvault_locations_v1';
const DEFAULT_LOCATION_KEY = 'filamentvault_default_location_v1';
const FINISHES_KEY = 'filamentvault_finishes_v1';
const PRINTER_CONFIG_KEY = 'filamentvault_printer_v1';
const PRINTERS_KEY = 'filamentvault_printers_v1';
const THRESHOLD_KEY = 'filamentvault_low_threshold_v1';
const NOTIFICATIONS_KEY = 'filamentvault_notifications_v1';
const NOTIFICATION_PROMPT_KEY = 'filamentvault_notification_prompted_v1';
const LOW_STOCK_NOTIFICATION_DATE_KEY = 'filamentvault_low_stock_notification_date_v1';
// v2 key ensures Dark Mode is now the default even for existing preview sessions
const THEME_KEY = 'filamentvault_theme_v2';

export type ThemeMode = 'light' | 'dark';

export const DEFAULT_BRANDS: string[] = [
  'Bambu Lab',
  'Anycubic',
  'Polymaker',
  'Prusament',
  'eSUN',
  'SUNLU',
  'Hatchbox',
  'Overture',
];

export const DEFAULT_MATERIALS: string[] = [
  'PLA Basic',
  'PLA Matte',
  'PLA Silk',
  'PLA+',
  'High-Speed PLA',
  'PETG-HF',
  'PETG',
  'TPU 95A HF',
  'TPU 95A',
];

export const DEFAULT_FINISHES: FilamentFinish[] = ['basic', 'matte', 'silk', 'hf', 'plus'];
export const DEFAULT_MATERIAL_PRINT_DEFAULTS: MaterialPrintDefaults = {
  nozzleTempC: 220,
  bedTempC: 55,
};
export const DEFAULT_LOCATIONS: string[] = [...DEFAULT_SPOOL_LOCATIONS];

function mergeUnique(base: string[], extra: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of [...base, ...extra]) {
    const trimmed = item.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(trimmed);
  }
  return result;
}

function migrateLegacyAmsLocation(loc: string): string {
  const trimmed = loc.trim();
  if (/^AMS\s+Slot\s+1$/i.test(trimmed)) return 'Printer';
  if (/^AMS\s+Slot\s+3$/i.test(trimmed)) return 'Shelf';
  if (/^AMS\s+Slot\s+[24]$/i.test(trimmed)) return 'Dry Box';
  return trimmed || 'Shelf';
}

export function loadLocations(): string[] {
  try {
    const raw = window.localStorage.getItem(LOCATIONS_KEY);
    if (!raw) return DEFAULT_LOCATIONS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_LOCATIONS;
    const cleaned = parsed
      .filter((x): x is string => typeof x === 'string')
      .map((x) => x.trim())
      .filter((x) => x.length > 0 && !/^AMS\s+Slot\s+\d+$/i.test(x));
    return cleaned.length > 0 ? mergeUnique([], cleaned) : DEFAULT_LOCATIONS;
  } catch {
    return DEFAULT_LOCATIONS;
  }
}

export function saveLocations(locations: string[]): void {
  try {
    window.localStorage.setItem(LOCATIONS_KEY, JSON.stringify(mergeUnique([], locations)));
  } catch {
    // Ignore storage errors
  }
}

export function loadBrands(): string[] {
  try {
    const raw = window.localStorage.getItem(BRANDS_KEY);
    if (!raw) return DEFAULT_BRANDS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? mergeUnique([], parsed.filter((x): x is string => typeof x === 'string'))
      : DEFAULT_BRANDS;
  } catch {
    return DEFAULT_BRANDS;
  }
}

export function saveBrands(brands: string[]): void {
  try {
    window.localStorage.setItem(BRANDS_KEY, JSON.stringify(mergeUnique([], brands)));
  } catch {
    // Ignore storage errors
  }
}

export function loadMaterials(): string[] {
  try {
    const raw = window.localStorage.getItem(MATERIALS_KEY);
    if (!raw) return DEFAULT_MATERIALS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? mergeUnique([], parsed.filter((x): x is string => typeof x === 'string'))
      : DEFAULT_MATERIALS;
  } catch {
    return DEFAULT_MATERIALS;
  }
}

export function saveMaterials(materials: string[]): void {
  try {
    window.localStorage.setItem(
      MATERIALS_KEY,
      JSON.stringify(mergeUnique([], materials)),
    );
  } catch {
    // Ignore storage errors
  }
}

export function loadMaterialPrintDefaults(materials: string[]): Record<string, MaterialPrintDefaults> {
  try {
    const raw = window.localStorage.getItem(MATERIAL_DEFAULTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const defaults: Record<string, MaterialPrintDefaults> = {};
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      Object.entries(parsed).forEach(([material, value]) => {
        if (!value || typeof value !== 'object') return;
        const item = value as Partial<MaterialPrintDefaults>;
        if (
          typeof item.nozzleTempC === 'number' && Number.isFinite(item.nozzleTempC) &&
          typeof item.bedTempC === 'number' && Number.isFinite(item.bedTempC)
        ) {
          defaults[material] = {
            nozzleTempC: Math.max(150, Math.min(350, Math.round(item.nozzleTempC))),
            bedTempC: Math.max(0, Math.min(130, Math.round(item.bedTempC))),
          };
        }
      });
    }
    materials.forEach((material) => {
      if (!defaults[material]) defaults[material] = { ...DEFAULT_MATERIAL_PRINT_DEFAULTS };
    });
    return defaults;
  } catch {
    return Object.fromEntries(
      materials.map((material) => [material, { ...DEFAULT_MATERIAL_PRINT_DEFAULTS }]),
    );
  }
}

export function saveMaterialPrintDefaults(defaults: Record<string, MaterialPrintDefaults>): void {
  try {
    window.localStorage.setItem(MATERIAL_DEFAULTS_KEY, JSON.stringify(defaults));
  } catch {
    // Ignore storage errors
  }
}

export function loadDefaultLocation(locations: string[]): string {
  try {
    const saved = window.localStorage.getItem(DEFAULT_LOCATION_KEY);
    return locations.find((location) => location.toLowerCase() === saved?.toLowerCase())
      ?? locations[0]
      ?? 'Shelf';
  } catch {
    return locations[0] ?? 'Shelf';
  }
}

export function saveDefaultLocation(location: string): void {
  try {
    window.localStorage.setItem(DEFAULT_LOCATION_KEY, location);
  } catch {
    // Ignore storage errors
  }
}

export function loadFinishes(): FilamentFinish[] {
  try {
    const raw = window.localStorage.getItem(FINISHES_KEY);
    if (!raw) return DEFAULT_FINISHES;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? mergeUnique(DEFAULT_FINISHES, parsed.filter((value): value is string => typeof value === 'string'))
      : DEFAULT_FINISHES;
  } catch {
    return DEFAULT_FINISHES;
  }
}

export function saveFinishes(finishes: FilamentFinish[]): void {
  try {
    window.localStorage.setItem(FINISHES_KEY, JSON.stringify(mergeUnique(DEFAULT_FINISHES, finishes)));
  } catch {
    // Ignore storage errors
  }
}

export function loadSpools(): Spool[] {
  try {
    const raw = window.localStorage.getItem(SPOOLS_KEY);
    if (!raw) return INITIAL_SPOOLS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return INITIAL_SPOOLS;
    return (parsed as Spool[]).map((spool) => {
      const rfidUids = normalizeRfidUids(spool.rfidUid, spool.rfidUids);
      return {
        ...spool,
        location: migrateLegacyAmsLocation(spool.location || 'Shelf'),
        rfidUid: rfidUids[0],
        rfidUids,
      };
    });
  } catch {
    return INITIAL_SPOOLS;
  }
}

export function saveSpools(spools: Spool[]): void {
  try {
    const normalized = spools.map((spool) => {
      const rfidUids = normalizeRfidUids(spool.rfidUid, spool.rfidUids);
      return {
        ...spool,
        rfidUid: rfidUids[0],
        rfidUids,
      };
    });
    window.localStorage.setItem(SPOOLS_KEY, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota errors in restricted browsing contexts
  }
}

export function loadUidBindings(): UidBinding[] {
  try {
    const raw = window.localStorage.getItem(BINDINGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as UidBinding[]) : [];
  } catch {
    return [];
  }
}

export function saveUidBindings(bindings: UidBinding[]): void {
  try {
    window.localStorage.setItem(BINDINGS_KEY, JSON.stringify(bindings));
  } catch {
    // Ignore storage errors
  }
}

export function loadPrintLogs(): PrintLogEntry[] {
  try {
    const raw = window.localStorage.getItem(LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PrintLogEntry[]) : [];
  } catch {
    return [];
  }
}

export function savePrintLogs(logs: PrintLogEntry[]): void {
  try {
    window.localStorage.setItem(LOGS_KEY, JSON.stringify(logs.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

export function loadLowStockThreshold(): number {
  try {
    const raw = window.localStorage.getItem(THRESHOLD_KEY);
    if (!raw) return LOW_STOCK_THRESHOLD_G;
    const parsed = parseInt(raw, 10);
    if (Number.isNaN(parsed)) return LOW_STOCK_THRESHOLD_G;
    return Math.max(50, Math.min(500, parsed));
  } catch {
    return LOW_STOCK_THRESHOLD_G;
  }
}

export function saveLowStockThreshold(grams: number): void {
  try {
    window.localStorage.setItem(THRESHOLD_KEY, String(Math.max(50, Math.min(500, Math.round(grams)))));
  } catch {
    // Ignore storage errors
  }
}

export function loadNotificationsEnabled(): boolean {
  try {
    return window.localStorage.getItem(NOTIFICATIONS_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveNotificationsEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(NOTIFICATIONS_KEY, enabled ? 'true' : 'false');
  } catch {
    // Ignore storage errors
  }
}

export function loadNotificationPrompted(): boolean {
  try {
    return window.localStorage.getItem(NOTIFICATION_PROMPT_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveNotificationPrompted(): void {
  try {
    window.localStorage.setItem(NOTIFICATION_PROMPT_KEY, 'true');
  } catch {
    // Ignore storage errors
  }
}

export function isLowStock(spool: Spool, threshold = LOW_STOCK_THRESHOLD_G): boolean {
  return !spool.ignoreLowStock && spool.weightGrams < threshold;
}

function localDateStamp(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function hasNotifiedLowStockToday(date = new Date()): boolean {
  try {
    return window.localStorage.getItem(LOW_STOCK_NOTIFICATION_DATE_KEY) === localDateStamp(date);
  } catch {
    return false;
  }
}

export function markLowStockNotificationSentToday(date = new Date()): void {
  try {
    window.localStorage.setItem(LOW_STOCK_NOTIFICATION_DATE_KEY, localDateStamp(date));
  } catch {
    // Ignore storage errors
  }
}

export function inferMaterialCategory(materialName: string): MaterialCategory {
  const upper = materialName.toUpperCase();
  if (upper.includes('TPU')) return 'TPU';
  if (upper.includes('PETG')) return 'PETG';
  return 'PLA';
}

export function clampWeight(weight: number, capacity: number): number {
  if (!Number.isFinite(weight)) return 0;
  return Math.max(0, Math.min(Math.round(weight), Math.max(100, capacity)));
}

export function formatKg(totalGrams: number): string {
  return (totalGrams / 1000).toFixed(2);
}

export function generateId(prefix = 'spool'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const DEFAULT_PRINTER_CONFIG: PrinterConfig = {
  name: 'Neptune 4 Max',
  model: 'Elegoo Neptune 4 Max',
  ipAddress: '',
  port: '7125',
  pollingEndpoint: '/printer/objects/query?print_stats',
  loadedSpoolId: INITIAL_SPOOLS[0]?.id ?? null,
  autoDiscover: true,
};

export function loadPrinterConfig(): PrinterConfig {
  try {
    const raw = window.localStorage.getItem(PRINTER_CONFIG_KEY);
    if (!raw) return DEFAULT_PRINTER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PrinterConfig>;
    if (!parsed || typeof parsed !== 'object') return DEFAULT_PRINTER_CONFIG;
    return {
      name: typeof parsed.name === 'string' && parsed.name.trim() ? parsed.name : DEFAULT_PRINTER_CONFIG.name,
      model: typeof parsed.model === 'string' && parsed.model.trim() ? parsed.model : DEFAULT_PRINTER_CONFIG.model,
      ipAddress: typeof parsed.ipAddress === 'string' ? parsed.ipAddress : DEFAULT_PRINTER_CONFIG.ipAddress,
      port: typeof parsed.port === 'string' ? parsed.port : DEFAULT_PRINTER_CONFIG.port,
      pollingEndpoint:
        typeof parsed.pollingEndpoint === 'string' && parsed.pollingEndpoint.trim()
          ? parsed.pollingEndpoint
          : DEFAULT_PRINTER_CONFIG.pollingEndpoint,
      loadedSpoolId:
        typeof parsed.loadedSpoolId === 'string' ? parsed.loadedSpoolId : DEFAULT_PRINTER_CONFIG.loadedSpoolId,
      autoDiscover:
        typeof parsed.autoDiscover === 'boolean'
          ? parsed.autoDiscover
          : DEFAULT_PRINTER_CONFIG.autoDiscover,
      lastSavedAt: typeof parsed.lastSavedAt === 'string' ? parsed.lastSavedAt : undefined,
    };
  } catch {
    return DEFAULT_PRINTER_CONFIG;
  }
}

export function savePrinterConfig(config: PrinterConfig): void {
  try {
    window.localStorage.setItem(PRINTER_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage errors
  }
}

export function loadPrinters(): PrinterRecord[] {
  try {
    const raw = window.localStorage.getItem(PRINTERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (printer): printer is PrinterRecord =>
            typeof printer === 'object' &&
            printer !== null &&
            'id' in printer &&
            'name' in printer &&
            'brand' in printer &&
            'model' in printer &&
            'type' in printer &&
            'createdAt' in printer &&
            typeof printer.id === 'string' &&
            typeof printer.name === 'string' &&
            typeof printer.brand === 'string' &&
            typeof printer.model === 'string' &&
            typeof printer.type === 'string' &&
            typeof printer.createdAt === 'string',
        );
      }
    }

    const legacy = loadPrinterConfig();
    if (legacy.ipAddress || legacy.lastSavedAt) {
      return [{
        id: 'legacy-printer',
        name: legacy.name,
        brand: legacy.model.split(' ')[0] || '',
        model: legacy.model,
        type: 'FDM',
        createdAt: legacy.lastSavedAt || new Date().toISOString(),
      }];
    }
    return [];
  } catch {
    return [];
  }
}

export function savePrinters(printers: PrinterRecord[]): void {
  try {
    window.localStorage.setItem(PRINTERS_KEY, JSON.stringify(printers));
  } catch {
    // Ignore storage errors
  }
}

export function loadTheme(): ThemeMode {
  try {
    const raw = window.localStorage.getItem(THEME_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
    // Default to dark mode
    return 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}
