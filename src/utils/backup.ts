import { normalizeHex, type ColorPalette, type PalettePreset } from '../theme/palette';
import type {
  FilamentColorMode,
  FilamentLook,
  MaterialCategory,
  MaterialPrintDefaults,
  PrintLogEntry,
  PrinterRecord,
  Spool,
  UidBinding,
} from '../types/filament';
import type { ThemeMode } from './storage';

export interface VaultBackup {
  schemaVersion?: number;
  exportedAt?: string;
  spools: Spool[];
  locations: string[];
  brands: string[];
  materials: string[];
  printers: PrinterRecord[];
  printLogs: PrintLogEntry[];
  uidBindings: UidBinding[];
  lowStockThreshold?: number;
  materialPrintDefaults?: Record<string, MaterialPrintDefaults>;
  customPalettePresets?: PalettePreset[];
  defaultLocation?: string;
  finishes?: string[];
  theme?: ThemeMode;
  palette?: ColorPalette;
  notificationsEnabled?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isDateOnly(value: unknown): value is string {
  if (!isString(value) || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

function isMaterialCategory(value: unknown): value is MaterialCategory {
  return value === 'PLA' || value === 'PETG' || value === 'TPU';
}

function isColorMode(value: unknown): value is FilamentColorMode {
  return value === 'solid' || value === 'dual' || value === 'triple' || value === 'gradient';
}

function isFilamentLook(value: unknown): value is FilamentLook {
  return value === 'shiny' || value === 'glitter' || value === 'plain';
}

function isSpool(value: unknown): value is Spool {
  if (!isRecord(value)) return false;
  const optionalString = (key: string) => value[key] === undefined || isString(value[key]);
  const optionalNumber = (key: string) => value[key] === undefined || isFiniteNumber(value[key]);
  return (
    isString(value.id) &&
    isString(value.brand) &&
    isString(value.material) &&
    isMaterialCategory(value.materialCategory) &&
    isString(value.colorName) &&
    isString(value.colorHex) &&
    isString(value.finish) &&
    isFiniteNumber(value.weightGrams) &&
    isFiniteNumber(value.capacityGrams) &&
    isString(value.location) &&
    isFiniteNumber(value.nozzleTempC) &&
    isFiniteNumber(value.bedTempC) &&
    typeof value.onWishlist === 'boolean' &&
    (value.ignoreLowStock === undefined || typeof value.ignoreLowStock === 'boolean') &&
    (value.claimedBy === null || isString(value.claimedBy)) &&
    (value.claimedAt === null || isString(value.claimedAt)) &&
    isString(value.updatedAt) &&
    optionalString('secondaryColorHex') &&
    optionalString('tertiaryColorHex') &&
    (value.colorMode === undefined || isColorMode(value.colorMode)) &&
    optionalNumber('transparencyPercent') &&
    (value.filamentLook === undefined || isFilamentLook(value.filamentLook)) &&
    optionalString('glitterColorHex') &&
    optionalNumber('price') &&
    (value.lastDriedAt === undefined || isDateOnly(value.lastDriedAt)) &&
    (value.receivedAt === undefined || value.receivedAt === null || isString(value.receivedAt)) &&
    optionalString('rfidUid') &&
    (value.rfidUids === undefined || isStringArray(value.rfidUids)) &&
    (value.tagSource === undefined ||
      value.tagSource === 'manual' ||
      value.tagSource === 'anycubic-ace' ||
      value.tagSource === 'bambu-rfid')
  );
}

function isPrinter(value: unknown): value is PrinterRecord {
  return (
    isRecord(value) &&
    isString(value.id) &&
    isString(value.name) &&
    isString(value.brand) &&
    isString(value.model) &&
    isString(value.type) &&
    isString(value.createdAt) &&
    (value.notes === undefined || isString(value.notes))
  );
}

function isUidBinding(value: unknown): value is UidBinding {
  return (
    isRecord(value) &&
    isString(value.uid) &&
    isString(value.presetId) &&
    isString(value.spoolId) &&
    isString(value.brand) &&
    isString(value.material) &&
    isString(value.colorName) &&
    isString(value.colorHex) &&
    isString(value.boundAt)
  );
}

function isPrintLog(value: unknown): value is PrintLogEntry {
  if (!isRecord(value) || !Array.isArray(value.items)) return false;
  return (
    isString(value.id) &&
    isString(value.note) &&
    isString(value.timestamp) &&
    isFiniteNumber(value.totalGrams) &&
    (value.totalCost === undefined || isFiniteNumber(value.totalCost)) &&
    (value.printerId === undefined || isString(value.printerId)) &&
    (value.printerName === undefined || isString(value.printerName)) &&
    (value.photoDataUrl === undefined || isString(value.photoDataUrl)) &&
    value.items.every((item) =>
      isRecord(item) &&
      isString(item.spoolId) &&
      isString(item.label) &&
      isFiniteNumber(item.gramsUsed) &&
      (item.costUsed === undefined || isFiniteNumber(item.costUsed))
    )
  );
}

function isMaterialPrintDefaults(
  value: unknown,
): value is Record<string, MaterialPrintDefaults> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) =>
      isRecord(item) &&
      isFiniteNumber(item.nozzleTempC) &&
      isFiniteNumber(item.bedTempC)
    )
  );
}

function parsePalette(value: unknown): ColorPalette | undefined {
  if (!isRecord(value)) return undefined;
  if (
    !isString(value.base) ||
    !isString(value.mist) ||
    !isString(value.mid) ||
    !isString(value.deep) ||
    !isString(value.vivid)
  ) return undefined;
  const base = normalizeHex(value.base);
  const mist = normalizeHex(value.mist);
  const mid = normalizeHex(value.mid);
  const deep = normalizeHex(value.deep);
  const vivid = normalizeHex(value.vivid);
  if (!base || !mist || !mid || !deep || !vivid) return undefined;
  return { base, mist, mid, deep, vivid };
}

function parseCustomPalettePresets(value: unknown): PalettePreset[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const presets: PalettePreset[] = [];
  for (const item of value) {
    if (!isRecord(item) || !isString(item.id) || !isString(item.name) || !item.name.trim()) {
      return undefined;
    }
    const palette = parsePalette(item.palette);
    if (!palette) return undefined;
    presets.push({ id: item.id, name: item.name.trim(), palette });
  }
  return presets;
}

export function parseVaultBackup(input: unknown): VaultBackup {
  if (!isRecord(input)) throw new Error('The JSON file must contain a backup object.');
  if (input.schemaVersion !== undefined && input.schemaVersion !== 1) {
    throw new Error('This backup version is not supported by this app.');
  }
  if (
    !Array.isArray(input.spools) ||
    !input.spools.every(isSpool) ||
    !isStringArray(input.locations) ||
    !isStringArray(input.brands) ||
    !isStringArray(input.materials) ||
    !Array.isArray(input.printers) ||
    !input.printers.every(isPrinter) ||
    !Array.isArray(input.printLogs) ||
    !input.printLogs.every(isPrintLog) ||
    !Array.isArray(input.uidBindings) ||
    !input.uidBindings.every(isUidBinding)
  ) {
    throw new Error('This file is not a valid FilamentVault backup.');
  }

  if (input.exportedAt !== undefined && !isString(input.exportedAt)) {
    throw new Error('The backup export date is invalid.');
  }
  if (input.lowStockThreshold !== undefined && !isFiniteNumber(input.lowStockThreshold)) {
    throw new Error('The backup low-stock threshold is invalid.');
  }
  if (input.materialPrintDefaults !== undefined && !isMaterialPrintDefaults(input.materialPrintDefaults)) {
    throw new Error('The backup material print defaults are invalid.');
  }
  if (
    input.customPalettePresets !== undefined &&
    !parseCustomPalettePresets(input.customPalettePresets)
  ) {
    throw new Error('The backup custom color presets are invalid.');
  }
  if (input.defaultLocation !== undefined && !isString(input.defaultLocation)) {
    throw new Error('The backup default location is invalid.');
  }
  if (input.finishes !== undefined && !isStringArray(input.finishes)) {
    throw new Error('The backup finishes list is invalid.');
  }
  if (input.theme !== undefined && input.theme !== 'light' && input.theme !== 'dark') {
    throw new Error('The backup color theme is invalid.');
  }
  if (input.palette !== undefined && !parsePalette(input.palette)) {
    throw new Error('The backup color palette is invalid.');
  }
  if (
    input.notificationsEnabled !== undefined &&
    typeof input.notificationsEnabled !== 'boolean'
  ) {
    throw new Error('The backup notification setting is invalid.');
  }

  const backup: VaultBackup = {
    spools: input.spools,
    locations: input.locations,
    brands: input.brands,
    materials: input.materials,
    printers: input.printers,
    printLogs: input.printLogs,
    uidBindings: input.uidBindings,
  };
  if (input.schemaVersion === 1) backup.schemaVersion = 1;
  if (isString(input.exportedAt)) backup.exportedAt = input.exportedAt;
  if (isFiniteNumber(input.lowStockThreshold)) backup.lowStockThreshold = input.lowStockThreshold;
  if (isMaterialPrintDefaults(input.materialPrintDefaults)) {
    backup.materialPrintDefaults = input.materialPrintDefaults;
  }
  if (input.customPalettePresets !== undefined) {
    backup.customPalettePresets = parseCustomPalettePresets(input.customPalettePresets) ?? [];
  }
  if (isString(input.defaultLocation)) backup.defaultLocation = input.defaultLocation;
  if (isStringArray(input.finishes)) backup.finishes = input.finishes;
  if (input.theme === 'light' || input.theme === 'dark') backup.theme = input.theme;
  if (input.palette !== undefined) backup.palette = parsePalette(input.palette);
  if (typeof input.notificationsEnabled === 'boolean') {
    backup.notificationsEnabled = input.notificationsEnabled;
  }
  return backup;
}
