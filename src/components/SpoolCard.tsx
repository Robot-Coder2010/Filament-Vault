import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellOff,
  Check,
  Minus,
  Pencil,
  Plus,
  RotateCcw,
  Star,
  Trash2,
} from 'lucide-react';
import { UNDEFINED_LOCATION, type Spool } from '../types/filament';
import { isLowStock } from '../utils/storage';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

interface SpoolCardProps {
  spool: Spool;
  lowStockThreshold?: number;
  onToggleWishlist: (id: string) => void;
  onToggleIgnoreLowStock: (id: string) => void;
  onAdjustWeight: (id: string, deltaGrams: number) => void;
  onSetExactWeight: (id: string, weightGrams: number) => void;
  onEdit: (spool: Spool) => void;
  onDelete: (id: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

function isVeryLightColor(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 > 0.85;
}

function formatDriedDate(value: string): string {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString();
}

export function SpoolCard({
  spool,
  lowStockThreshold,
  onToggleWishlist,
  onToggleIgnoreLowStock,
  onAdjustWeight,
  onSetExactWeight,
  onEdit,
  onDelete,
}: SpoolCardProps) {
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [exactInput, setExactInput] = useState(String(spool.weightGrams));
  const [confirmDelete, setConfirmDelete] = useState(false);

  const lowStock = isLowStock(spool, lowStockThreshold);
  const ratio = spool.capacityGrams > 0 ? spool.weightGrams / spool.capacityGrams : 0;
  const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
  const paleColor = isVeryLightColor(spool.colorHex);

  const handleOpenAdjust = () => {
    setExactInput(String(spool.weightGrams));
    setConfirmDelete(false);
    setAdjustOpen((prev) => !prev);
  };

  const handleApplyExact = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(exactInput, 10);
    if (!Number.isNaN(parsed)) {
      onSetExactWeight(spool.id, parsed);
    }
    setAdjustOpen(false);
  };

  const handleQuickDelta = (delta: number) => {
    const next = Math.max(0, Math.min(spool.capacityGrams, spool.weightGrams + delta));
    onAdjustWeight(spool.id, delta);
    setExactInput(String(next));
  };

  return (
    <article className="py-4">
      <div className="flex items-start gap-3.5">
        <FilamentSpoolGraphic
          colorHex={spool.colorHex}
          secondaryColorHex={spool.secondaryColorHex}
          tertiaryColorHex={spool.tertiaryColorHex}
          colorMode={spool.colorMode}
          transparencyPercent={spool.transparencyPercent}
          filamentLook={spool.filamentLook}
          glitterColorHex={spool.glitterColorHex}
          finish={spool.finish}
          percentRemaining={ratio}
          size={58}
          className="mt-0.5 shrink-0"
        />

        <div className="min-w-0 flex-1">
          {/* Identity & Icon Affordances */}
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs text-[var(--vault-secondary)]">
                {spool.brand}
                <span aria-hidden="true" className="mx-1.5 text-[var(--vault-muted)]">·</span>
                {spool.material}
                <span aria-hidden="true" className="mx-1.5 text-[var(--vault-muted)]">·</span>
                <span
                  className={
                    spool.location === UNDEFINED_LOCATION
                      ? 'italic text-[var(--vault-muted)]'
                      : undefined
                  }
                >
                  {spool.location}
                </span>
              </p>
              <h3 className="truncate text-base font-semibold leading-snug tracking-tight text-[var(--vault-ink)]">
                {spool.colorName}
              </h3>
            </div>

            <div className="-mr-1.5 -mt-1 flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => onToggleWishlist(spool.id)}
                aria-label={
                  spool.onWishlist
                    ? `Remove ${spool.colorName} from wishlist`
                    : `Add ${spool.colorName} to wishlist`
                }
                aria-pressed={spool.onWishlist}
                title={spool.onWishlist ? 'On wishlist' : 'Star for wishlist'}
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${FOCUS_RING} ${
                  spool.onWishlist
                    ? 'text-[var(--vault-highlight-text)] hover:bg-[var(--vault-highlight-soft)]'
                    : 'text-[var(--vault-muted)] hover:bg-[var(--vault-accent-soft)] hover:text-[var(--vault-ink)]'
                }`}
              >
                <Star
                  className="h-4 w-4"
                  fill={spool.onWishlist ? 'currentColor' : 'none'}
                  strokeWidth={2}
                />
              </button>
              <button
                type="button"
                onClick={() => onToggleIgnoreLowStock(spool.id)}
                aria-label={
                  spool.ignoreLowStock
                    ? `Include ${spool.colorName} in low-stock alerts`
                    : `Ignore ${spool.colorName} for low-stock alerts`
                }
                aria-pressed={Boolean(spool.ignoreLowStock)}
                title={
                  spool.ignoreLowStock
                    ? 'Include in low-stock alerts and count'
                    : 'Ignore low-stock alerts and count'
                }
                className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${FOCUS_RING} ${
                  spool.ignoreLowStock
                    ? 'text-[var(--vault-danger)] hover:bg-[var(--vault-danger-soft)]'
                    : 'text-[var(--vault-muted)] hover:bg-[var(--vault-accent-soft)] hover:text-[var(--vault-ink)]'
                }`}
              >
                {spool.ignoreLowStock
                  ? <BellOff className="h-4 w-4" />
                  : <Bell className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => onEdit(spool)}
                aria-label={`Edit ${spool.brand} ${spool.colorName}`}
                title="Edit spool"
                className={`flex h-9 w-9 items-center justify-center rounded-lg text-[var(--vault-muted)] transition-colors hover:bg-[var(--vault-subtle)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Remaining weight & progress bar */}
          <div className="mt-2.5">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="font-mono font-semibold tabular-nums text-[var(--vault-ink)]">
                {spool.weightGrams}g
                <span className="font-normal text-[var(--vault-muted)]"> / {spool.capacityGrams}g</span>
              </span>

              <div className="flex items-center gap-2">
                {lowStock && (
                  <span className="inline-flex items-center gap-1 font-medium text-[var(--vault-danger)]">
                    <AlertTriangle className="h-3 w-3 shrink-0" />
                    Low stock
                  </span>
                )}
                <span
                  className={`font-mono tabular-nums ${
                    lowStock ? 'font-semibold text-[var(--vault-danger)]' : 'text-[var(--vault-secondary)]'
                  }`}
                >
                  {pct}%
                </span>
              </div>
            </div>

            <div
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--vault-track)]"
              role="progressbar"
              aria-valuenow={spool.weightGrams}
              aria-valuemin={0}
              aria-valuemax={spool.capacityGrams}
              aria-label={`${spool.colorName} remaining filament`}
            >
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  paleColor && !lowStock ? 'border border-[var(--vault-border-strong)]' : ''
                }`}
                style={{
                  width: `${pct}%`,
                  backgroundColor: lowStock ? 'var(--vault-danger-bg)' : spool.colorHex,
                }}
              />
            </div>
          </div>

          {spool.price !== undefined && spool.capacityGrams > 0 && (
            <p className="mt-1 text-[11px] font-mono tabular-nums text-[var(--vault-secondary)]">
              ${(spool.price * spool.weightGrams / spool.capacityGrams).toFixed(2)} left
              <span className="ml-1 text-[var(--vault-muted)]">of ${spool.price.toFixed(2)}</span>
            </p>
          )}

          {/* Compact Metadata + Weight Adjust Trigger */}
          <div className="mt-2.5 flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-[11px] font-mono tabular-nums text-[var(--vault-muted)]">
              <span>{spool.nozzleTempC}°C / {spool.bedTempC}°C</span>
              {spool.lastDriedAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Last dried {formatDriedDate(spool.lastDriedAt)}</span>
                </>
              )}
              {((spool.rfidUids?.length ?? 0) > 0 || spool.rfidUid) && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-[var(--vault-secondary)]">
                    NFC {(spool.rfidUids?.length ?? (spool.rfidUid ? 1 : 0))}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleOpenAdjust}
              aria-expanded={adjustOpen}
              className={`inline-flex h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md border px-2.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                adjustOpen
                  ? 'border-[var(--vault-highlight)] bg-[var(--vault-highlight)] font-semibold text-[var(--vault-highlight-ink)]'
                  : 'border-[var(--vault-border-strong)] bg-[var(--vault-surface)] text-[var(--vault-ink)] hover:border-[var(--vault-highlight)] hover:bg-[var(--vault-accent-soft)]'
              }`}
            >
              <span className="font-mono">+/-</span>
              <span>Weight</span>
            </button>
          </div>
        </div>
      </div>

      {/* Inline Flat Quick-Adjust Panel */}
      {adjustOpen && (
        <div className="mt-3.5 border-t border-[var(--vault-border)] pt-3 pl-[72px]">
          <div className="grid grid-cols-4 gap-1.5">
            {[-50, -10, 10, 50].map((delta) => (
              <button
                key={delta}
                type="button"
                onClick={() => handleQuickDelta(delta)}
                className={`inline-flex h-9 items-center justify-center gap-0.5 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] font-mono text-xs font-medium tabular-nums text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
              >
                {delta < 0 ? (
                  <Minus className="h-3 w-3 text-[var(--vault-danger)]" />
                ) : (
                  <Plus className="h-3 w-3 text-[var(--vault-accent)]" />
                )}
                {Math.abs(delta)}g
              </button>
            ))}
          </div>

          <form onSubmit={handleApplyExact} className="mt-2 flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="number"
                min={0}
                max={spool.capacityGrams}
                inputMode="numeric"
                value={exactInput}
                onChange={(e) => setExactInput(e.target.value)}
                aria-label="Exact remaining weight in grams"
                className="h-9 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] pl-3 pr-7 font-mono text-xs font-medium tabular-nums text-[var(--vault-ink)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25"
              />
              <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-[var(--vault-muted)]">
                g
              </span>
            </div>
            <button
              type="submit"
              className={`inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-[var(--vault-accent)] px-3 text-xs font-semibold text-[var(--vault-accent-ink)] transition-colors hover:bg-[var(--vault-accent-hover)] ${FOCUS_RING}`}
            >
              <Check className="h-3.5 w-3.5" />
              Set
            </button>
          </form>

          <div className="mt-2 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                onSetExactWeight(spool.id, spool.capacityGrams);
                setExactInput(String(spool.capacityGrams));
              }}
              className={`inline-flex h-8 items-center gap-1 rounded-md px-1 font-medium text-[var(--vault-highlight-text)] hover:underline ${FOCUS_RING}`}
            >
              <RotateCcw className="h-3 w-3" />
              Refill {spool.capacityGrams}g
            </button>

            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className={`h-8 rounded-md px-2 font-medium text-[var(--vault-secondary)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(spool.id)}
                  className={`inline-flex h-8 items-center gap-1 rounded-md bg-[var(--vault-danger)] px-2.5 font-semibold text-white hover:opacity-90 ${FOCUS_RING}`}
                >
                  Confirm
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className={`inline-flex h-8 items-center gap-1 rounded-md px-1 font-medium text-[var(--vault-muted)] hover:text-[var(--vault-danger)] ${FOCUS_RING}`}
              >
                <Trash2 className="h-3 w-3" />
                Delete
              </button>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
