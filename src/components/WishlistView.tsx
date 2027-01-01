import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Eye,
  Lock,
  PackageCheck,
  Share2,
  Star,
} from 'lucide-react';
import type { Spool } from '../types/filament';
import { isLowStock } from '../utils/storage';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

type WishlistMode = 'owner' | 'public';
type WishlistReason = 'low' | 'starred' | 'owned';

interface WishlistViewProps {
  spools: Spool[];
  lowStockThreshold: number;
  onClaimSpool: (id: string, claimedBy: string) => void;
  onUnclaimSpool: (id: string) => void;
  onMarkReceived: (id: string) => void;
  onToggleWishlist: (id: string) => void;
  onCopySummary: () => void;
  onBackToAccount: () => void;
  onGoToInventory: () => void;
}

interface WishlistRowProps {
  spool: Spool;
  reason: WishlistReason;
  mode: WishlistMode;
  onClaim: (id: string, claimedBy: string) => void;
  onUnclaim: (id: string) => void;
  onMarkReceived: (id: string) => void;
  onToggleWishlist: (id: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

function WishlistRow({
  spool,
  reason,
  mode,
  onClaim,
  onUnclaim,
  onMarkReceived,
  onToggleWishlist,
}: WishlistRowProps) {
  const [claimingOpen, setClaimingOpen] = useState(false);
  const [giverName, setGiverName] = useState('');

  const isClaimed = Boolean(spool.claimedAt);
  const isLow = reason === 'low';
  const isOwned = reason === 'owned';
  const isOwner = mode === 'owner';
  const ratio = spool.capacityGrams > 0 ? spool.weightGrams / spool.capacityGrams : 0;

  const handleConfirmClaim = (e: React.FormEvent) => {
    e.preventDefault();
    onClaim(spool.id, giverName.trim() || 'A friend');
    setClaimingOpen(false);
    setGiverName('');
  };

  return (
    <article className={isOwned ? 'py-3.5' : 'py-4'}>
      {/* Identity on left + Spool icon on right (no top swatch banner) */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-[var(--vault-secondary)]">
            {spool.brand}
            <span aria-hidden="true" className="mx-1.5 text-[var(--vault-muted)]">·</span>
            {spool.material}
          </p>
          <h3
            className={`mt-0.5 leading-snug tracking-tight text-[var(--vault-ink)] ${
              isOwned ? 'text-base font-medium' : 'text-lg font-semibold'
            }`}
          >
            {spool.colorName}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
            {isLow ? (
              <span className="inline-flex items-center gap-1 font-medium text-[var(--vault-danger)]">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                <span className="font-mono tabular-nums">{spool.weightGrams}g</span> left
              </span>
            ) : reason === 'starred' ? (
              <span className="inline-flex items-center gap-1 font-semibold text-[var(--vault-highlight-text)]">
                <Star className="h-3 w-3 shrink-0" fill="currentColor" />
                Requested
              </span>
            ) : (
              <span className="text-[var(--vault-secondary)]">
                {spool.receivedAt ? 'Received · On hand' : 'Already owned'}
              </span>
            )}
            <span aria-hidden="true" className="text-[var(--vault-muted)]">·</span>
            <span className="font-mono tabular-nums text-[var(--vault-muted)]">
              {spool.weightGrams}g / {spool.capacityGrams}g
            </span>
            <span aria-hidden="true" className="text-[var(--vault-muted)]">·</span>
            <span className="font-mono uppercase text-[var(--vault-muted)]">{spool.colorHex}</span>
          </div>

          {/* Inline Actions */}
          <div className="mt-3">
            {isOwned ? (
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="text-[var(--vault-muted)]">{spool.location}</span>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => onToggleWishlist(spool.id)}
                    className={`inline-flex h-8 items-center gap-1 rounded-md border border-[var(--vault-highlight-border)] bg-[var(--vault-highlight-soft)] px-2.5 font-semibold text-[var(--vault-highlight-text)] transition-colors hover:opacity-85 ${FOCUS_RING}`}
                  >
                    <Star className="h-3 w-3" />
                    Request
                  </button>
                )}
              </div>
            ) : isClaimed ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--vault-ink)]">
                  <Check className="h-3.5 w-3.5 text-[var(--vault-accent-text)]" strokeWidth={2.5} />
                  Claimed by {spool.claimedBy || 'a friend'}
                </span>
                <button
                  type="button"
                  onClick={() => onUnclaim(spool.id)}
                  className={`h-8 rounded-md px-2 text-xs font-medium text-[var(--vault-secondary)] underline decoration-[var(--vault-border-strong)] underline-offset-2 hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
                >
                  Unclaim
                </button>
                {isOwner && (
                  <button
                    type="button"
                    onClick={() => onMarkReceived(spool.id)}
                    className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--vault-highlight)] px-3 text-xs font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    Mark received ({spool.capacityGrams}g)
                  </button>
                )}
              </div>
            ) : claimingOpen ? (
              <form onSubmit={handleConfirmClaim} className="flex flex-wrap items-center gap-2">
                <label htmlFor={`claim-name-${spool.id}`} className="sr-only">
                  Your name
                </label>
                <input
                  id={`claim-name-${spool.id}`}
                  type="text"
                  value={giverName}
                  onChange={(e) => setGiverName(e.target.value)}
                  placeholder="Your name (optional)"
                  autoFocus
                  className="h-9 w-44 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-xs text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25"
                />
                <button
                  type="submit"
                  className={`h-9 rounded-lg bg-[var(--vault-accent2)] px-3 text-xs font-semibold text-[var(--vault-accent2-ink)] hover:bg-[var(--vault-accent2-hover)] ${FOCUS_RING}`}
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setClaimingOpen(false);
                    setGiverName('');
                  }}
                  className={`h-9 rounded-lg px-2.5 text-xs font-medium text-[var(--vault-secondary)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setClaimingOpen(true)}
                  className={`inline-flex h-9 items-center justify-center whitespace-nowrap rounded-lg bg-[var(--vault-accent2)] px-3.5 text-xs font-semibold text-[var(--vault-accent2-ink)] transition-colors hover:bg-[var(--vault-accent2-hover)] ${FOCUS_RING}`}
                >
                  Claim as gift
                </button>

                {isOwner && (
                  <button
                    type="button"
                    onClick={() => onMarkReceived(spool.id)}
                    title={`Mark received and refill to ${spool.capacityGrams}g`}
                    className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--vault-highlight)] px-3 text-xs font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
                  >
                    <PackageCheck className="h-3.5 w-3.5" />
                    Mark received
                  </button>
                )}
              </div>
            )}
          </div>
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
          percentRemaining={ratio}
          size={isOwned ? 48 : 58}
          className="mt-0.5 shrink-0"
        />
      </div>
    </article>
  );
}

export function WishlistView({
  spools,
  lowStockThreshold,
  onClaimSpool,
  onUnclaimSpool,
  onMarkReceived,
  onToggleWishlist,
  onCopySummary,
  onBackToAccount,
  onGoToInventory,
}: WishlistViewProps) {
  const [mode, setMode] = useState<WishlistMode>('owner');

  const runningLow = spools.filter((s) => isLowStock(s, lowStockThreshold));
  const starredRequests = spools.filter((s) => !isLowStock(s, lowStockThreshold) && s.onWishlist);
  const alreadyHave = spools.filter((s) => !isLowStock(s, lowStockThreshold) && !s.onWishlist);

  const requestedItems = [...runningLow, ...starredRequests];
  const claimedCount = requestedItems.filter((s) => Boolean(s.claimedAt)).length;

  return (
    <div className="mx-auto max-w-4xl pb-32">
      {/* Top Action Row: Back + Owner / Public Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToAccount}
          className={`inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-xs font-semibold text-[var(--vault-secondary)] transition-colors hover:bg-[var(--vault-subtle)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Account
        </button>

        <div
          role="group"
          aria-label="Wishlist view mode"
          className="inline-flex rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-band-alt)] p-0.5"
        >
          <button
            type="button"
            onClick={() => setMode('owner')}
            aria-pressed={mode === 'owner'}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${FOCUS_RING} ${
              mode === 'owner'
                ? 'bg-[var(--vault-highlight)] text-[var(--vault-highlight-ink)]'
                : 'text-[var(--vault-band-alt-sub)] hover:text-[var(--vault-band-alt-ink)]'
            }`}
          >
            <Lock className="h-3 w-3" />
            Owner (Me)
          </button>
          <button
            type="button"
            onClick={() => setMode('public')}
            aria-pressed={mode === 'public'}
            className={`inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors ${FOCUS_RING} ${
              mode === 'public'
                ? 'bg-[var(--vault-accent2)] text-[var(--vault-accent2-ink)]'
                : 'text-[var(--vault-band-alt-sub)] hover:text-[var(--vault-band-alt-ink)]'
            }`}
          >
            <Eye className="h-3 w-3" />
            Public Preview
          </button>
        </div>
      </div>

      {/* Color-Blocked Header Band */}
      <section className="mt-4 flex flex-col justify-between gap-4 rounded-xl border-b-4 border-[var(--vault-highlight)] bg-[var(--vault-band)] px-5 py-5 text-[var(--vault-band-ink)] sm:flex-row sm:items-end sm:px-6">
        <div className="max-w-xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--vault-band-muted)]">
            {mode === 'owner' ? 'Owner view' : 'Gift preview'}
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--vault-band-ink)] sm:text-3xl [text-wrap:balance]">
            Filament Wishlist
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--vault-band-sub)]">
            {mode === 'owner'
              ? 'Only Owner mode shows Mark received controls. Switch to Public Preview to inspect the gift view.'
              : 'Claim a spool below to reserve it. Your current stock is listed below to prevent duplicates.'}
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
            <span className="inline-flex items-center rounded bg-[var(--vault-danger-bg)] px-2 py-0.5 font-mono font-semibold tabular-nums text-[var(--vault-danger-ink)]">
              {runningLow.length} low
            </span>
            <span className="font-mono font-semibold tabular-nums text-[var(--vault-highlight)]">
              {starredRequests.length} starred
            </span>
            <span aria-hidden="true" className="opacity-50">·</span>
            <span className="font-mono tabular-nums text-[var(--vault-band-muted)]">
              {alreadyHave.length} already have
            </span>
            {claimedCount > 0 && (
              <>
                <span aria-hidden="true" className="opacity-50">·</span>
                <span className="font-mono font-semibold tabular-nums text-[var(--vault-band-ink)]">
                  {claimedCount} claimed
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onCopySummary}
          disabled={spools.length === 0}
          className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-band-alt)] px-4 text-sm font-medium text-[var(--vault-band-alt-ink)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
        >
          <Share2 className="h-4 w-4 text-[var(--vault-band-alt-muted)]" />
          Copy list
        </button>
      </section>

      {spools.length === 0 ? (
        <div className="py-16 text-center">
          <h2 className="text-base font-semibold text-[var(--vault-ink)]">
            No spools saved yet
          </h2>
          <p className="mt-1 text-sm text-[var(--vault-secondary)]">
            Add filaments in Inventory to populate your wishlist and owned colors list.
          </p>
          <button
            type="button"
            onClick={onGoToInventory}
            className={`mt-5 inline-flex h-10 items-center justify-center rounded-lg bg-[var(--vault-accent)] px-5 text-sm font-semibold text-[var(--vault-accent-ink)] hover:bg-[var(--vault-accent-hover)] ${FOCUS_RING}`}
          >
            Go to Inventory
          </button>
        </div>
      ) : (
        <div className="space-y-8 pt-6">
          {/* Primary Group: Running Low / Needed Soon */}
          <section aria-labelledby="section-running-low">
            <div className="mb-2 flex items-baseline justify-between gap-2 border-b-2 border-[var(--vault-danger-bg)] pb-1.5">
              <h2
                id="section-running-low"
                className="text-base font-semibold tracking-tight text-[var(--vault-ink)]"
              >
                Running low / needed soon
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vault-danger)]">
                {runningLow.length} · &lt;{lowStockThreshold}g
              </span>
            </div>

            {runningLow.length === 0 ? (
              <p className="py-4 text-sm text-[var(--vault-muted)]">
                No spools are below {lowStockThreshold}g.
              </p>
            ) : (
              <div className="divide-y divide-[var(--vault-border)]">
                {runningLow.map((spool) => (
                  <WishlistRow
                    key={spool.id}
                    spool={spool}
                    reason="low"
                    mode={mode}
                    onClaim={onClaimSpool}
                    onUnclaim={onUnclaimSpool}
                    onMarkReceived={onMarkReceived}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Secondary Group: Wishlist Requests */}
          <section aria-labelledby="section-wishlist-requests">
            <div className="mb-2 flex items-baseline justify-between gap-2 border-b-2 border-[var(--vault-highlight)] pb-1.5">
              <h2
                id="section-wishlist-requests"
                className="text-base font-semibold tracking-tight text-[var(--vault-ink)]"
              >
                Wishlist requests
              </h2>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vault-highlight-text)]">
                {starredRequests.length}
              </span>
            </div>

            {starredRequests.length === 0 ? (
              <p className="py-4 text-sm text-[var(--vault-muted)]">
                Star a spool in Inventory or select Request below to list it here.
              </p>
            ) : (
              <div className="divide-y divide-[var(--vault-border)]">
                {starredRequests.map((spool) => (
                  <WishlistRow
                    key={spool.id}
                    spool={spool}
                    reason="starred"
                    mode={mode}
                    onClaim={onClaimSpool}
                    onUnclaim={onUnclaimSpool}
                    onMarkReceived={onMarkReceived}
                    onToggleWishlist={onToggleWishlist}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Full-Inventory Reference: Already Have */}
          <section aria-labelledby="section-already-have">
            <div className="mb-2 flex items-baseline justify-between gap-2 border-b-2 border-[var(--vault-mist-border)] pb-1.5">
              <div>
                <h2
                  id="section-already-have"
                  className="text-base font-semibold tracking-tight text-[var(--vault-ink)]"
                >
                  Already have (in my inventory)
                </h2>
                <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
                  Reference list so others know which colors are already on hand.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vault-accent-text)]">
                {alreadyHave.length}
              </span>
            </div>

            {alreadyHave.length === 0 ? (
              <p className="py-4 text-sm text-[var(--vault-muted)]">
                All spools are currently listed under Running low or Wishlist requests.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 md:gap-x-10">
                {alreadyHave.map((spool) => (
                  <div
                    key={spool.id}
                    className="border-b border-[var(--vault-border)]"
                  >
                    <WishlistRow
                      spool={spool}
                      reason="owned"
                      mode={mode}
                      onClaim={onClaimSpool}
                      onUnclaim={onUnclaimSpool}
                      onMarkReceived={onMarkReceived}
                      onToggleWishlist={onToggleWishlist}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
