export type MaterialCategory = 'PLA' | 'PETG' | 'TPU';

export type FilamentFinish = string;
export type FilamentLook = 'shiny' | 'glitter' | 'plain';
export type FilamentColorMode = 'solid' | 'dual' | 'triple' | 'gradient';

export type SpoolLocation = string;

export interface MaterialPrintDefaults {
  nozzleTempC: number;
  bedTempC: number;
}

export const DEFAULT_SPOOL_LOCATIONS: readonly string[] = [
  'Dry Box',
  'Shelf',
  'Printer',
] as const;

export const UNDEFINED_LOCATION = 'Undefined';

export const MATERIAL_CATEGORIES: readonly MaterialCategory[] = [
  'PLA',
  'PETG',
  'TPU',
] as const;

export const LOW_STOCK_THRESHOLD_G = 200;

export interface Spool {
  id: string;
  brand: string;
  material: string;
  materialCategory: MaterialCategory;
  colorName: string;
  colorHex: string;
  secondaryColorHex?: string;
  tertiaryColorHex?: string;
  colorMode?: FilamentColorMode;
  transparencyPercent?: number;
  filamentLook?: FilamentLook;
  glitterColorHex?: string;
  finish: FilamentFinish;
  price?: number;
  weightGrams: number;
  capacityGrams: number;
  location: SpoolLocation;
  nozzleTempC: number;
  bedTempC: number;
  lastDriedAt?: string;
  onWishlist: boolean;
  ignoreLowStock?: boolean;
  claimedBy: string | null;
  claimedAt: string | null;
  receivedAt?: string | null;
  rfidUid?: string;
  rfidUids?: string[];
  tagSource?: 'manual' | 'anycubic-ace' | 'bambu-rfid';
  updatedAt: string;
}

export interface SpoolPreset {
  id: string;
  brand: string;
  material: string;
  materialCategory: MaterialCategory;
  colorName: string;
  colorHex: string;
  finish: FilamentFinish;
  nozzleTempC: number;
  bedTempC: number;
  capacityGrams: number;
  skuHint?: string;
}

export interface UidBinding {
  uid: string;
  presetId: string;
  spoolId: string;
  brand: string;
  material: string;
  colorName: string;
  colorHex: string;
  boundAt: string;
}

export interface PrintLogEntry {
  id: string;
  note: string;
  timestamp: string;
  printerId?: string;
  printerName?: string;
  photoDataUrl?: string;
  items: Array<{
    spoolId: string;
    label: string;
    gramsUsed: number;
    costUsed?: number;
  }>;
  totalGrams: number;
  totalCost?: number;
}

export interface PrinterRecord {
  id: string;
  name: string;
  brand: string;
  model: string;
  type: string;
  notes?: string;
  createdAt: string;
}

export interface DraftSpoolPrefill {
  brand: string;
  material: string;
  materialCategory: MaterialCategory;
  colorName: string;
  colorHex: string;
  secondaryColorHex?: string;
  tertiaryColorHex?: string;
  colorMode?: FilamentColorMode;
  transparencyPercent?: number;
  filamentLook?: FilamentLook;
  glitterColorHex?: string;
  finish: FilamentFinish;
  price?: number;
  weightGrams: number;
  capacityGrams: number;
  location: SpoolLocation;
  nozzleTempC: number;
  bedTempC: number;
  onWishlist?: boolean;
  rfidUid?: string;
  rfidUids?: string[];
  tagSource?: 'manual' | 'anycubic-ace' | 'bambu-rfid';
  bannerTitle?: string;
  bannerSubtitle?: string;
}

export interface PrinterConfig {
  name: string;
  model: string;
  ipAddress: string;
  port: string;
  pollingEndpoint: string;
  loadedSpoolId: string | null;
  autoDiscover?: boolean;
  lastSavedAt?: string;
}
