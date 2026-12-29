import { useEffect, useMemo, useState } from 'react';
import { Nfc, Plus, Star, X } from 'lucide-react';
import {
  MATERIAL_CATEGORIES,
  type DraftSpoolPrefill,
  type FilamentFinish,
  type MaterialCategory,
  type Spool,
  type SpoolLocation,
  type UidBinding,
} from '../types/filament';
import { clampWeight, inferMaterialCategory } from '../utils/storage';
import { getSpoolForUid } from '../utils/nfc';
import { ColorFromPhotoPicker } from './ColorFromPhotoPicker';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

const ADD_NEW_VALUE = '__add_new__';

interface AddSpoolModalProps {
  open: boolean;
  brands: string[];
  materials: string[];
  locations: string[];
  editingSpool?: Spool | null;
  prefill?: DraftSpoolPrefill | null;
  spools?: Spool[];
  uidBindings?: UidBinding[];
  onAddBrand: (brand: string) => void;
  onAddMaterial: (material: string) => void;
  onAddLocation: (location: string) => void;
  onClose: () => void;
  onSave: (
    data: Omit<Spool, 'id' | 'claimedBy' | 'claimedAt' | 'updatedAt'>,
    existingId?: string,
  ) => void;
}

const FINISH_OPTIONS: Array<{ value: FilamentFinish; label: string }> = [
  { value: 'basic', label: 'Basic / Gloss' },
  { value: 'matte', label: 'Matte' },
  { value: 'silk', label: 'Silk Metallic' },
  { value: 'hf', label: 'High-Flow' },
  { value: 'plus', label: 'PLA+' },
];

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-surface)]';

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25';

export function AddSpoolModal({
  open,
  brands,
  materials,
  locations,
  editingSpool,
  prefill,
  spools = [],
  uidBindings = [],
  onAddBrand,
  onAddMaterial,
  onAddLocation,
  onClose,
  onSave,
}: AddSpoolModalProps) {
  const [brand, setBrand] = useState('Bambu Lab');
  const [material, setMaterial] = useState('PLA Basic');
  const [addingBrand, setAddingBrand] = useState(false);
  const [newBrandInput, setNewBrandInput] = useState('');
  const [addingMaterial, setAddingMaterial] = useState(false);
  const [newMaterialInput, setNewMaterialInput] = useState('');
  const [addingLocation, setAddingLocation] = useState(false);
  const [newLocationInput, setNewLocationInput] = useState('');

  const [materialCategory, setMaterialCategory] = useState<MaterialCategory>('PLA');
  const [colorName, setColorName] = useState('Jade White');
  const [colorHex, setColorHex] = useState('#33658A');
  const [finish, setFinish] = useState<FilamentFinish>('basic');
  const [capacityGrams, setCapacityGrams] = useState('1000');
  const [weightGrams, setWeightGrams] = useState('1000');
  const [location, setLocation] = useState<SpoolLocation>(locations[0] ?? 'Shelf');
  const [nozzleTempC, setNozzleTempC] = useState('220');
  const [bedTempC, setBedTempC] = useState('55');
  const [onWishlist, setOnWishlist] = useState(false);
  const [rfidUid, setRfidUid] = useState('');
  const [rfidUids, setRfidUids] = useState<string[]>([]);
  const [tagSource, setTagSource] = useState<'manual' | 'anycubic-ace' | 'bambu-rfid'>('manual');
  const [error, setError] = useState('');
  const [nfcScanning, setNfcScanning] = useState(false);
  const [nfcMessage, setNfcMessage] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setAddingBrand(false);
    setNewBrandInput('');
    setAddingMaterial(false);
    setNewMaterialInput('');
    setAddingLocation(false);
    setNewLocationInput('');

    if (editingSpool) {
      setBrand(editingSpool.brand);
      setMaterial(editingSpool.material);
      setMaterialCategory(editingSpool.materialCategory);
      setColorName(editingSpool.colorName);
      setColorHex(editingSpool.colorHex);
      setFinish(editingSpool.finish);
      setCapacityGrams(String(editingSpool.capacityGrams));
      setWeightGrams(String(editingSpool.weightGrams));
      setLocation(editingSpool.location);
      setNozzleTempC(String(editingSpool.nozzleTempC));
      setBedTempC(String(editingSpool.bedTempC));
      setOnWishlist(editingSpool.onWishlist);
      setRfidUid(editingSpool.rfidUid ?? '');
      setRfidUids([
        ...new Set([
          ...(editingSpool.rfidUids ?? []),
          ...(editingSpool.rfidUid ? [editingSpool.rfidUid] : []),
        ]),
      ]);
      setTagSource(editingSpool.tagSource ?? 'manual');
    } else if (prefill) {
      setBrand(prefill.brand);
      setMaterial(prefill.material);
      setMaterialCategory(prefill.materialCategory);
      setColorName(prefill.colorName);
      setColorHex(prefill.colorHex);
      setFinish(prefill.finish);
      setCapacityGrams(String(prefill.capacityGrams));
      setWeightGrams(String(prefill.weightGrams));
      setLocation(prefill.location);
      setNozzleTempC(String(prefill.nozzleTempC));
      setBedTempC(String(prefill.bedTempC));
      setOnWishlist(Boolean(prefill.onWishlist));
      setRfidUid(prefill.rfidUid ?? '');
      setRfidUids([
        ...new Set([
          ...(prefill.rfidUids ?? []),
          ...(prefill.rfidUid ? [prefill.rfidUid] : []),
        ]),
      ]);
      setTagSource(prefill.tagSource ?? 'manual');
    } else {
      setBrand(brands[0] ?? 'Bambu Lab');
      setMaterial(materials[0] ?? 'PLA Basic');
      setMaterialCategory(inferMaterialCategory(materials[0] ?? 'PLA Basic'));
      setColorName('');
      setColorHex('#33658A');
      setFinish('basic');
      setCapacityGrams('1000');
      setWeightGrams('1000');
      setLocation(locations[0] ?? 'Shelf');
      setNozzleTempC('220');
      setBedTempC('55');
      setOnWishlist(false);
      setRfidUid('');
      setRfidUids([]);
      setTagSource('manual');
    }
  }, [open, editingSpool, prefill]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !nfcScanning) return;

    const applyScannedTag = (uid: string, rawPayload?: string | null) => {
      setRfidUid(uid);
      setRfidUids((prev) =>
        prev.some((item) => item.toUpperCase() === uid.toUpperCase())
          ? prev
          : [...prev, uid],
      );
      setTagSource('manual');

      let matchedSpool = getSpoolForUid(uid, spools, uidBindings);

      const binding = uidBindings.find((item) =>
        item.uid.toUpperCase() === uid.toUpperCase(),
      );
      if (!matchedSpool && binding) {
        matchedSpool = spools.find((spool) => spool.id === binding.spoolId) ?? null;
      }

      if (!matchedSpool && rawPayload) {
        try {
          const parsed = JSON.parse(rawPayload);
          if (parsed && typeof parsed === 'object' && parsed.brand && parsed.material) {
            setBrand(String(parsed.brand));
            setMaterial(String(parsed.material));
            setMaterialCategory((parsed.materialCategory as MaterialCategory) || inferMaterialCategory(String(parsed.material)));
            setColorName(parsed.colorName ? String(parsed.colorName) : 'Custom Color');
            setColorHex(parsed.colorHex ? String(parsed.colorHex) : '#33658A');
            setFinish((parsed.finish as FilamentFinish) || 'basic');
            setCapacityGrams(String(Number(parsed.capacityGrams) || 1000));
            setWeightGrams(String(Number(parsed.weightGrams) || 1000));
            setNozzleTempC(String(Number(parsed.nozzleTempC) || 220));
            setBedTempC(String(Number(parsed.bedTempC) || 55));
            setNfcMessage('Spool details loaded from this tag.');
            setNfcScanning(false);
            return;
          }
        } catch {
          // Continue to UID-only matching below.
        }
      }

      if (matchedSpool) {
        setBrand(matchedSpool.brand);
        setMaterial(matchedSpool.material);
        setMaterialCategory(matchedSpool.materialCategory);
        setColorName(matchedSpool.colorName);
        setColorHex(matchedSpool.colorHex);
        setFinish(matchedSpool.finish);
        setCapacityGrams(String(matchedSpool.capacityGrams));
        setWeightGrams(String(matchedSpool.weightGrams));
        setLocation(matchedSpool.location);
        setNozzleTempC(String(matchedSpool.nozzleTempC));
        setBedTempC(String(matchedSpool.bedTempC));
        setRfidUid(matchedSpool.rfidUid ?? uid);
        setRfidUids([
          ...new Set([
            ...(matchedSpool.rfidUids ?? []),
            ...(matchedSpool.rfidUid ? [matchedSpool.rfidUid] : []),
            uid,
          ]),
        ]);
        setNfcMessage('Existing spool details loaded.');
      } else if (binding) {
        setBrand(binding.brand);
        setMaterial(binding.material);
        setColorName(binding.colorName);
        setColorHex(binding.colorHex);
        setMaterialCategory(inferMaterialCategory(binding.material));
        setNfcMessage('Saved spool details loaded.');
      } else {
        setNfcMessage('Tag attached. Enter or confirm the spool details.');
      }
      setNfcScanning(false);
    };

    const handleNativeScan = (event: Event) => {
      const customEvent = event as CustomEvent<{ uid?: string; payload?: string }>;
      if (customEvent.detail?.uid) {
        applyScannedTag(customEvent.detail.uid, customEvent.detail.payload);
      }
    };

    let controller: AbortController | null = null;
    window.addEventListener('nativeNfcScanned', handleNativeScan);
    if (window.NativeNfcBridge?.isNfcAvailable && !window.NativeNfcBridge.isNfcAvailable()) {
      setNfcMessage('This device does not have NFC hardware.');
      setNfcScanning(false);
    } else if (window.NativeNfcBridge?.isNfcEnabled && !window.NativeNfcBridge.isNfcEnabled()) {
      setNfcMessage('Turn on NFC in Android settings, then try again.');
      setNfcScanning(false);
    } else {
      window.NativeNfcBridge?.startNfcScanning?.();
    }
    if ('NDEFReader' in window) {
      try {
        controller = new AbortController();
        const reader = new (window as unknown as {
          NDEFReader: new () => {
            scan: (options: { signal: AbortSignal }) => Promise<void>;
            addEventListener: (type: 'reading', listener: (event: {
              serialNumber?: string;
              message?: { records?: Array<{ data?: ArrayBuffer }> };
            }) => void) => void;
          };
        }).NDEFReader();
        void reader.scan({ signal: controller.signal }).catch(() => undefined);
        reader.addEventListener('reading', (event) => {
          if (!event.serialNumber) return;
          let payload: string | undefined;
          const record = event.message?.records?.[0];
          if (record?.data) payload = new TextDecoder().decode(record.data);
          applyScannedTag(event.serialNumber.toUpperCase().replace(/:/g, ':'), payload);
        });
      } catch {
        // Native Android NFC remains active through the Java bridge.
      }
    }

    return () => {
      window.removeEventListener('nativeNfcScanned', handleNativeScan);
      controller?.abort();
      window.NativeNfcBridge?.stopNfcScanning?.();
    };
  }, [open, nfcScanning, spools, uidBindings]);

  const brandOptions = useMemo(() => {
    if (brand && !brands.some((b) => b.toLowerCase() === brand.toLowerCase())) {
      return [...brands, brand];
    }
    return brands;
  }, [brands, brand]);

  const materialOptions = useMemo(() => {
    if (material && !materials.some((m) => m.toLowerCase() === material.toLowerCase())) {
      return [...materials, material];
    }
    return materials;
  }, [materials, material]);

  const locationOptions = useMemo(() => {
    if (location && !locations.some((l) => l.toLowerCase() === location.toLowerCase())) {
      return [...locations, location];
    }
    return locations;
  }, [locations, location]);

  if (!open) return null;

  const handleBrandSelect = (value: string) => {
    if (value === ADD_NEW_VALUE) {
      setAddingBrand(true);
      setNewBrandInput('');
      return;
    }
    setBrand(value);
    setAddingBrand(false);
  };

  const handleConfirmNewBrand = () => {
    const trimmed = newBrandInput.trim();
    if (!trimmed) return;
    onAddBrand(trimmed);
    setBrand(trimmed);
    setNewBrandInput('');
    setAddingBrand(false);
  };

  const handleMaterialSelect = (value: string) => {
    if (value === ADD_NEW_VALUE) {
      setAddingMaterial(true);
      setNewMaterialInput('');
      return;
    }
    setMaterial(value);
    setMaterialCategory(inferMaterialCategory(value));
    setAddingMaterial(false);
  };

  const handleConfirmNewMaterial = () => {
    const trimmed = newMaterialInput.trim();
    if (!trimmed) return;
    onAddMaterial(trimmed);
    setMaterial(trimmed);
    setMaterialCategory(inferMaterialCategory(trimmed));
    setNewMaterialInput('');
    setAddingMaterial(false);
  };

  const handleLocationSelect = (value: string) => {
    if (value === ADD_NEW_VALUE) {
      setAddingLocation(true);
      setNewLocationInput('');
      return;
    }
    setLocation(value);
    setAddingLocation(false);
  };

  const handleConfirmNewLocation = () => {
    const trimmed = newLocationInput.trim();
    if (!trimmed) return;
    onAddLocation(trimmed);
    setLocation(trimmed);
    setNewLocationInput('');
    setAddingLocation(false);
  };

  const parsedCapacity = Math.max(100, parseInt(capacityGrams, 10) || 1000);
  const parsedWeight = clampWeight(parseInt(weightGrams, 10) || 0, parsedCapacity);
  const previewRatio = parsedWeight / parsedCapacity;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalBrand = (addingBrand && newBrandInput.trim() ? newBrandInput.trim() : brand).trim();
    const finalMaterial = (
      addingMaterial && newMaterialInput.trim() ? newMaterialInput.trim() : material
    ).trim();
    const finalLocation = (
      addingLocation && newLocationInput.trim() ? newLocationInput.trim() : location
    ).trim() || 'Shelf';

    if (!finalBrand || !finalMaterial || !colorName.trim()) {
      setError('Enter a brand, material type, and color name.');
      return;
    }

    if (addingBrand && newBrandInput.trim()) onAddBrand(finalBrand);
    if (addingMaterial && newMaterialInput.trim()) onAddMaterial(finalMaterial);
    if (addingLocation && newLocationInput.trim()) onAddLocation(finalLocation);

    const cleanHex = /^#[0-9A-Fa-f]{6}$/.test(colorHex.trim()) ? colorHex.trim() : '#627485';
    onSave(
      {
        brand: finalBrand,
        material: finalMaterial,
        materialCategory: materialCategory || inferMaterialCategory(finalMaterial),
        colorName: colorName.trim(),
        colorHex: cleanHex.toUpperCase(),
        finish,
        weightGrams: parsedWeight,
        capacityGrams: parsedCapacity,
        location: finalLocation,
        nozzleTempC: Math.max(150, Math.min(350, parseInt(nozzleTempC, 10) || 220)),
        bedTempC: Math.max(0, Math.min(130, parseInt(bedTempC, 10) || 55)),
        onWishlist,
        rfidUid: rfidUid.trim() || undefined,
        rfidUids: rfidUids.length > 0
          ? rfidUids.map((item) => item.trim().toUpperCase()).filter(Boolean)
          : rfidUid.trim()
            ? [rfidUid.trim().toUpperCase()]
            : undefined,
        tagSource,
      },
      editingSpool?.id,
    );
    onClose();
  };

  const isEditing = Boolean(editingSpool);
  const isNfcPrefill = !isEditing && Boolean(prefill?.bannerTitle);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--vault-backdrop)] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-spool-title"
    >
      <div className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-xl border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] shadow-xl animate-sheet-up sm:max-w-lg sm:rounded-xl sm:animate-modal-pop">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[var(--vault-highlight)] bg-[var(--vault-band-alt)] px-5 py-3.5 text-[var(--vault-band-alt-ink)]">
          <h2 id="add-spool-title" className="text-base font-semibold tracking-tight text-[var(--vault-band-alt-ink)]">
            {isEditing ? 'Edit spool' : isNfcPrefill ? 'Save scanned spool' : 'Add spool'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vault-band-alt-sub)] hover:bg-[var(--vault-band)] hover:text-[var(--vault-band-ink)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <form id="add-spool-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4">
          {isNfcPrefill && prefill && (
            <div className="mb-4 border-b border-[var(--vault-accent-border)] pb-3 text-xs">
              <p className="font-semibold text-[var(--vault-accent)]">{prefill.bannerTitle}</p>
              {prefill.bannerSubtitle && (
                <p className="mt-0.5 font-mono text-[11px] text-[var(--vault-secondary)]">
                  {prefill.bannerSubtitle}
                </p>
              )}
            </div>
          )}

          {/* Unboxed Live Preview */}
          <div className="mb-5 flex items-center gap-3.5 border-b border-[var(--vault-border)] pb-4">
            <FilamentSpoolGraphic
              colorHex={colorHex}
              finish={finish}
              percentRemaining={previewRatio}
              size={56}
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-[var(--vault-secondary)]">
                {brand || 'Brand'} · {material || 'Material'}
              </p>
              <p className="truncate text-base font-semibold text-[var(--vault-ink)]">
                {colorName || 'Color name'}
              </p>
              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[var(--vault-muted)]">
                {parsedWeight}g / {parsedCapacity}g · {nozzleTempC}°C / {bedTempC}°C
              </p>
            </div>
          </div>

          {/* Brand & Material */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="spool-brand" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Brand
              </label>
              <select
                id="spool-brand"
                value={addingBrand ? ADD_NEW_VALUE : brand}
                onChange={(e) => handleBrandSelect(e.target.value)}
                className={INPUT_CLASS}
              >
                {brandOptions.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
                <option value={ADD_NEW_VALUE}>+ Add brand</option>
              </select>

              {addingBrand && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newBrandInput}
                    onChange={(e) => setNewBrandInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmNewBrand();
                      }
                    }}
                    placeholder="New brand"
                    autoFocus
                    className={`${INPUT_CLASS} h-9 flex-1 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={handleConfirmNewBrand}
                    disabled={!newBrandInput.trim()}
                    className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[var(--vault-accent)] px-2.5 text-xs font-semibold text-[var(--vault-accent-ink)] disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingBrand(false);
                      setNewBrandInput('');
                    }}
                    className={`h-9 shrink-0 rounded-lg px-2 text-xs text-[var(--vault-secondary)] ${FOCUS_RING}`}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="spool-material" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Material type
              </label>
              <select
                id="spool-material"
                value={addingMaterial ? ADD_NEW_VALUE : material}
                onChange={(e) => handleMaterialSelect(e.target.value)}
                className={INPUT_CLASS}
              >
                {materialOptions.map((m) => (
                  <option key={m} value={m}>{m}</option>
                ))}
                <option value={ADD_NEW_VALUE}>+ Add material</option>
              </select>

              {addingMaterial && (
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={newMaterialInput}
                    onChange={(e) => setNewMaterialInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleConfirmNewMaterial();
                      }
                    }}
                    placeholder="e.g., ASA, PLA-CF"
                    autoFocus
                    className={`${INPUT_CLASS} h-9 flex-1 text-xs`}
                  />
                  <button
                    type="button"
                    onClick={handleConfirmNewMaterial}
                    disabled={!newMaterialInput.trim()}
                    className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[var(--vault-accent)] px-2.5 text-xs font-semibold text-[var(--vault-accent-ink)] disabled:opacity-45 ${FOCUS_RING}`}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingMaterial(false);
                      setNewMaterialInput('');
                    }}
                    className={`h-9 shrink-0 rounded-lg px-2 text-xs text-[var(--vault-secondary)] ${FOCUS_RING}`}
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Color Name & Hex */}
          <div className="mt-3 grid grid-cols-5 gap-3">
            <div className="col-span-3">
              <label htmlFor="spool-color-name" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Color name
              </label>
              <input
                id="spool-color-name"
                type="text"
                value={colorName}
                onChange={(e) => setColorName(e.target.value)}
                placeholder="Jade White"
                className={INPUT_CLASS}
              />
            </div>
            <div className="col-span-2">
              <label htmlFor="spool-color-hex" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Hex
              </label>
              <div className="flex h-10 items-center gap-2 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2 focus-within:border-[var(--vault-accent)] focus-within:ring-2 focus-within:ring-[var(--vault-accent)]/25">
                <input
                  type="color"
                  aria-label="Pick swatch color"
                  value={/^#[0-9A-Fa-f]{6}$/.test(colorHex) ? colorHex : '#627485'}
                  onChange={(e) => setColorHex(e.target.value.toUpperCase())}
                  className="h-6 w-6 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  id="spool-color-hex"
                  type="text"
                  value={colorHex}
                  onChange={(e) => setColorHex(e.target.value)}
                  className="w-full min-w-0 bg-transparent font-mono text-xs uppercase text-[var(--vault-ink)] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Photo Color Sampler */}
          <ColorFromPhotoPicker
            currentHex={/^#[0-9A-Fa-f]{6}$/.test(colorHex) ? colorHex : '#627485'}
            onPickColor={(hex) => setColorHex(hex)}
          />

          {/* Filter Group & Finish */}
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="spool-category" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Filter group
              </label>
              <select
                id="spool-category"
                value={materialCategory}
                onChange={(e) => setMaterialCategory(e.target.value as MaterialCategory)}
                className={INPUT_CLASS}
              >
                {MATERIAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="spool-finish" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Finish
              </label>
              <select
                id="spool-finish"
                value={finish}
                onChange={(e) => setFinish(e.target.value as FilamentFinish)}
                className={INPUT_CLASS}
              >
                {FINISH_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Weight & Location */}
          <div className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="spool-weight" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Remaining (g)
              </label>
              <input
                id="spool-weight"
                type="number"
                inputMode="numeric"
                min={0}
                max={5000}
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="spool-capacity" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Spool size (g)
              </label>
              <input
                id="spool-capacity"
                type="number"
                inputMode="numeric"
                min={100}
                max={5000}
                value={capacityGrams}
                onChange={(e) => setCapacityGrams(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="spool-location" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Location
              </label>
              <select
                id="spool-location"
                value={addingLocation ? ADD_NEW_VALUE : location}
                onChange={(e) => handleLocationSelect(e.target.value)}
                className={`${INPUT_CLASS} px-2.5`}
              >
                {locationOptions.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
                <option value={ADD_NEW_VALUE}>+ Add location</option>
              </select>
            </div>
          </div>

          {addingLocation && (
            <div className="mt-2 flex items-center gap-1.5">
              <input
                type="text"
                value={newLocationInput}
                onChange={(e) => setNewLocationInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleConfirmNewLocation();
                  }
                }}
                placeholder="New location (e.g., Closet, Rack B)"
                autoFocus
                className={`${INPUT_CLASS} h-9 flex-1 text-xs`}
              />
              <button
                type="button"
                onClick={handleConfirmNewLocation}
                disabled={!newLocationInput.trim()}
                className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg bg-[var(--vault-accent)] px-3 text-xs font-semibold text-[var(--vault-accent-ink)] disabled:opacity-45 ${FOCUS_RING}`}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingLocation(false);
                  setNewLocationInput('');
                }}
                className={`h-9 shrink-0 rounded-lg px-2 text-xs text-[var(--vault-secondary)] ${FOCUS_RING}`}
              >
                Cancel
              </button>
            </div>
          )}

          {/* Temps & Optional UID */}
          <div className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="spool-nozzle" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Nozzle (°C)
              </label>
              <input
                id="spool-nozzle"
                type="number"
                inputMode="numeric"
                min={150}
                max={350}
                value={nozzleTempC}
                onChange={(e) => setNozzleTempC(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="spool-bed" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Bed (°C)
              </label>
              <input
                id="spool-bed"
                type="number"
                inputMode="numeric"
                min={0}
                max={130}
                value={bedTempC}
                onChange={(e) => setBedTempC(e.target.value)}
                className={`${INPUT_CLASS} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="spool-uid" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                RFID UID
              </label>
              <div className="flex gap-2">
                <input
                  id="spool-uid"
                  type="text"
                  value={rfidUid}
                  onChange={(e) => setRfidUid(e.target.value.toUpperCase())}
                  onBlur={() => {
                    const uid = rfidUid.trim().toUpperCase();
                    if (uid) {
                      setRfidUids((prev) =>
                        prev.some((item) => item.toUpperCase() === uid)
                          ? prev
                          : [...prev, uid],
                      );
                    }
                  }}
                  placeholder="Optional"
                  className={`${INPUT_CLASS} px-2.5 font-mono text-xs uppercase`}
                />
                <button
                  type="button"
                  onClick={() => {
                    setNfcScanning(true);
                    setNfcMessage('Hold this spool near the back of the phone.');
                  }}
                  className={`h-10 shrink-0 rounded-lg border border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] px-3 text-xs font-semibold text-[var(--vault-accent)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
                >
                  <span className="flex items-center gap-1.5">
                    <Nfc className={`h-3.5 w-3.5 ${nfcScanning ? 'animate-pulse' : ''}`} />
                    Scan
                  </span>
                </button>
              </div>
              {nfcMessage && (
                <p className="mt-1.5 text-[11px] text-[var(--vault-secondary)]" role="status">
                  {nfcMessage}
                </p>
              )}
              {rfidUids.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {rfidUids.map((uid) => (
                    <span
                      key={uid}
                      className="inline-flex items-center gap-1 rounded-md border border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] px-2 py-1 font-mono text-[10px] text-[var(--vault-accent)]"
                    >
                      {uid}
                      <button
                        type="button"
                        onClick={() => {
                          setRfidUids((prev) => prev.filter((item) => item !== uid));
                          if (rfidUid === uid) {
                            setRfidUid('');
                          }
                        }}
                        aria-label={`Remove NFC tag ${uid}`}
                        className="ml-0.5 font-sans text-xs leading-none"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Wishlist Star Toggle */}
          <button
            type="button"
            onClick={() => setOnWishlist((prev) => !prev)}
            className={`mt-4 flex h-10 w-full items-center justify-between rounded-lg border px-3 text-sm font-medium transition-colors ${FOCUS_RING} ${
              onWishlist
                ? 'border-[var(--vault-accent-border)] bg-[var(--vault-accent-soft)] text-[var(--vault-accent)]'
                : 'border-[var(--vault-border-strong)] text-[var(--vault-secondary)] hover:text-[var(--vault-ink)]'
            }`}
          >
            <span>Include on Gift Wishlist</span>
            <Star className="h-4 w-4" fill={onWishlist ? 'currentColor' : 'none'} />
          </button>

          {error && (
            <p className="mt-3 text-xs font-medium text-[var(--vault-danger)]" role="alert">
              {error}
            </p>
          )}
        </form>

        {/* Pinned Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--vault-border)] bg-[var(--vault-surface)] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className={`h-10 rounded-lg border border-[var(--vault-border-strong)] px-4 text-sm font-medium text-[var(--vault-secondary)] hover:bg-[var(--vault-subtle)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-spool-form"
            className={`h-10 rounded-lg bg-[var(--vault-highlight)] px-5 text-sm font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
          >
            {isEditing ? 'Save changes' : 'Save spool'}
          </button>
        </div>
      </div>
    </div>
  );
}
