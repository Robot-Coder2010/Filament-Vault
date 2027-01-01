import { useEffect, useState } from 'react';
import { Copy, Plus, RotateCcw, Trash2 } from 'lucide-react';
import {
  DEFAULT_PALETTE,
  PALETTE_PRESETS,
  PALETTE_SLOTS,
  normalizeHex,
  palettesEqual,
  type ColorPalette,
  type PalettePreset,
} from '../theme/palette';

interface PaletteEditorProps {
  palette: ColorPalette;
  customPresets: PalettePreset[];
  onChangePalette: (next: ColorPalette) => void;
  onCopyPalette: () => void;
  onSavePreset: (name: string, palette: ColorPalette) => void;
  onDeletePreset: (id: string) => void;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

export function PaletteEditor({
  palette,
  customPresets,
  onChangePalette,
  onCopyPalette,
  onSavePreset,
  onDeletePreset,
}: PaletteEditorProps) {
  const [drafts, setDrafts] = useState<ColorPalette>(palette);
  const [presetName, setPresetName] = useState('');
  const [savingPreset, setSavingPreset] = useState(false);

  useEffect(() => {
    setDrafts(palette);
  }, [palette]);

  const handleTextChange = (key: keyof ColorPalette, rawValue: string) => {
    const cleaned = rawValue.startsWith('#') ? rawValue : `#${rawValue}`;
    setDrafts((prev) => ({ ...prev, [key]: cleaned }));
    const normalized = normalizeHex(cleaned);
    if (normalized) {
      onChangePalette({ ...palette, [key]: normalized });
    }
  };

  const handleTextBlur = (key: keyof ColorPalette) => {
    const normalized = normalizeHex(drafts[key]);
    if (!normalized) {
      setDrafts((prev) => ({ ...prev, [key]: palette[key] }));
    } else {
      setDrafts((prev) => ({ ...prev, [key]: normalized }));
    }
  };

  const handleColorPicker = (key: keyof ColorPalette, hex: string) => {
    const normalized = normalizeHex(hex);
    if (!normalized) return;
    setDrafts((prev) => ({ ...prev, [key]: normalized }));
    onChangePalette({ ...palette, [key]: normalized });
  };

  const isDefault = palettesEqual(palette, DEFAULT_PALETTE);

  return (
    <div className="py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-sm font-medium text-[var(--vault-ink)]">Color scheme</h2>
          <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
            Edit any hex code below to sync colors across every page, header, button, and nav bar.
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCopyPalette}
            className={`inline-flex h-8 items-center gap-1 rounded-md border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2.5 text-xs font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
          >
            <Copy className="h-3 w-3 text-[var(--vault-secondary)]" />
            Copy hexes
          </button>
          {!isDefault && (
            <button
              type="button"
              onClick={() => onChangePalette({ ...DEFAULT_PALETTE })}
              className={`inline-flex h-8 items-center gap-1 rounded-md px-2 text-xs font-medium text-[var(--vault-secondary)] transition-colors hover:bg-[var(--vault-subtle)] hover:text-[var(--vault-ink)] ${FOCUS_RING}`}
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      </div>

      {/* 5 Editable Color Swatches */}
      <div className="mt-3.5 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {PALETTE_SLOTS.map(({ key, label, role }) => {
          const validHex = normalizeHex(drafts[key]) ?? palette[key];
          return (
            <div key={key} className="min-w-0">
              <label
                htmlFor={`palette-hex-${key}`}
                className="flex items-center justify-between gap-1 text-[11px] font-semibold text-[var(--vault-ink)]"
              >
                <span>{label}</span>
              </label>

              <div className="mt-1 flex items-center gap-1.5 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] p-1 focus-within:border-[var(--vault-accent)] focus-within:ring-2 focus-within:ring-[var(--vault-accent)]/25">
                <input
                  type="color"
                  aria-label={`Pick ${label} color`}
                  value={validHex}
                  onChange={(e) => handleColorPicker(key, e.target.value)}
                  className="h-7 w-7 shrink-0 cursor-pointer rounded border border-[var(--vault-border)] bg-transparent p-0"
                />
                <input
                  id={`palette-hex-${key}`}
                  type="text"
                  value={drafts[key]}
                  maxLength={7}
                  spellCheck={false}
                  autoCapitalize="characters"
                  onChange={(e) => handleTextChange(key, e.target.value)}
                  onBlur={() => handleTextBlur(key)}
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs uppercase text-[var(--vault-ink)] focus:outline-none"
                />
              </div>
              <p className="mt-1 truncate text-[10px] text-[var(--vault-muted)]">{role}</p>
            </div>
          );
        })}
      </div>

      {/* One-Click Theme Presets */}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--vault-secondary)]">Presets</span>
        {PALETTE_PRESETS.map((preset) => {
          const active = palettesEqual(palette, preset.palette);
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChangePalette({ ...preset.palette })}
              aria-pressed={active}
              className={`inline-flex h-8 items-center gap-2 rounded-lg border px-2.5 text-xs font-medium transition-colors ${FOCUS_RING} ${
                active
                  ? 'border-[var(--vault-highlight)] bg-[var(--vault-highlight)] font-semibold text-[var(--vault-highlight-ink)]'
                  : 'border-[var(--vault-border-strong)] bg-[var(--vault-surface)] text-[var(--vault-ink)] hover:bg-[var(--vault-subtle)]'
              }`}
            >
              <span className="flex items-center -space-x-1" aria-hidden="true">
                {PALETTE_SLOTS.map(({ key }) => (
                  <span
                    key={key}
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.palette[key] }}
                  />
                ))}
              </span>
              <span>{preset.name}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-xs font-medium text-[var(--vault-secondary)]">My presets</span>
        {customPresets.map((preset) => (
          <div
            key={preset.id}
            className="inline-flex h-8 items-center overflow-hidden rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)]"
          >
            <button
              type="button"
              onClick={() => onChangePalette({ ...preset.palette })}
              aria-pressed={palettesEqual(palette, preset.palette)}
              className={`inline-flex h-full items-center gap-2 px-2.5 text-xs font-medium text-[var(--vault-ink)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
            >
              <span className="flex items-center -space-x-1" aria-hidden="true">
                {PALETTE_SLOTS.map(({ key }) => (
                  <span
                    key={key}
                    className="h-3 w-3 rounded-full border border-black/15"
                    style={{ backgroundColor: preset.palette[key] }}
                  />
                ))}
              </span>
              {preset.name}
            </button>
            <button
              type="button"
              onClick={() => onDeletePreset(preset.id)}
              aria-label={`Delete ${preset.name} preset`}
              title={`Delete ${preset.name}`}
              className={`flex h-full w-7 items-center justify-center border-l border-[var(--vault-border)] text-[var(--vault-muted)] hover:bg-[var(--vault-danger-soft)] hover:text-[var(--vault-danger)] ${FOCUS_RING}`}
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        ))}
        {savingPreset ? (
          <form
            className="flex items-center gap-1.5"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = presetName.trim();
              if (!trimmed) return;
              onSavePreset(trimmed, palette);
              setPresetName('');
              setSavingPreset(false);
            }}
          >
            <input
              autoFocus
              value={presetName}
              onChange={(event) => setPresetName(event.target.value)}
              aria-label="Preset name"
              placeholder="Preset name"
              maxLength={40}
              className="h-8 w-36 rounded-md border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-2 text-xs text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)]"
            />
            <button
              type="submit"
              disabled={!presetName.trim()}
              className={`h-8 rounded-md bg-[var(--vault-accent)] px-2.5 text-xs font-semibold text-[var(--vault-accent-ink)] disabled:opacity-45 ${FOCUS_RING}`}
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => {
                setSavingPreset(false);
                setPresetName('');
              }}
              className={`h-8 rounded-md px-2 text-xs text-[var(--vault-secondary)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
            >
              Cancel
            </button>
          </form>
        ) : (
          <button
            type="button"
            onClick={() => setSavingPreset(true)}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border border-dashed border-[var(--vault-border-strong)] px-2.5 text-xs font-medium text-[var(--vault-secondary)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
          >
            <Plus className="h-3 w-3" />
            Save current
          </button>
        )}
      </div>
    </div>
  );
}
