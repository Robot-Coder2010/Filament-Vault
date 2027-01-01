import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { LOW_STOCK_THRESHOLD_G, type PrinterRecord, type Spool } from '../types/filament';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

interface LogPrintModalProps {
  open: boolean;
  spools: Spool[];
  printers: PrinterRecord[];
  lowStockThreshold?: number;
  onClose: () => void;
  onConfirmLog: (
    deductions: Array<{ spoolId: string; gramsUsed: number }>,
    note: string,
    photoDataUrl?: string,
    printerId?: string,
  ) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-surface)]';

export function LogPrintModal({
  open,
  spools,
  printers,
  lowStockThreshold = LOW_STOCK_THRESHOLD_G,
  onClose,
  onConfirmLog,
}: LogPrintModalProps) {
  const [selected, setSelected] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [printerId, setPrinterId] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelected({});
    setNote('');
    setPrinterId('');
    setPhotoDataUrl('');
    setError('');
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

  const toggleSpool = (spool: Spool) => {
    setError('');
    setSelected((prev) => {
      if (Object.prototype.hasOwnProperty.call(prev, spool.id)) {
        const next = { ...prev };
        delete next[spool.id];
        return next;
      }
      return { ...prev, [spool.id]: '45' };
    });
  };

  const updateGrams = (id: string, value: string) => {
    setError('');
    setSelected((prev) => ({ ...prev, [id]: value }));
  };

  const entries = Object.entries(selected).map(([spoolId, raw]) => {
    const spool = spools.find((s) => s.id === spoolId);
    const grams = Math.max(0, parseInt(raw, 10) || 0);
    return { spool, spoolId, raw, grams };
  });

  const validEntries = entries.filter((e) => e.spool && e.grams > 0);
  const totalGrams = validEntries.reduce((sum, e) => sum + e.grams, 0);
  const totalCost = validEntries.reduce((sum, entry) => {
    const spool = entry.spool;
    if (!spool || spool.price === undefined || spool.capacityGrams <= 0) return sum;
    return sum + spool.price * entry.grams / spool.capacityGrams;
  }, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validEntries.length === 0) {
      setError('Select at least one spool and enter grams used.');
      return;
    }
    onConfirmLog(
      validEntries.map((item) => ({ spoolId: item.spoolId, gramsUsed: item.grams })),
      note.trim(),
      photoDataUrl || undefined,
      printerId || undefined,
    );
    onClose();
  };

  const handlePhotoChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (!file.type.startsWith('image/')) {
      setError('Choose an image file.');
      event.target.value = '';
      return;
    }

    const imageUrl = URL.createObjectURL(file);
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error('The selected image could not be opened.'));
        image.src = imageUrl;
      });
      const scale = Math.min(1, 1200 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Image processing is unavailable on this device.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      setPhotoDataUrl(canvas.toDataURL('image/jpeg', 0.78));
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : 'Could not load this image.');
    } finally {
      URL.revokeObjectURL(imageUrl);
      event.target.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--vault-backdrop)] animate-fade-in sm:items-center sm:p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="log-print-title"
    >
      <div className="flex max-h-[90dvh] w-full flex-col overflow-hidden rounded-t-xl border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] shadow-xl animate-sheet-up sm:max-w-lg sm:rounded-xl sm:animate-modal-pop">
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-[var(--vault-highlight)] bg-[var(--vault-band-alt)] px-5 py-3.5 text-[var(--vault-band-alt-ink)]">
          <div>
            <h2 id="log-print-title" className="text-base font-semibold leading-tight text-[var(--vault-band-alt-ink)]">
              Log print
            </h2>
            <p className="text-xs text-[var(--vault-band-alt-sub)]">Select spools used and enter grams.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className={`flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vault-band-alt-sub)] hover:bg-[var(--vault-band)] hover:text-[var(--vault-band-ink)] ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <form id="log-print-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-5 py-4">
          <div className="mb-4">
            <label htmlFor="print-note" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
              Print name (optional)
            </label>
            <input
              id="print-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g., Gridfinity organizer tray"
              className="h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25"
            />
          </div>

          {printers.length > 0 && (
            <div className="mb-4">
              <label htmlFor="print-printer" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
                Printer (optional)
              </label>
              <select id="print-printer" value={printerId} onChange={(event) => setPrinterId(event.target.value)} className="h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)]">
                <option value="">Not specified</option>
                {printers.map((printer) => <option key={printer.id} value={printer.id}>{printer.name}</option>)}
              </select>
            </div>
          )}

          <div className="mb-4">
            <label htmlFor="print-photo" className="mb-1 block text-xs font-medium text-[var(--vault-secondary)]">
              Print photo (optional)
            </label>
            <input id="print-photo" type="file" accept="image/*" capture="environment" onChange={handlePhotoChange} className="block w-full text-xs text-[var(--vault-secondary)] file:mr-3 file:rounded-lg file:border-0 file:bg-[var(--vault-accent-soft)] file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[var(--vault-accent)]" />
            {photoDataUrl && (
              <div className="mt-2 flex items-start gap-3">
                <img src={photoDataUrl} alt="Selected print" className="h-24 w-24 rounded-lg object-cover" />
                <button type="button" onClick={() => setPhotoDataUrl('')} className="rounded-lg px-2 py-1 text-xs font-medium text-[var(--vault-danger)] hover:bg-[var(--vault-danger-bg)]">Remove photo</button>
              </div>
            )}
          </div>

          <p className="mb-1.5 text-xs font-medium text-[var(--vault-secondary)]">Spools</p>

          <div className="divide-y divide-[var(--vault-border)] border-t border-b border-[var(--vault-border)]">
            {spools.map((spool) => {
              const isSelected = Object.prototype.hasOwnProperty.call(selected, spool.id);
              const rawVal = selected[spool.id] ?? '';
              const used = Math.max(0, parseInt(rawVal, 10) || 0);
              const after = Math.max(0, spool.weightGrams - used);
              const exceeds = isSelected && used > spool.weightGrams;
              const becomesLow = isSelected && used > 0 && after < lowStockThreshold;

              return (
                <div
                  key={spool.id}
                  className={isSelected ? 'bg-[var(--vault-accent-soft)] px-2.5' : 'px-1'}
                >
                  <button
                    type="button"
                    onClick={() => toggleSpool(spool)}
                    className={`flex min-h-[54px] w-full items-center gap-3 py-2 text-left ${FOCUS_RING}`}
                  >
                    <div
                      className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                        isSelected
                          ? 'border-[var(--vault-accent)] bg-[var(--vault-accent)] text-[var(--vault-accent-ink)]'
                          : 'border-[var(--vault-border-strong)] bg-[var(--vault-surface)]'
                      }`}
                    >
                      {isSelected && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                    </div>

                    <FilamentSpoolGraphic
                      colorHex={spool.colorHex}
                      secondaryColorHex={spool.secondaryColorHex}
                      tertiaryColorHex={spool.tertiaryColorHex}
                      colorMode={spool.colorMode}
                      transparencyPercent={spool.transparencyPercent}
                      filamentLook={spool.filamentLook}
                      glitterColorHex={spool.glitterColorHex}
                      finish={spool.finish}
                      percentRemaining={spool.capacityGrams > 0 ? spool.weightGrams / spool.capacityGrams : 0}
                      size={34}
                    />

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-[var(--vault-ink)]">
                        {spool.colorName}
                      </p>
                      <p className="truncate text-xs text-[var(--vault-secondary)]">
                        {spool.brand} · {spool.material} · {spool.location}
                      </p>
                    </div>

                    <span className="shrink-0 font-mono text-xs tabular-nums text-[var(--vault-secondary)]">
                      {spool.weightGrams}g
                    </span>
                  </button>

                  {isSelected && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--vault-accent-border)] py-2.5 pl-8">
                      <div className="flex items-center gap-2">
                        <label
                          htmlFor={`grams-${spool.id}`}
                          className="text-xs font-medium text-[var(--vault-ink)]"
                        >
                          Used
                        </label>
                        <div className="relative w-24">
                          <input
                            id={`grams-${spool.id}`}
                            type="number"
                            inputMode="numeric"
                            min={1}
                            max={spool.capacityGrams}
                            value={rawVal}
                            onChange={(e) => updateGrams(spool.id, e.target.value)}
                            className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] pl-2.5 pr-6 font-mono text-xs font-semibold tabular-nums text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25"
                          />
                          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--vault-muted)]">
                            g
                          </span>
                        </div>
                      </div>

                      <div className="font-mono text-xs tabular-nums">
                        {exceeds ? (
                          <span className="font-medium text-[var(--vault-danger)]">
                            Clamped to 0g
                          </span>
                        ) : (
                          <span className={becomesLow ? 'font-medium text-[var(--vault-danger)]' : 'text-[var(--vault-ink)]'}>
                            {spool.weightGrams}g → {after}g
                            {becomesLow ? ' (low)' : ''}
                            {spool.price !== undefined && spool.capacityGrams > 0 && (
                              <span className="ml-2 text-[var(--vault-secondary)]">
                                (${(spool.price * used / spool.capacityGrams).toFixed(2)})
                              </span>
                            )}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {error && (
            <p className="mt-3 text-xs font-medium text-[var(--vault-danger)]" role="alert">
              {error}
            </p>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--vault-border)] bg-[var(--vault-surface)] px-5 py-3">
          <div className="min-w-0">
            <p className="text-[11px] text-[var(--vault-secondary)]">
              {validEntries.length} selected
            </p>
            <p className="font-mono text-sm font-semibold tabular-nums text-[var(--vault-ink)]">
              -{totalGrams}g
            </p>
            {totalCost > 0 && (
              <p className="font-mono text-xs tabular-nums text-[var(--vault-danger)]">
                -${totalCost.toFixed(2)}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className={`h-10 rounded-lg border border-[var(--vault-border-strong)] px-4 text-sm font-medium text-[var(--vault-secondary)] hover:bg-[var(--vault-subtle)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
            >
              Cancel
            </button>
            <button
              type="submit"
              form="log-print-form"
              className={`h-10 rounded-lg bg-[var(--vault-fab-top)] px-4 text-sm font-semibold text-[var(--vault-fab-top-ink)] transition-colors hover:bg-[var(--vault-fab-top-hover)] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
              disabled={validEntries.length === 0}
            >
              Deduct filament
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
