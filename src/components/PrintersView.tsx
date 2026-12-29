import { useState } from 'react';
import { Plus, Printer, Trash2 } from 'lucide-react';
import type { PrinterRecord, PrintLogEntry } from '../types/filament';

interface PrintersViewProps {
  printers: PrinterRecord[];
  printLogs: PrintLogEntry[];
  onAddPrinter: (printer: PrinterRecord) => void;
  onDeletePrinter: (printerId: string) => void;
  onOpenLogPrint: () => void;
}

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25';

export function PrintersView({
  printers,
  printLogs,
  onAddPrinter,
  onDeletePrinter,
  onOpenLogPrint,
}: PrintersViewProps) {
  const [addingPrinter, setAddingPrinter] = useState(false);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [type, setType] = useState('');
  const [error, setError] = useState('');

  const savePrinter = (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      setError('Enter a printer name.');
      return;
    }
    if (!type.trim()) {
      setError('Enter a printer type, such as FDM, resin, or laser.');
      return;
    }

    onAddPrinter({
      id: `printer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      name: name.trim(),
      brand: brand.trim(),
      model: model.trim(),
      type: type.trim(),
      createdAt: new Date().toISOString(),
    });
    setName('');
    setBrand('');
    setModel('');
    setType('');
    setError('');
    setAddingPrinter(false);
  };

  return (
    <div className="space-y-8 pb-32">
      <section className="flex flex-col justify-between gap-4 rounded-xl border-b-4 border-[var(--vault-highlight)] bg-[var(--vault-band)] px-5 py-5 text-[var(--vault-band-ink)] sm:flex-row sm:items-end sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--vault-band-muted)]">
            Printer collection
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Printers</h1>
          <p className="mt-1 text-sm text-[var(--vault-band-sub)]">
            Keep any printer type and your print history together.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setAddingPrinter((value) => !value)}
            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[var(--vault-band-muted)] px-4 text-sm font-semibold text-[var(--vault-band-ink)] transition-colors hover:bg-[var(--vault-band-alt)]"
          >
            <Plus className="h-4 w-4" />
            Add printer
          </button>
        </div>
      </section>

      {/* Floating bottom-left Log print action button */}
      <div className="fixed bottom-24 left-4 z-30 sm:left-6">
        <button
          type="button"
          onClick={onOpenLogPrint}
          className="inline-flex h-16 items-center justify-center gap-2 rounded-xl bg-[var(--vault-highlight)] px-5 text-base font-bold text-[var(--vault-highlight-ink)] shadow-lg transition-colors hover:bg-[var(--vault-highlight-hover)] active:scale-[0.98]"
        >
          <Plus className="h-6 w-6" strokeWidth={2.5} />
          <span>Log print</span>
        </button>
      </div>

      {addingPrinter && (
        <form
          onSubmit={savePrinter}
          className="space-y-4 rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-4 sm:p-5"
        >
          <div>
            <h2 className="font-semibold text-[var(--vault-ink)]">Add a printer</h2>
            <p className="mt-1 text-xs text-[var(--vault-secondary)]">
              This is a manual printer list and works with any brand or printer technology.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-[var(--vault-secondary)]">
              Printer name *
              <input autoFocus value={name} onChange={(event) => setName(event.target.value)} placeholder="Workshop printer" className={`${INPUT_CLASS} mt-1.5`} />
            </label>
            <label className="text-xs font-medium text-[var(--vault-secondary)]">
              Type *
              <input value={type} onChange={(event) => setType(event.target.value)} placeholder="FDM, resin, laser, etc." className={`${INPUT_CLASS} mt-1.5`} />
            </label>
            <label className="text-xs font-medium text-[var(--vault-secondary)]">
              Brand
              <input value={brand} onChange={(event) => setBrand(event.target.value)} placeholder="Elegoo" className={`${INPUT_CLASS} mt-1.5`} />
            </label>
            <label className="text-xs font-medium text-[var(--vault-secondary)]">
              Model
              <input value={model} onChange={(event) => setModel(event.target.value)} placeholder="Neptune 4 Max" className={`${INPUT_CLASS} mt-1.5`} />
            </label>
          </div>
          {error && <p role="alert" className="text-sm text-[var(--vault-danger)]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { setAddingPrinter(false); setError(''); }} className="h-10 rounded-lg border border-[var(--vault-border-strong)] px-4 text-sm font-medium text-[var(--vault-secondary)]">Cancel</button>
            <button type="submit" className="h-10 rounded-lg bg-[var(--vault-accent)] px-4 text-sm font-semibold text-[var(--vault-accent-ink)]">Save printer</button>
          </div>
        </form>
      )}

      <section aria-labelledby="printers-list-heading">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--vault-border)] pb-2">
          <h2 id="printers-list-heading" className="text-sm font-semibold text-[var(--vault-ink)]">Your printers</h2>
          <span className="font-mono text-xs text-[var(--vault-secondary)]">{printers.length}</span>
        </div>
        {printers.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {printers.map((printer) => (
              <article key={printer.id} className="flex items-start gap-3 rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--vault-accent-soft)] text-[var(--vault-accent)]">
                  <Printer className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold text-[var(--vault-ink)]">{printer.name}</h3>
                  <p className="mt-0.5 text-sm text-[var(--vault-secondary)]">{printer.type}</p>
                  {(printer.brand || printer.model) && (
                    <p className="mt-1 truncate text-xs text-[var(--vault-muted)]">{[printer.brand, printer.model].filter(Boolean).join(' · ')}</p>
                  )}
                </div>
                <button type="button" onClick={() => onDeletePrinter(printer.id)} aria-label={`Remove ${printer.name}`} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[var(--vault-muted)] hover:bg-[var(--vault-danger-bg)] hover:text-[var(--vault-danger)]">
                  <Trash2 className="h-4 w-4" />
                </button>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-[var(--vault-border-strong)] px-5 py-8 text-center">
            <Printer className="mx-auto h-7 w-7 text-[var(--vault-muted)]" />
            <p className="mt-2 text-sm font-medium text-[var(--vault-ink)]">No printers added yet</p>
            <p className="mt-1 text-xs text-[var(--vault-secondary)]">Add any printer to start keeping your equipment organized.</p>
          </div>
        )}
      </section>

      <section aria-labelledby="print-history-heading">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--vault-border)] pb-2">
          <h2 id="print-history-heading" className="text-sm font-semibold text-[var(--vault-ink)]">Print history</h2>
          <span className="font-mono text-xs text-[var(--vault-secondary)]">{printLogs.length}</span>
        </div>
        {printLogs.length ? (
          <div className="space-y-3">
            {printLogs.map((entry) => (
              <article key={entry.id} className="flex gap-3 rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] p-3">
                {entry.photoDataUrl && <img src={entry.photoDataUrl} alt={`Photo of ${entry.note}`} className="h-20 w-20 shrink-0 rounded-lg object-cover" />}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="truncate text-sm font-semibold text-[var(--vault-ink)]">{entry.note}</h3>
                    <span className="font-mono text-xs font-semibold text-[var(--vault-danger)]">-{entry.totalGrams}g</span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--vault-secondary)]">
                    {new Date(entry.timestamp).toLocaleString()}
                    {entry.printerName ? ` · ${entry.printerName}` : ''}
                  </p>
                  <p className="mt-1 text-xs text-[var(--vault-muted)]">
                    {entry.items.map((item) => `${item.label} (-${item.gramsUsed}g)`).join(' · ')}
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="rounded-xl border border-dashed border-[var(--vault-border-strong)] px-5 py-7 text-center text-sm text-[var(--vault-secondary)]">
            Print logs and their optional photos will appear here.
          </p>
        )}
      </section>
    </div>
  );
}
