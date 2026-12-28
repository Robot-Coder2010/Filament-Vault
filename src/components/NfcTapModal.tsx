import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Nfc,
  Radio,
  RefreshCw,
  Smartphone,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  MATERIAL_CATEGORIES,
  type DraftSpoolPrefill,
  type FilamentFinish,
  type MaterialCategory,
  type Spool,
  type SpoolLocation,
  type UidBinding,
} from '../types/filament';
import { generateRandomRfidUid, inferMaterialCategory } from '../utils/storage';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

type NfcTab = 'scan' | 'write' | 'bind';

interface NfcTapModalProps {
  open: boolean;
  mode?: 'tool' | 'find';
  locations: string[];
  brands: string[];
  materials: string[];
  spools: Spool[];
  uidBindings: UidBinding[];
  onClose: () => void;
  onOpenPrefill: (prefill: DraftSpoolPrefill) => void;
  onBindUid: (params: {
    uid: string;
    brand: string;
    material: string;
    materialCategory: MaterialCategory;
    colorName: string;
    colorHex: string;
    finish: FilamentFinish;
    location: SpoolLocation;
    weightGrams: number;
    capacityGrams: number;
    nozzleTempC: number;
    bedTempC: number;
  }) => void;
}

const FINISH_OPTIONS: Array<{ value: FilamentFinish; label: string }> = [
  { value: 'basic', label: 'Basic' },
  { value: 'matte', label: 'Matte' },
  { value: 'silk', label: 'Silk' },
  { value: 'hf', label: 'High-Flow' },
  { value: 'plus', label: 'PLA+' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-surface)]';

export function NfcTapModal({
  open,
  mode = 'tool',
  locations,
  brands,
  materials,
  spools,
  uidBindings,
  onClose,
  onOpenPrefill,
  onBindUid,
}: NfcTapModalProps) {
  const [activeTab, setActiveTab] = useState<NfcTab>('scan');
  const [scannedUid, setScannedUid] = useState<string | null>(null);
  const [scannedPayload, setScannedPayload] = useState<string | null>(null);
  const [scanMessage, setScanMessage] = useState<string>('Ready to scan NFC tags');
  const [finderResult, setFinderResult] = useState<
    | { status: 'waiting' }
    | { status: 'known'; uid: string; spool: Spool }
    | { status: 'unknown'; uid: string }
  >({ status: 'waiting' });

  // Form state for binding a UID
  const [brand, setBrand] = useState(brands[0] ?? 'Generic');
  const [material, setMaterial] = useState(materials[0] ?? 'PLA Basic');
  const [materialCategory, setMaterialCategory] = useState<MaterialCategory>('PLA');
  const [colorName, setColorName] = useState('White');
  const [colorHex, setColorHex] = useState('#FFFFFF');
  const [finish, setFinish] = useState<FilamentFinish>('basic');
  const [location, setLocation] = useState<SpoolLocation>(locations[0] ?? 'Shelf');
  const [weightGrams, setWeightGrams] = useState('1000');
  const [capacityGrams, setCapacityGrams] = useState('1000');
  const [nozzleTempC, setNozzleTempC] = useState('210');
  const [bedTempC, setBedTempC] = useState('60');

  // Write mode state
  const [selectedSpoolForWrite, setSelectedSpoolForWrite] = useState<Spool | null>(null);
  const [writeStatus, setWriteStatus] = useState<'idle' | 'waiting' | 'success' | 'error'>('idle');
  const [writeErrorMsg, setWriteErrorMsg] = useState<string>('');

  // Handle live NFC events (Native Android custom events & Web NFC API)
  useEffect(() => {
    if (!open) return;

    // Reset view
    setActiveTab('scan');
    setScannedUid(null);
    setScannedPayload(null);
    setScanMessage('Bring an NFC tag near the back of your device');
    setFinderResult({ status: 'waiting' });
    setWriteStatus('idle');
    setWriteErrorMsg('');

    if (window.NativeNfcBridge?.isNfcAvailable && !window.NativeNfcBridge.isNfcAvailable()) {
      setScanMessage('This device does not have NFC hardware');
    } else if (window.NativeNfcBridge?.isNfcEnabled && !window.NativeNfcBridge.isNfcEnabled()) {
      setScanMessage('Turn on NFC in Android settings to scan tags');
    } else {
      window.NativeNfcBridge?.startNfcScanning?.();
    }

    // Native Android NFC event handler
    const handleNativeNfc = (e: Event) => {
      const customEvent = e as CustomEvent<{ uid: string; payload?: string }>;
      const uid = customEvent.detail?.uid;
      const payload = customEvent.detail?.payload;

      if (uid) {
        processScannedTag(uid, payload);
      }
    };

    const handleNativeNfcWritten = () => {
      setWriteStatus('success');
      if (window.NativeNfcBridge?.clearPendingWritePayload) {
        window.NativeNfcBridge.clearPendingWritePayload();
      }
    };

    const handleNativeNfcWriteError = (e: Event) => {
      const customEvent = e as CustomEvent<{ error?: string }>;
      setWriteStatus('error');
      setWriteErrorMsg(customEvent.detail?.error || 'Failed to write tag');
      if (window.NativeNfcBridge?.clearPendingWritePayload) {
        window.NativeNfcBridge.clearPendingWritePayload();
      }
    };

    window.addEventListener('nativeNfcScanned', handleNativeNfc);
    window.addEventListener('nativeNfcWritten', handleNativeNfcWritten);
    window.addEventListener('nativeNfcWriteError', handleNativeNfcWriteError);

    // Web NFC API fallback for Chrome browsers
    let ndefController: AbortController | null = null;
    if ('NDEFReader' in window) {
      try {
        ndefController = new AbortController();
        const NDEFReaderClass = (window as unknown as { NDEFReader: new () => { scan: (options?: { signal: AbortSignal }) => Promise<void>; addEventListener: (type: string, listener: (e: { serialNumber?: string; message?: { records?: Array<{ data?: ArrayBuffer; recordType?: string }> } }) => void) => void } }).NDEFReader;
        const reader = new NDEFReaderClass();
        reader.scan({ signal: ndefController.signal }).then(() => {
          setScanMessage('NFC Scanner active. Tap a tag...');
        }).catch(() => {
          // Ignore Web NFC scan error if not granted
        });

        reader.addEventListener('reading', (event) => {
          const serialNumber = event.serialNumber;
          let textContent = '';
          if (event.message?.records) {
            for (const record of event.message.records) {
              if (record.data) {
                const decoder = new TextDecoder();
                textContent = decoder.decode(record.data);
                break;
              }
            }
          }
          if (serialNumber) {
            const formattedUid = serialNumber.toUpperCase().split(':').join(':');
            processScannedTag(formattedUid, textContent);
          }
        });
      } catch {
        // Fallback silently if Web NFC unavailable
      }
    }

    return () => {
      window.removeEventListener('nativeNfcScanned', handleNativeNfc);
      window.removeEventListener('nativeNfcWritten', handleNativeNfcWritten);
      window.removeEventListener('nativeNfcWriteError', handleNativeNfcWriteError);
      if (ndefController) {
        ndefController.abort();
      }
      if (window.NativeNfcBridge?.clearPendingWritePayload) {
        window.NativeNfcBridge.clearPendingWritePayload();
      }
      window.NativeNfcBridge?.stopNfcScanning?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const processScannedTag = (uid: string, rawPayload?: string | null) => {
    setScannedUid(uid);
    setScannedPayload(rawPayload || null);

    if (mode === 'find') {
      let payloadSpool: Spool | null = null;
      if (rawPayload) {
        try {
          const parsed = JSON.parse(rawPayload);
          if (parsed && typeof parsed === 'object' && parsed.brand && parsed.material) {
            payloadSpool = {
              id: 'nfc-preview',
              brand: String(parsed.brand),
              material: String(parsed.material),
              materialCategory: (parsed.materialCategory as MaterialCategory) || inferMaterialCategory(String(parsed.material)),
              colorName: parsed.colorName ? String(parsed.colorName) : 'Custom Color',
              colorHex: parsed.colorHex ? String(parsed.colorHex) : '#33658A',
              finish: (parsed.finish as FilamentFinish) || 'basic',
              weightGrams: Number(parsed.weightGrams) || 1000,
              capacityGrams: Number(parsed.capacityGrams) || 1000,
              location: locations[0] ?? 'Shelf',
              nozzleTempC: Number(parsed.nozzleTempC) || 210,
              bedTempC: Number(parsed.bedTempC) || 60,
              onWishlist: false,
              claimedBy: null,
              claimedAt: null,
              rfidUid: uid,
              tagSource: 'manual',
              updatedAt: new Date().toISOString(),
            };
          }
        } catch {
          // Non-JSON tags are resolved by UID below.
        }
      }

      const spoolByUid = spools.find((spool) =>
        spool.rfidUid?.toUpperCase() === uid.toUpperCase(),
      );
      const existingBinding = uidBindings.find(
        (binding) => binding.uid.toUpperCase() === uid.toUpperCase(),
      );
      const boundSpool = existingBinding
        ? spools.find((spool) => spool.id === existingBinding.spoolId)
        : null;
      const boundBindingSpool: Spool | null = existingBinding
        ? {
            id: existingBinding.spoolId,
            brand: existingBinding.brand,
            material: existingBinding.material,
            materialCategory: inferMaterialCategory(existingBinding.material),
            colorName: existingBinding.colorName,
            colorHex: existingBinding.colorHex,
            finish: 'basic',
            weightGrams: 1000,
            capacityGrams: 1000,
            location: locations[0] ?? 'Shelf',
            nozzleTempC: 210,
            bedTempC: 60,
            onWishlist: false,
            claimedBy: null,
            claimedAt: null,
            rfidUid: uid,
            tagSource: 'manual',
            updatedAt: existingBinding.boundAt,
          }
        : null;
      const knownSpool = spoolByUid || boundSpool || payloadSpool || boundBindingSpool;

      if (knownSpool) {
        setFinderResult({ status: 'known', uid, spool: knownSpool });
        setScanMessage('Filament identified');
      } else {
        setFinderResult({ status: 'unknown', uid });
        setScanMessage('Unknown spool');
      }
      return;
    }

    // Check if rawPayload contains valid JSON spool prefill
    if (rawPayload) {
      try {
        const parsed = JSON.parse(rawPayload);
        if (parsed && typeof parsed === 'object' && parsed.brand && parsed.material) {
          onClose();
          onOpenPrefill({
            brand: String(parsed.brand),
            material: String(parsed.material),
            materialCategory: (parsed.materialCategory as MaterialCategory) || inferMaterialCategory(String(parsed.material)),
            colorName: parsed.colorName ? String(parsed.colorName) : 'Custom Color',
            colorHex: parsed.colorHex ? String(parsed.colorHex) : '#33658A',
            finish: (parsed.finish as FilamentFinish) || 'basic',
            weightGrams: Number(parsed.weightGrams) || 1000,
            capacityGrams: Number(parsed.capacityGrams) || 1000,
            location: locations[0] ?? 'Shelf',
            nozzleTempC: Number(parsed.nozzleTempC) || 210,
            bedTempC: Number(parsed.bedTempC) || 60,
            rfidUid: uid,
            tagSource: 'manual',
            bannerTitle: `NFC Tag Read (${uid})`,
            bannerSubtitle: `${parsed.brand} ${parsed.material} ${parsed.colorName || ''}`,
          });
          return;
        }
      } catch {
        // Not a JSON payload, treat as standard NFC tag
      }
    }

    // Check if UID is already bound to a spool
    const existingBinding = uidBindings.find(
      (b) => b.uid.toUpperCase() === uid.toUpperCase(),
    );

    if (existingBinding) {
      setBrand(existingBinding.brand);
      setMaterial(existingBinding.material);
      setColorName(existingBinding.colorName);
      setColorHex(existingBinding.colorHex);
    }

    // Switch to bind mode for configuring/saving the UID
    setActiveTab('bind');
  };

  const handleManualTestScan = () => {
    const testUid = generateRandomRfidUid();
    processScannedTag(testUid, null);
  };

  const handleSaveBinding = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedUid) return;

    const parsedWeight = Math.max(0, parseInt(weightGrams, 10) || 1000);
    const parsedCapacity = Math.max(100, parseInt(capacityGrams, 10) || 1000);

    onBindUid({
      uid: scannedUid,
      brand,
      material,
      materialCategory,
      colorName,
      colorHex,
      finish,
      location,
      weightGrams: Math.min(parsedWeight, parsedCapacity),
      capacityGrams: parsedCapacity,
      nozzleTempC: parseInt(nozzleTempC, 10) || 210,
      bedTempC: parseInt(bedTempC, 10) || 60,
    });
    onClose();
  };

  const handlePrepareWrite = (spool: Spool) => {
    setSelectedSpoolForWrite(spool);
    setWriteStatus('waiting');
    setWriteErrorMsg('');

    const payloadObj = {
      brand: spool.brand,
      material: spool.material,
      materialCategory: spool.materialCategory,
      colorName: spool.colorName,
      colorHex: spool.colorHex,
      finish: spool.finish,
      nozzleTempC: spool.nozzleTempC,
      bedTempC: spool.bedTempC,
      capacityGrams: spool.capacityGrams,
      weightGrams: spool.weightGrams,
    };
    const jsonStr = JSON.stringify(payloadObj);

    if (window.NativeNfcBridge?.setPendingWritePayload) {
      window.NativeNfcBridge.setPendingWritePayload(jsonStr);
    }
  };

  const handleSetupUnknownTag = () => {
    if (finderResult.status !== 'unknown') return;
    onClose();
    onOpenPrefill({
      brand: brands[0] ?? 'Generic',
      material: materials[0] ?? 'PLA Basic',
      materialCategory: inferMaterialCategory(materials[0] ?? 'PLA Basic'),
      colorName: 'Custom Color',
      colorHex: '#33658A',
      finish: 'basic',
      weightGrams: 1000,
      capacityGrams: 1000,
      location: locations[0] ?? 'Shelf',
      nozzleTempC: 220,
      bedTempC: 55,
      rfidUid: finderResult.uid,
      tagSource: 'manual',
      bannerTitle: `NFC Tag Read (${finderResult.uid})`,
      bannerSubtitle: 'Unknown spool - set up this filament',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--vault-backdrop)] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="nfc-modal-title"
    >
      <div className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-xl border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] shadow-xl animate-sheet-up sm:max-w-md sm:rounded-xl sm:animate-modal-pop">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[var(--vault-highlight)] bg-[var(--vault-band)] px-5 py-3.5 text-[var(--vault-band-ink)]">
          <div className="flex items-center gap-2">
            {activeTab === 'bind' && (
              <button
                type="button"
                onClick={() => setActiveTab('scan')}
                aria-label="Back to scanner"
                className={`-ml-1.5 flex h-8 w-8 items-center justify-center rounded-md text-[var(--vault-band-sub)] hover:bg-[var(--vault-band-alt)] hover:text-[var(--vault-band-alt-ink)] ${FOCUS_RING}`}
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <Nfc className="h-5 w-5 text-[var(--vault-accent)]" />
            <h2 id="nfc-modal-title" className="text-base font-semibold tracking-tight text-[var(--vault-band-ink)]">
              {mode === 'find'
                ? 'Find Spool'
                : activeTab === 'bind'
                  ? 'Bind Scanned NFC Tag'
                  : 'NFC Tag Tool'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vault-band-sub)] hover:bg-[var(--vault-band-alt)] hover:text-[var(--vault-band-alt-ink)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tab Navigation */}
        {mode === 'tool' && activeTab !== 'bind' && (
          <div className="flex border-b border-[var(--vault-border)] bg-[var(--vault-subtle)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('scan')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                activeTab === 'scan'
                  ? 'bg-[var(--vault-surface)] text-[var(--vault-accent)] shadow-sm'
                  : 'text-[var(--vault-secondary)] hover:text-[var(--vault-ink)]'
              }`}
            >
              Scan Tag
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('write')}
              className={`flex-1 rounded-lg py-2 text-xs font-semibold transition-colors ${
                activeTab === 'write'
                  ? 'bg-[var(--vault-surface)] text-[var(--vault-accent)] shadow-sm'
                  : 'text-[var(--vault-secondary)] hover:text-[var(--vault-ink)]'
              }`}
            >
              Write Tag
            </button>
          </div>
        )}

        {/* TAB 1: SCAN MODE */}
        {activeTab === 'scan' && (
          <div className="flex flex-col items-center justify-center p-6 text-center">
            {/* Animated Radar Pulse Graphic */}
            <div className="relative my-4 flex h-32 w-32 items-center justify-center">
              <div className="absolute inset-0 animate-ping rounded-full bg-[var(--vault-accent)]/20 opacity-75" />
              <div className="absolute inset-2 animate-pulse rounded-full border-2 border-[var(--vault-accent)]/40" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-full bg-[var(--vault-accent)] text-[var(--vault-accent-ink)] shadow-lg">
                <Radio className="h-10 w-10 animate-bounce" />
              </div>
            </div>

            <p className="mt-2 text-base font-semibold text-[var(--vault-ink)]">
              {scanMessage}
            </p>
            <p className="mt-1 text-xs text-[var(--vault-secondary)]">
              Hold an NFC tag or RFID filament spool against the back of your phone.
            </p>

            {mode === 'find' && finderResult.status === 'known' && (
              <div className="mt-5 w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-left">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--vault-ink)]">
                      {finderResult.spool.brand} {finderResult.spool.material}
                    </p>
                    <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
                      {finderResult.spool.colorName} · {finderResult.spool.weightGrams}g remaining
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-[var(--vault-muted)]">
                      UID {finderResult.uid}
                    </p>
                  </div>
                  <span
                    className="h-5 w-5 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: finderResult.spool.colorHex }}
                  />
                </div>
              </div>
            )}

            {mode === 'find' && finderResult.status === 'unknown' && (
              <div className="mt-5 w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-left">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-500" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[var(--vault-ink)]">Unknown spool</p>
                    <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
                      This NFC tag is not linked to a spool in your vault.
                    </p>
                    <p className="mt-2 font-mono text-[10px] text-[var(--vault-muted)]">
                      UID {finderResult.uid}
                    </p>
                    <button
                      type="button"
                      onClick={handleSetupUnknownTag}
                      className={`mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-[var(--vault-accent)] px-3 text-xs font-semibold text-[var(--vault-accent-ink)] ${FOCUS_RING}`}
                    >
                      Set up this spool
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="mt-6 flex w-full flex-col gap-2 border-t border-[var(--vault-border)] pt-4">
              <button
                type="button"
                onClick={handleManualTestScan}
                className={`flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-subtle)] py-2.5 text-xs font-medium text-[var(--vault-ink)] hover:bg-[var(--vault-surface)] ${FOCUS_RING}`}
              >
                <Edit3 className="h-3.5 w-3.5 text-[var(--vault-accent)]" />
                Manual Tag UID Entry
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: WRITE MODE */}
        {activeTab === 'write' && (
          <div className="flex flex-1 flex-col overflow-hidden p-5">
            <p className="mb-3 text-xs text-[var(--vault-secondary)]">
              Select a spool from your vault to write its details to a blank NFC tag (e.g., NTAG213/215).
            </p>

            {spools.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[var(--vault-border-strong)] p-6 text-center text-xs text-[var(--vault-muted)]">
                No spools in your vault yet. Add a spool first to write to NFC tags!
              </div>
            ) : (
              <div className="max-h-56 flex-1 divide-y divide-[var(--vault-border)] overflow-y-auto rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-subtle)]">
                {spools.map((spool) => {
                  const isSelected = selectedSpoolForWrite?.id === spool.id;
                  return (
                    <button
                      key={spool.id}
                      type="button"
                      onClick={() => handlePrepareWrite(spool)}
                      className={`flex w-full items-center gap-3 p-3 text-left transition-colors ${
                        isSelected
                          ? 'bg-[var(--vault-accent-soft)]'
                          : 'hover:bg-[var(--vault-surface)]'
                      }`}
                    >
                      <FilamentSpoolGraphic
                        colorHex={spool.colorHex}
                        finish={spool.finish}
                        percentRemaining={spool.weightGrams / spool.capacityGrams}
                        size={28}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--vault-ink)]">
                          {spool.brand} {spool.material}
                        </p>
                        <p className="truncate text-xs text-[var(--vault-secondary)]">
                          {spool.colorName} · {spool.weightGrams}g / {spool.capacityGrams}g
                        </p>
                      </div>
                      {isSelected && (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--vault-accent)]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {writeStatus === 'waiting' && selectedSpoolForWrite && (
              <div className="mt-4 flex items-center gap-3 rounded-lg border border-[var(--vault-accent)]/30 bg-[var(--vault-accent-soft)] p-3 text-xs text-[var(--vault-ink)]">
                <Smartphone className="h-5 w-5 shrink-0 animate-bounce text-[var(--vault-accent)]" />
                <div>
                  <p className="font-semibold">Ready to write!</p>
                  <p className="text-[11px] opacity-80">
                    Hold NFC tag near the back of device to write details for {selectedSpoolForWrite.colorName}.
                  </p>
                </div>
              </div>
            )}

            {writeStatus === 'success' && (
              <div className="mt-4 flex items-center gap-2 rounded-lg bg-emerald-500/10 p-3 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Successfully wrote spool data to NFC tag!
              </div>
            )}

            {writeStatus === 'error' && (
              <div className="mt-4 rounded-lg bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
                <p className="font-semibold">Write Error</p>
                <p>{writeErrorMsg}</p>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: BIND SCANNED UID FORM */}
        {activeTab === 'bind' && (
          <form onSubmit={handleSaveBinding} className="flex flex-1 flex-col overflow-hidden">
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <div className="border-b border-[var(--vault-border)] pb-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-semibold text-[var(--vault-ink)]">
                    Scanned UID: {scannedUid}
                  </span>
                  <button
                    type="button"
                    onClick={() => setScannedUid(generateRandomRfidUid())}
                    className={`inline-flex items-center gap-1 text-xs font-medium text-[var(--vault-accent)] hover:underline ${FOCUS_RING}`}
                  >
                    <RefreshCw className="h-3 w-3" />
                    Randomize UID
                  </button>
                </div>
                {scannedPayload && (
                  <p className="mt-1 truncate text-xs text-[var(--vault-secondary)]">
                    Payload: {scannedPayload}
                  </p>
                )}
              </div>

              <div className="mt-4 space-y-3">
                {/* Brand & Material */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Brand
                    </label>
                    <input
                      type="text"
                      value={brand}
                      onChange={(e) => setBrand(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Material
                    </label>
                    <input
                      type="text"
                      value={material}
                      onChange={(e) => {
                        setMaterial(e.target.value);
                        setMaterialCategory(inferMaterialCategory(e.target.value));
                      }}
                      className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Color Name & Hex */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Color Name
                    </label>
                    <input
                      type="text"
                      value={colorName}
                      onChange={(e) => setColorName(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Color Hex
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={colorHex}
                        onChange={(e) => setColorHex(e.target.value)}
                        className="h-9 w-9 shrink-0 cursor-pointer rounded border border-[var(--vault-border-strong)] bg-transparent p-0.5"
                      />
                      <input
                        type="text"
                        value={colorHex}
                        onChange={(e) => setColorHex(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs font-mono text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Location & Weight */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Location
                    </label>
                    <select
                      value={location}
                      onChange={(e) => setLocation(e.target.value as SpoolLocation)}
                      className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2 text-xs text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                    >
                      {locations.map((loc) => (
                        <option key={loc} value={loc}>
                          {loc}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                      Weight (g)
                    </label>
                    <input
                      type="number"
                      value={weightGrams}
                      onChange={(e) => setWeightGrams(e.target.value)}
                      className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 font-mono text-xs text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[var(--vault-border)] px-5 py-3">
              <button
                type="button"
                onClick={onClose}
                className={`h-9 rounded-lg border border-[var(--vault-border-strong)] px-3 text-xs font-medium text-[var(--vault-secondary)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={`h-9 rounded-lg bg-[var(--vault-accent)] px-4 text-xs font-semibold text-[var(--vault-accent-ink)] hover:bg-[var(--vault-accent-hover)] ${FOCUS_RING}`}
              >
                Bind UID &amp; Save
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

declare global {
  interface Window {
    NativeNfcBridge?: {
      setPendingWritePayload?: (payload: string) => void;
      clearPendingWritePayload?: () => void;
      isNfcAvailable?: () => boolean;
      isNfcEnabled?: () => boolean;
      startNfcScanning?: () => void;
      stopNfcScanning?: () => void;
    };
  }
}
