export type MaterialCategory = 'PLA' | 'PETG' | 'TPU';

export type FilamentFinish = 'basic' | 'matte' | 'silk' | 'hf' | 'plus';

export type SpoolLocation = string;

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

export interface UserProfile {
  displayName: string;
}

export interface Spool {
  id: string;
  brand: string;
  material: string;
  materialCategory: MaterialCategory;
  colorName: string;
  colorHex: string;
  finish: FilamentFinish;
  weightGrams: number;
  capacityGrams: number;
  location: SpoolLocation;
  nozzleTempC: number;
  bedTempC: number;
  onWishlist: boolean;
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
  }>;
  totalGrams: number;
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
  finish: FilamentFinish;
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
