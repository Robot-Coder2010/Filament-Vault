import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Play,
  Save,
  Wifi,
} from 'lucide-react';
import type { PrinterConfig, Spool } from '../types/filament';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

interface PrintersViewProps {
  config: PrinterConfig;
  spools: Spool[];
  onSaveConfig: (next: PrinterConfig) => void;
  onLogCompletedPrint: (spool: Spool, gramsUsed: number) => void;
}

type ConnectionState =
  | { status: 'idle' }
  | { status: 'testing' }
  | { status: 'connected'; message: string; hostname?: string; klipperState?: string }
  | { status: 'error'; message: string; reason: 'invalid' | 'network' | 'http' };

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

const INPUT_CLASS =
  'h-10 w-full rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3 text-sm text-[var(--vault-ink)] placeholder:text-[var(--vault-muted)] focus:border-[var(--vault-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--vault-accent)]/25';

function buildBaseUrl(rawIp: string, rawPort: string): string | null {
  const cleaned = rawIp.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!cleaned) return null;
  if (!/^[a-zA-Z0-9.:-]+$/.test(cleaned)) return null;

  const hasPortInHost = /:\d+$/.test(cleaned);
  const port = rawPort.trim().replace(/[^0-9]/g, '');
  if (hasPortInHost || !port) {
    return `http://${cleaned}`;
  }
  return `http://${cleaned}:${port}`;
}

export function PrintersView({
  config,
  spools,
  onSaveConfig,
  onLogCompletedPrint,
}: PrintersViewProps) {
  const [ipAddress, setIpAddress] = useState(config.ipAddress);
  const [port, setPort] = useState(config.port);
  const [pollingEndpoint, setPollingEndpoint] = useState(config.pollingEndpoint);
  const [loadedSpoolId, setLoadedSpoolId] = useState<string>(
    config.loadedSpoolId ?? spools[0]?.id ?? '',
  );
  const [connection, setConnection] = useState<ConnectionState>({ status: 'idle' });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    setIpAddress(config.ipAddress);
    setPort(config.port);
    setPollingEndpoint(config.pollingEndpoint);
    setLoadedSpoolId(config.loadedSpoolId ?? spools[0]?.id ?? '');
    setDirty(false);
  }, [config]);

  const resolvedSpool =
    spools.find((s) => s.id === loadedSpoolId) ?? spools[0] ?? null;

  const normalizedEndpoint = pollingEndpoint.trim().startsWith('/')
    ? pollingEndpoint.trim()
    : `/${pollingEndpoint.trim()}`;

  const baseUrl = buildBaseUrl(ipAddress, port);
  const fullPollingUrl = baseUrl ? `${baseUrl}${normalizedEndpoint}` : null;
  const fullInfoUrl = baseUrl ? `${baseUrl}/printer/info` : null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      ...config,
      ipAddress: ipAddress.trim(),
      port: port.trim() || '7125',
      pollingEndpoint: normalizedEndpoint || '/printer/objects/query?print_stats',
      loadedSpoolId: resolvedSpool?.id ?? null,
      lastSavedAt: new Date().toISOString(),
    });
    setDirty(false);
  };

  const handleTestConnection = async () => {
    if (!fullInfoUrl) {
      setConnection({
        status: 'error',
        reason: 'invalid',
        message: 'Enter a valid local IP address or hostname (for example, 192.168.1.50).',
      });
      return;
    }

    setConnection({ status: 'testing' });

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 3500);

    try {
      const response = await fetch(fullInfoUrl, {
        method: 'GET',
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });

      if (!response.ok) {
        setConnection({
          status: 'error',
          reason: 'http',
          message: `Reached ${fullInfoUrl}, but Moonraker returned HTTP ${response.status}.`,
        });
        return;
      }

      const payload = (await response.json()) as {
        result?: { hostname?: string; state?: string };
      };

      setConnection({
        status: 'connected',
        message: 'Connected to Moonraker.',
        hostname: payload?.result?.hostname,
        klipperState: payload?.result?.state,
      });
    } catch {
      const isHttpsPage =
        typeof window !== 'undefined' && window.location.protocol === 'https:';
      setConnection({
        status: 'error',
        reason: 'network',
        message: isHttpsPage
          ? `Could not reach ${fullInfoUrl} from this HTTPS preview. Browsers block plain HTTP requests to local LAN addresses.`
          : `Could not reach ${fullInfoUrl}. Verify the printer is on, connected to the same network, and allows CORS.`,
      });
    } finally {
      window.clearTimeout(timeoutId);
    }
  };

  const handleRecordPrint = () => {
    if (!resolvedSpool) return;
    const inputStr = window.prompt(`Enter grams used for ${resolvedSpool.brand} ${resolvedSpool.colorName}:`, '50');
    if (!inputStr) return;
    const grams = parseInt(inputStr, 10);
    if (!isNaN(grams) && grams > 0) {
      onLogCompletedPrint(resolvedSpool, grams);
    }
  };

  return (
    <div className="pb-32">
      {/* Color-Blocked Header Band */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border-b-4 border-[var(--vault-highlight)] bg-[var(--vault-band)] px-5 py-5 text-[var(--vault-band-ink)] sm:flex-row sm:items-end sm:px-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--vault-band-muted)]">
            Connected printer
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--vault-band-ink)] sm:text-3xl [text-wrap:balance]">
            Printers
          </h1>
          <p className="mt-1 text-sm text-[var(--vault-band-sub)]">
            {config.model} · Moonraker / Klipper local API
          </p>
        </div>

        <button
          type="button"
          onClick={handleRecordPrint}
          disabled={!resolvedSpool}
          className={`inline-flex h-10 shrink-0 items-center justify-center gap-1.5 self-start whitespace-nowrap rounded-lg bg-[var(--vault-highlight)] px-4 text-sm font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] disabled:cursor-not-allowed disabled:opacity-45 sm:self-auto ${FOCUS_RING}`}
        >
          <Play className="h-3.5 w-3.5" fill="currentColor" />
          Record print usage
        </button>
      </section>

      {/* Asymmetric 12-col Hairline Split (no nested cards) */}
      <div className="grid grid-cols-1 gap-8 pt-6 lg:grid-cols-12 lg:gap-10">
        {/* Left: Connection Settings Form */}
        <form onSubmit={handleSave} className="space-y-4 lg:col-span-7">
          <div>
            <h2 className="text-sm font-semibold text-[var(--vault-ink)]">
              Moonraker connection
            </h2>
            <p className="mt-0.5 text-xs text-[var(--vault-secondary)]">
              Configure the local address and polling path for {config.name}.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="printer-ip"
                className="mb-1.5 block text-xs font-medium text-[var(--vault-secondary)]"
              >
                Local IP address
              </label>
              <input
                id="printer-ip"
                type="text"
                inputMode="decimal"
                value={ipAddress}
                onChange={(e) => {
                  setIpAddress(e.target.value);
                  setDirty(true);
                  setConnection({ status: 'idle' });
                }}
                placeholder="192.168.1.50"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>

            <div>
              <label
                htmlFor="printer-port"
                className="mb-1.5 block text-xs font-medium text-[var(--vault-secondary)]"
              >
                Port
              </label>
              <input
                id="printer-port"
                type="text"
                inputMode="numeric"
                value={port}
                onChange={(e) => {
                  setPort(e.target.value);
                  setDirty(true);
                  setConnection({ status: 'idle' });
                }}
                placeholder="7125"
                className={`${INPUT_CLASS} font-mono`}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="loaded-spool"
              className="mb-1.5 block text-xs font-medium text-[var(--vault-secondary)]"
            >
              Loaded spool
            </label>
            <select
              id="loaded-spool"
              value={resolvedSpool?.id ?? ''}
              onChange={(e) => {
                setLoadedSpoolId(e.target.value);
                setDirty(true);
              }}
              disabled={spools.length === 0}
              className={`${INPUT_CLASS} disabled:opacity-45`}
            >
              {spools.length === 0 ? (
                <option value="">No spools in inventory</option>
              ) : (
                spools.map((spool) => (
                  <option key={spool.id} value={spool.id}>
                    {spool.brand} {spool.material} — {spool.colorName} ({spool.weightGrams}g · {spool.location})
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label
              htmlFor="moonraker-endpoint"
              className="mb-1.5 block text-xs font-medium text-[var(--vault-secondary)]"
            >
              Polling endpoint
            </label>
            <input
              id="moonraker-endpoint"
              type="text"
              value={pollingEndpoint}
              onChange={(e) => {
                setPollingEndpoint(e.target.value);
                setDirty(true);
              }}
              placeholder="/printer/objects/query?print_stats"
              className={`${INPUT_CLASS} font-mono text-xs sm:text-sm`}
            />
            {fullPollingUrl && (
              <p className="mt-1.5 break-all font-mono text-[11px] text-[var(--vault-muted)]">
                {fullPollingUrl}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 border-t border-[var(--vault-border)] pt-4">
            <button
              type="submit"
              className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--vault-accent)] px-4 text-sm font-semibold text-[var(--vault-accent-ink)] transition-colors hover:bg-[var(--vault-accent-hover)] ${FOCUS_RING}`}
            >
              <Save className="h-4 w-4" />
              {dirty ? 'Save settings' : 'Saved'}
            </button>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={connection.status === 'testing'}
              className={`inline-flex h-10 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-4 text-sm font-medium text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] disabled:cursor-not-allowed disabled:opacity-55 ${FOCUS_RING}`}
            >
              <Wifi className="h-4 w-4 text-[var(--vault-secondary)]" />
              Test live connection
            </button>
          </div>

          {/* Connection State: Skeleton loader (no spinning icon) / Success / Error */}
          {connection.status === 'testing' && (
            <div
              role="status"
              aria-live="polite"
              aria-label="Testing connection to printer"
              className="space-y-2 border-t border-[var(--vault-border)] pt-4"
            >
              <div className="skeleton-block h-3.5 w-48 rounded" />
              <div className="skeleton-block h-3 w-72 max-w-full rounded" />
              <p className="pt-0.5 font-mono text-[11px] text-[var(--vault-muted)]">
                GET {fullInfoUrl}
              </p>
            </div>
          )}

          {connection.status === 'connected' && (
            <div
              role="status"
              className="flex items-start gap-2.5 border-t border-[var(--vault-accent-border)] pt-4 text-xs leading-relaxed text-[var(--vault-ink)]"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--vault-accent)]" />
              <div className="min-w-0 space-y-0.5">
                <p className="font-semibold">{connection.message}</p>
                {(connection.hostname || connection.klipperState) && (
                  <p className="font-mono text-[11px] text-[var(--vault-secondary)]">
                    {connection.hostname ? `Host: ${connection.hostname}` : ''}
                    {connection.hostname && connection.klipperState ? ' · ' : ''}
                    {connection.klipperState ? `State: ${connection.klipperState}` : ''}
                  </p>
                )}
              </div>
            </div>
          )}

          {connection.status === 'error' && (
            <div
              role="alert"
              className="flex items-start gap-2.5 border-t border-[var(--vault-danger-border)] pt-4 text-xs leading-relaxed text-[var(--vault-danger)]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="min-w-0 space-y-1">
                <p className="font-medium">{connection.message}</p>
                <p className="text-[var(--vault-secondary)]">
                  Local HTTP requests to <span className="font-mono">/printer/info</span> work directly on your LAN once exported to the Android APK.
                </p>
              </div>
            </div>
          )}

          {connection.status === 'idle' && (
            <p className="text-xs leading-relaxed text-[var(--vault-muted)]">
              Tests <span className="font-mono text-[var(--vault-secondary)]">{fullInfoUrl ?? 'http://<ip>/printer/info'}</span>. Local HTTP connections work on home Wi-Fi after exporting to the Android APK.
            </p>
          )}
        </form>

        {/* Right: Loaded Spool & Auto-Deduction Steps */}
        <aside className="space-y-7 border-t border-[var(--vault-border)] pt-6 lg:col-span-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
          <div>
            <h2 className="text-sm font-semibold text-[var(--vault-ink)]">
              Loaded spool
            </h2>
            {resolvedSpool ? (
              <div className="mt-3.5 flex items-center gap-4">
                <FilamentSpoolGraphic
                  colorHex={resolvedSpool.colorHex}
                  finish={resolvedSpool.finish}
                  percentRemaining={
                    resolvedSpool.capacityGrams > 0
                      ? resolvedSpool.weightGrams / resolvedSpool.capacityGrams
                      : 0
                  }
                  size={64}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-[var(--vault-secondary)]">
                    {resolvedSpool.brand} · {resolvedSpool.material}
                  </p>
                  <p className="truncate text-base font-semibold text-[var(--vault-ink)]">
                    {resolvedSpool.colorName}
                  </p>
                  <p className="mt-0.5 font-mono text-xs tabular-nums text-[var(--vault-ink)]">
                    {resolvedSpool.weightGrams}g
                    <span className="text-[var(--vault-muted)]">
                      {' '}/ {resolvedSpool.capacityGrams}g · {resolvedSpool.location}
                    </span>
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-2 text-sm text-[var(--vault-secondary)]">
                Add a spool in Inventory to assign it to {config.name}.
              </p>
            )}
          </div>

          <div className="border-t-2 border-[var(--vault-mist-border)] pt-6">
            <h2 className="text-sm font-semibold text-[var(--vault-ink)]">
              Deduction flow
            </h2>
            <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[var(--vault-secondary)]">
              <li>
                <span className="font-mono font-semibold text-[var(--vault-highlight-text)]">1.</span>{' '}
                Poll <span className="font-mono text-[var(--vault-ink)]">{normalizedEndpoint}</span> while printing.
              </li>
              <li>
                <span className="font-mono font-semibold text-[var(--vault-highlight-text)]">2.</span>{' '}
                Read filament used when <span className="font-mono text-[var(--vault-ink)]">print_stats.state</span> reaches <span className="font-mono text-[var(--vault-ink)]">complete</span>.
              </li>
              <li>
                <span className="font-mono font-semibold text-[var(--vault-highlight-text)]">3.</span>{' '}
                Confirm deduction from the banner to subtract grams from the loaded spool.
              </li>
            </ol>

            <button
              type="button"
              onClick={handleSimulateFinish}
              disabled={!resolvedSpool}
              className={`mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border-2 border-[var(--vault-danger-border)] bg-[var(--vault-surface)] px-3.5 text-xs font-semibold text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-danger-soft)] disabled:cursor-not-allowed disabled:opacity-45 ${FOCUS_RING}`}
            >
              <Play className="h-3 w-3 text-[var(--vault-danger)]" fill="currentColor" />
              Test 68g deduction banner
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
