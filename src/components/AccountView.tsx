import { useState } from 'react';
import {
  Bell,
  ChevronRight,
  Download,
  Moon,
  Nfc,
  Plus,
  RotateCcw,
  Share2,
  Sun,
  Trash2,
} from 'lucide-react';
import type { Spool, UserProfile } from '../types/filament';
import type { ColorPalette } from '../theme/palette';
import { isLowStock, type ThemeMode } from '../utils/storage';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';
import { PaletteEditor } from './PaletteEditor';

interface AccountViewProps {
  profile: UserProfile;
  theme: ThemeMode;
  palette: ColorPalette;
  spools: Spool[];
  locations: string[];
  brands: string[];
  materials: string[];
  lowStockThreshold: number;
  notificationsEnabled: boolean;
  pushToken: string | null;
  onUpdateProfile: (next: UserProfile) => void;
  onToggleTheme: () => void;
  onChangePalette: (next: ColorPalette) => void;
  onCopyPalette: () => void;
  onOpenWishlist: () => void;
  onCopyWishlist: () => void;
  onAddLocation: (location: string) => void;
  onRemoveLocation: (location: string) => void;
  onAddBrand: (brand: string) => void;
  onAddMaterial: (material: string) => void;
  onChangeLowStockThreshold: (grams: number) => void;
  onOpenNfc: () => void;
  onToggleNotifications: () => void;
  onExportJson: () => void;
  onClearVaultData: () => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

const INPUT_CLASS =
  'h-10 min-w-0 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25';

export function AccountView({
  profile,
  theme,
  palette,
  spools,
  locations,
  brands,
  materials,
  lowStockThreshold,
  notificationsEnabled,
  pushToken,
  onUpdateProfile,
  onToggleTheme,
  onChangePalette,
  onCopyPalette,
  onOpenWishlist,
  onCopyWishlist,
  onAddLocation,
  onRemoveLocation,
  onAddBrand,
  onAddMaterial,
  onChangeLowStockThreshold,
  onOpenNfc,
  onToggleNotifications,
  onExportJson,
  onClearVaultData,
}: AccountViewProps) {
  const [editingProfile, setEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState(profile.displayName);

  const [newLocation, setNewLocation] = useState('');
  const [newBrand, setNewBrand] = useState('');
  const [newMaterial, setNewMaterial] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const runningLow = spools.filter((s) => isLowStock(s, lowStockThreshold));
  const starred = spools.filter((s) => !isLowStock(s, lowStockThreshold) && s.onWishlist);
  const alreadyHave = spools.filter((s) => !isLowStock(s, lowStockThreshold) && !s.onWishlist);
  const wishlistItems = [...runningLow, ...starred];
  const claimedCount = wishlistItems.filter((s) => Boolean(s.claimedAt)).length;

  const isDark = theme === 'dark';

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfile({
      displayName: nameInput.trim() || 'Maker',
    });
    setEditingProfile(false);
  };

  const handleAddLocationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newLocation.trim();
    if (!trimmed) return;
    onAddLocation(trimmed);
    setNewLocation('');
  };

  const handleAddBrandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newBrand.trim();
    if (!trimmed) return;
    onAddBrand(trimmed);
    setNewBrand('');
  };

  const handleAddMaterialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newMaterial.trim();
    if (!trimmed) return;
    onAddMaterial(trimmed);
    setNewMaterial('');
  };

  return (
    <div className="mx-auto max-w-4xl pb-32">
      {/* Compact Profile Bar (single user, no email or local storage note) */}
      <section className="flex items-center justify-between gap-4 rounded-xl border-b-2 border-[var(--vault-highlight)] bg-[var(--vault-band-alt)] px-5 py-4 text-[var(--vault-band-alt-ink)] sm:px-6">
        {editingProfile ? (
          <form onSubmit={handleSaveProfile} className="flex w-full items-center gap-2">
            <label htmlFor="profile-display-name" className="sr-only">
              Display name
            </label>
            <input
              id="profile-display-name"
              type="text"
              value={nameInput}
              onChange={(e) => setNameInput(e.target.value)}
              placeholder="Your name"
              autoFocus
              className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-highlight)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-highlight)]/30"
            />
            <button
              type="submit"
              className={`h-9 shrink-0 rounded-lg bg-[var(--vault-highlight)] px-3.5 text-xs font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingProfile(false);
                setNameInput(profile.displayName);
              }}
              className={`h-9 shrink-0 rounded-lg border border-[var(--vault-band-border)] px-3 text-xs font-medium text-[var(--vault-band-alt-sub)] transition-colors hover:bg-[var(--vault-band)] ${FOCUS_RING}`}
            >
              Cancel
            </button>
          </form>
        ) : (
          <>
            <h1 className="min-w-0 truncate text-lg font-semibold tracking-tight text-[var(--vault-band-alt-ink)] sm:text-xl">
              {profile.displayName}
            </h1>
            <button
              type="button"
              onClick={() => {
                setNameInput(profile.displayName);
                setEditingProfile(true);
              }}
              className={`h-8 shrink-0 rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-band)] px-3 text-xs font-semibold text-[var(--vault-band-ink)] transition-colors hover:opacity-90 ${FOCUS_RING}`}
            >
              Rename
            </button>
          </>
        )}
      </section>

      {/* Primary Focal Section: Gift Wishlist Color Band */}
      <section
        aria-labelledby="wishlist-hub-title"
        className="mt-6 rounded-xl border-b-4 border-[var(--vault-mist)] bg-[var(--vault-band)] px-5 py-7 text-[var(--vault-band-ink)] sm:px-6"
      >
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h2
              id="wishlist-hub-title"
              className="text-xl font-semibold tracking-tight text-[var(--vault-band-ink)]"
            >
              Gift Wishlist
            </h2>
            <p className="mt-1 max-w-md text-sm leading-relaxed text-[var(--vault-band-sub)]">
              Lists every spool you need, starred, or already own so friends avoid duplicates.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs">
              <span className="inline-flex items-center rounded bg-[var(--vault-danger-bg)] px-2 py-0.5 font-mono font-semibold tabular-nums text-[var(--vault-danger-ink)]">
                {runningLow.length} low
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--vault-highlight)]">
                {starred.length} starred
              </span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <span className="font-mono tabular-nums text-[var(--vault-band-muted)]">
                {alreadyHave.length} owned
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

          {wishlistItems.length > 0 && (
            <div className="flex items-center -space-x-2.5 sm:shrink-0">
              {wishlistItems.slice(0, 4).map((spool) => (
                <div
                  key={spool.id}
                  className="rounded-full bg-[var(--vault-band-alt)] p-0.5 ring-2 ring-[var(--vault-highlight)]/55"
                >
                  <FilamentSpoolGraphic
                    colorHex={spool.colorHex}
                    finish={spool.finish}
                    percentRemaining={
                      spool.capacityGrams > 0 ? spool.weightGrams / spool.capacityGrams : 0
                    }
                    size={44}
                  />
                </div>
              ))}
              {wishlistItems.length > 4 && (
                <span className="pl-4 font-mono text-xs font-semibold tabular-nums text-[var(--vault-highlight)]">
                  +{wishlistItems.length - 4}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenWishlist}
            className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--vault-highlight)] px-4 text-sm font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
          >
            <span>Open Gift Wishlist</span>
            <ChevronRight className="h-4 w-4" strokeWidth={2.5} />
          </button>

          <button
            type="button"
            onClick={onCopyWishlist}
            disabled={spools.length === 0}
            className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-band-alt)] px-4 text-sm font-medium text-[var(--vault-band-alt-ink)] transition-colors hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
          >
            <Share2 className="h-4 w-4 text-[var(--vault-band-alt-muted)]" />
            <span>Copy list</span>
          </button>
        </div>
      </section>

      {/* Clearly separated appearance, inventory, and data settings */}
      <section aria-label="Preferences" className="mt-6 space-y-5">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.45fr)_minmax(280px,.55fr)]">
          <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] px-5">
            <PaletteEditor
              palette={palette}
              onChangePalette={onChangePalette}
              onCopyPalette={onCopyPalette}
            />
          </div>

          <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-5">
            <h2 className="text-sm font-semibold text-[var(--vault-ink)]">App controls</h2>
            <p className="mt-1 text-xs leading-relaxed text-[var(--vault-secondary)]">
              Display and inventory behavior.
            </p>

            <div className="mt-4 flex items-center justify-between gap-4 border-t border-[var(--vault-border)] pt-4">
              <div className="min-w-0">
                <p className="text-sm font-medium text-[var(--vault-ink)]">Dark mode</p>
                <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
                  {isDark ? 'Dark surfaces' : 'Light surfaces'}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isDark}
                aria-label="Toggle dark mode"
                onClick={onToggleTheme}
                className={`inline-flex h-9 shrink-0 items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                  isDark
                    ? 'border-[var(--vault-highlight)] bg-[var(--vault-highlight)] text-[var(--vault-highlight-ink)] hover:bg-[var(--vault-highlight-hover)]'
                    : 'border-[var(--vault-border-strong)] bg-[var(--vault-filter-bg)] text-[var(--vault-filter-ink)] hover:opacity-90'
                }`}
              >
                {isDark ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                <span>{isDark ? 'On' : 'Off'}</span>
              </button>
            </div>

            <div className="mt-4 border-t border-[var(--vault-border)] pt-4">
              <label
                htmlFor="threshold-select"
                className="block text-sm font-medium text-[var(--vault-ink)]"
              >
                Low-stock threshold
              </label>
              <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
                Spools below this weight appear under Running Low.
              </p>
              <select
                id="threshold-select"
                value={lowStockThreshold}
                onChange={(e) => onChangeLowStockThreshold(Number(e.target.value))}
                className={`mt-2 h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-subtle)] px-3 font-mono text-xs font-medium tabular-nums text-[var(--vault-ink)] ${FOCUS_RING}`}
              >
                {[100, 150, 200, 250, 300, 400].map((val) => (
                  <option key={val} value={val}>
                    &lt; {val}g
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 flex items-center justify-between gap-4 border-t border-[var(--vault-border)] pt-4">
              <div className="flex min-w-0 items-start gap-2.5">
                <Bell className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vault-accent)]" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--vault-ink)]">Notifications</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--vault-secondary)]">
                    {notificationsEnabled
                      ? pushToken
                        ? 'Alerts enabled and push registered'
                        : 'Alerts enabled'
                      : 'Low stock and print alerts'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={notificationsEnabled}
                aria-label="Toggle notifications"
                onClick={onToggleNotifications}
                className={`inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                  notificationsEnabled
                    ? 'border-[var(--vault-highlight)] bg-[var(--vault-highlight)] text-[var(--vault-highlight-ink)]'
                    : 'border-[var(--vault-border-strong)] bg-[var(--vault-filter-bg)] text-[var(--vault-filter-ink)]'
                }`}
              >
                {notificationsEnabled ? 'On' : 'Off'}
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenNfc}
              className={`mt-4 flex min-h-[64px] w-full items-center justify-between gap-3 rounded-lg border border-[var(--vault-border)] bg-[var(--vault-subtle)] px-3 text-left transition-colors hover:border-[var(--vault-accent-border)] ${FOCUS_RING}`}
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <Nfc className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vault-accent)]" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--vault-ink)]">NFC tools</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--vault-secondary)]">
                    Scan or write spool tags.
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[var(--vault-muted)]" />
            </button>
          </div>
        </div>

        {/* Storage Locations */}
        <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-medium text-[var(--vault-ink)]">Storage locations</h2>
            <span className="font-mono text-xs tabular-nums text-[var(--vault-muted)]">
              {locations.length}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
            Used in inventory filters and when adding or editing spools.
          </p>

          <form onSubmit={handleAddLocationSubmit} className="mt-3 flex items-center gap-2">
            <input
              type="text"
              value={newLocation}
              onChange={(e) => setNewLocation(e.target.value)}
              placeholder="New location (e.g., Cereal Box 1, Rack A)"
              className={`${INPUT_CLASS} flex-1`}
            />
            <button
              type="submit"
              disabled={!newLocation.trim()}
              className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-lg bg-[var(--vault-accent)] px-3.5 text-xs font-semibold text-[var(--vault-accent-ink)] transition-colors hover:bg-[var(--vault-accent-hover)] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />
              Add
            </button>
          </form>

          <ul className="mt-3 divide-y divide-[var(--vault-border)] border-t border-[var(--vault-border)]">
            {locations.map((loc) => (
              <li key={loc} className="flex h-10 items-center justify-between gap-2 text-sm">
                <span className="truncate text-[var(--vault-ink)]">{loc}</span>
                {locations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveLocation(loc)}
                    aria-label={`Remove location ${loc}`}
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[var(--vault-muted)] transition-colors hover:bg-[var(--vault-danger-soft)] hover:text-[var(--vault-danger)] ${FOCUS_RING}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>

        {/* Brands & Materials */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-[var(--vault-ink)]">Brands</h2>
              <span className="font-mono text-xs tabular-nums text-[var(--vault-muted)]">
                {brands.length}
              </span>
            </div>
            <form onSubmit={handleAddBrandSubmit} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newBrand}
                onChange={(e) => setNewBrand(e.target.value)}
                placeholder="Add brand"
                className={`${INPUT_CLASS} h-9 flex-1 text-xs`}
              />
              <button
                type="submit"
                disabled={!newBrand.trim()}
                className={`h-9 shrink-0 rounded-lg border border-[var(--vault-border-strong)] px-3 text-xs font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
              >
                Add
              </button>
            </form>
            <p className="mt-2 text-xs leading-relaxed text-[var(--vault-muted)]">
              {brands.join(' · ')}
            </p>
          </div>

          <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-sm font-medium text-[var(--vault-ink)]">Materials</h2>
              <span className="font-mono text-xs tabular-nums text-[var(--vault-muted)]">
                {materials.length}
              </span>
            </div>
            <form onSubmit={handleAddMaterialSubmit} className="mt-2.5 flex items-center gap-2">
              <input
                type="text"
                value={newMaterial}
                onChange={(e) => setNewMaterial(e.target.value)}
                placeholder="Add material (e.g., ASA)"
                className={`${INPUT_CLASS} h-9 flex-1 text-xs`}
              />
              <button
                type="submit"
                disabled={!newMaterial.trim()}
                className={`h-9 shrink-0 rounded-lg border border-[var(--vault-border-strong)] px-3 text-xs font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
              >
                Add
              </button>
            </form>
            <p className="mt-2 text-xs leading-relaxed text-[var(--vault-muted)]">
              {materials.join(' · ')}
            </p>
          </div>
        </div>

        {/* Backup & Reset */}
        <div className="rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-5">
          <h2 className="text-sm font-medium text-[var(--vault-ink)]">Local data</h2>
          <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
            Download a JSON backup or clear your inventory data.
          </p>

          <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onExportJson}
              className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vault-border-strong)] px-4 text-sm font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
            >
              <Download className="h-4 w-4 text-[var(--vault-secondary)]" />
              Export JSON
            </button>

            {confirmReset ? (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-medium text-[var(--vault-danger)]">
                  Clear inventory?
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onClearVaultData();
                    setConfirmReset(false);
                  }}
                  className={`h-9 rounded-lg bg-[var(--vault-danger)] px-3 font-semibold text-white transition-opacity hover:opacity-90 ${FOCUS_RING}`}
                >
                  Confirm clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className={`h-9 rounded-lg px-2.5 font-medium text-[var(--vault-secondary)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium text-[var(--vault-secondary)] transition-colors hover:bg-[var(--vault-danger-soft)] hover:text-[var(--vault-danger)] ${FOCUS_RING}`}
              >
                <RotateCcw className="h-4 w-4" />
                Clear inventory
              </button>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
