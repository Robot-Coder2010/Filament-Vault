import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Play,
  Save,
  Search,
  Wifi,
} from 'lucide-react';
import type { PrinterConfig, Spool } from '../types/filament';
import { FilamentSpoolGraphic } from './FilamentSpoolGraphic';

interface PrintersViewProps {
  config: PrinterConfig;
  spools: Spool[];
  onSaveConfig: (next: PrinterConfig) => void;
  onLogCompletedPrint: (spool: Spool, gramsUsed: number) => void;
  onPrintFinished: (spool: Spool, gramsUsed: number) => void;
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

function isPrivateIpv4(ipAddress: string): boolean {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ipAddress);
  if (!match) return false;
  const [a, b] = match.slice(1).map(Number);
  return (
    (a === 10) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168)
  );
}

function getSubnetPrefixes(ipAddress: string): string[] {
  const prefixes = new Set<string>();
  const parts = ipAddress.trim().split('.');
  if (parts.length === 4 && isPrivateIpv4(ipAddress)) {
    prefixes.add(parts.slice(0, 3).join('.'));
  }

  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (/^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) && isPrivateIpv4(host)) {
      prefixes.add(host.split('.').slice(0, 3).join('.'));
    }
  }

  prefixes.add('192.168.1');
  prefixes.add('192.168.0');
  prefixes.add('10.0.0');
  return [...prefixes];
}

function isNeptune4MaxIdentity(payload: unknown): boolean {
  const text = JSON.stringify(payload).toLowerCase();
  return (
    /neptune.{0,20}4.{0,12}max/.test(text) ||
    /elegoo.{0,20}neptune.{0,12}4/.test(text) ||
    /n4.{0,4}max/.test(text)
  );
}

declare global {
  interface Window {
    PrinterBridge?: {
      getJson?: (url: string) => string;
    };
  }
}

async function readPrinterJson(url: string): Promise<{ ok: boolean; status: number; payload?: unknown; error?: string }> {
  if (window.PrinterBridge?.getJson) {
    const result = window.PrinterBridge.getJson(url);
    if (result.startsWith('__NETWORK_ERROR:')) {
      return { ok: false, status: 0, error: result.slice('__NETWORK_ERROR:'.length) };
    }
    if (result.startsWith('__HTTP_STATUS:')) {
      const newline = result.indexOf('\n');
      const status = Number(result.slice('__HTTP_STATUS:'.length, newline < 0 ? undefined : newline));
      const body = newline >= 0 ? result.slice(newline + 1) : '';
      try {
        return { ok: status >= 200 && status < 300, status, payload: JSON.parse(body) };
      } catch {
        return { ok: false, status, error: 'Printer returned non-JSON data.' };
      }
    }
  }

  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) return { ok: false, status: response.status, error: `HTTP ${response.status}` };
    return { ok: true, status: response.status, payload: await response.json() };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message : 'Network request failed',
    };
  }
}

export function PrintersView({
  config,
  spools,
  onSaveConfig,
  onLogCompletedPrint,
  onPrintFinished,
}: PrintersViewProps) {
  const [ipAddress, setIpAddress] = useState(config.ipAddress);
  const [port, setPort] = useState(config.port);
  const [pollingEndpoint, setPollingEndpoint] = useState(config.pollingEndpoint);
  const [loadedSpoolId, setLoadedSpoolId] = useState<string>(
    config.loadedSpoolId ?? spools[0]?.id ?? '',
  );
  const [connection, setConnection] = useState<ConnectionState>({ status: 'idle' });
  const [scanState, setScanState] = useState<
    | { status: 'idle' }
    | { status: 'scanning'; checked: number; total: number }
    | { status: 'found'; ipAddress: string }
    | { status: 'not-found'; checked: number }
  >({ status: 'idle' });
  const [dirty, setDirty] = useState(false);
  const previousPrintStateRef = useRef<string | null>(null);
  const liveCompletionHandledRef = useRef(false);
  const lastAutoDiscoveryRef = useRef(0);
  const [autoDiscover, setAutoDiscover] = useState(config.autoDiscover !== false);

  useEffect(() => {
    setIpAddress(config.ipAddress);
    setPort(config.port);
    setPollingEndpoint(config.pollingEndpoint);
    setLoadedSpoolId(config.loadedSpoolId ?? spools[0]?.id ?? '');
    setAutoDiscover(config.autoDiscover !== false);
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

  const discoverPrinterAddress = async (): Promise<string | null> => {
    const prefixes = getSubnetPrefixes(ipAddress);
    const candidates = [
      ...new Set(
        prefixes.flatMap((prefix) =>
          Array.from({ length: 254 }, (_, index) => `${prefix}.${index + 1}`),
        ),
      ),
    ];

    const queue = [...candidates];
    let foundAddress: string | null = null;
    let stopped = false;
    const worker = async () => {
      while (!stopped) {
        const candidate = queue.shift();
        if (!candidate) return;
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 650);
        try {
          const response = await fetch(`http://${candidate}:${port || '7125'}/printer/info`, {
            signal: controller.signal,
            headers: { Accept: 'application/json' },
          });
          if (response.ok) {
            const payload = await response.json();
            if (isNeptune4MaxIdentity(payload)) {
              foundAddress = candidate;
              stopped = true;
              setIpAddress(candidate);
              setDirty(true);
              setConnection({ status: 'idle' });
              setScanState({ status: 'found', ipAddress: candidate });
              onSaveConfig({
                ...config,
                ipAddress: candidate,
                port: port.trim() || '7125',
                pollingEndpoint: normalizedEndpoint,
                loadedSpoolId: resolvedSpool?.id ?? null,
                autoDiscover,
                lastSavedAt: new Date().toISOString(),
              });
              return;
            }
          }
        } catch {
          // Continue looking at the next address.
        } finally {
          window.clearTimeout(timeoutId);
        }
      }
    };

    await Promise.all(Array.from({ length: 24 }, () => worker()));
    return foundAddress;
  };

  useEffect(() => {
    if (!fullPollingUrl || !resolvedSpool) return;

    let cancelled = false;
    const poll = async () => {
      try {
        const result = await readPrinterJson(fullPollingUrl);
        if (!result.ok || cancelled) throw new Error(result.error || `HTTP ${result.status}`);

        const payload = result.payload as {
          result?: {
            status?: {
              print_stats?: {
                state?: string;
                filament_used?: number;
              };
            };
          };
        };
        const printStats = payload.result?.status?.print_stats;
        const state = printStats?.state?.toLowerCase() ?? '';
        const previousState = previousPrintStateRef.current;
        previousPrintStateRef.current = state;

        if (
          state === 'complete' &&
          previousState !== 'complete' &&
          !liveCompletionHandledRef.current
        ) {
          const gramsUsed = printStats?.filament_used
            ? Math.max(1, Math.round(printStats.filament_used * 0.00298))
            : 0;
          liveCompletionHandledRef.current = true;
          if (gramsUsed > 0) {
            onPrintFinished(resolvedSpool, gramsUsed);
          }
        }
        if (state !== 'complete') {
          liveCompletionHandledRef.current = false;
        }
      } catch {
        if (autoDiscover) {
          const now = Date.now();
          if (now - lastAutoDiscoveryRef.current >= 60000) {
            lastAutoDiscoveryRef.current = now;
            void discoverPrinterAddress();
          }
        }
      }
    };

    void poll();
    const intervalId = window.setInterval(poll, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [fullPollingUrl, onPrintFinished, resolvedSpool?.id, autoDiscover]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      ...config,
      ipAddress: ipAddress.trim(),
      port: port.trim() || '7125',
      pollingEndpoint: normalizedEndpoint || '/printer/objects/query?print_stats',
      loadedSpoolId: resolvedSpool?.id ?? null,
      autoDiscover,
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

    try {
      const endpoints = port.trim() === '80'
        ? [`${baseUrl?.replace(/:80$/, '')}/printer/info`, `${baseUrl?.replace(/:80$/, '')}/server/info`]
        : [fullInfoUrl, `${baseUrl}/server/info`];
      let connected: { ok: boolean; status: number; payload?: unknown; error?: string } | null = null;
      for (const endpoint of endpoints) {
        if (!endpoint) continue;
        connected = await readPrinterJson(endpoint);
        if (connected.ok) break;
      }

      if (!connected?.ok) {
        setConnection({
          status: 'error',
          reason: connected?.status ? 'http' : 'network',
          message: connected?.status
            ? `Moonraker returned HTTP ${connected.status} for ${fullInfoUrl}.`
            : `Could not reach ${fullInfoUrl}. ${connected?.error ?? 'Check that the printer and phone are on the same Wi-Fi network.'}`,
        });
        return;
      }

      const payload = connected.payload as {
        result?: { hostname?: string; state?: string };
      };

      setConnection({
        status: 'connected',
        message: 'Connected to Moonraker.',
        hostname: payload?.result?.hostname,
        klipperState: payload?.result?.state,
      });
    } catch (error) {
      setConnection({
        status: 'error',
        reason: 'network',
        message: `Could not reach ${fullInfoUrl}. ${error instanceof Error ? error.message : 'Check the local network connection.'}`,
      });
    }
  };

  const handleScanNetwork = async () => {
    if (scanState.status === 'scanning') return;

    const candidates = [
      ...new Set(
        getSubnetPrefixes(ipAddress).flatMap((prefix) =>
          Array.from({ length: 254 }, (_, index) => `${prefix}.${index + 1}`),
        ),
      ),
    ];

    setScanState({ status: 'scanning', checked: 0, total: candidates.length });
    let checked = 0;
    let foundAddress: string | null = null;
    let stopped = false;

    const worker = async () => {
      while (!stopped) {
        const candidate = candidates.shift();
        if (!candidate) return;

        try {
          const ports = ['7125', '80'];
          let printerInfo: Awaited<ReturnType<typeof readPrinterJson>> | null = null;
          let foundPort = '7125';
          for (const probePort of ports) {
            printerInfo = await readPrinterJson(`http://${candidate}:${probePort}/printer/info`);
            if (printerInfo.ok) {
              foundPort = probePort;
              break;
            }
          }
          if (printerInfo?.ok) {
            const payloadText = JSON.stringify(printerInfo.payload).toLowerCase();
            if (
              isNeptune4MaxIdentity(printerInfo.payload) ||
              payloadText.includes('klipper') ||
              payloadText.includes('moonraker')
            ) {
              foundAddress = candidate;
              stopped = true;
              setIpAddress(candidate);
              setPort(foundPort);
              setDirty(true);
              setConnection({ status: 'idle' });
              setScanState({ status: 'found', ipAddress: candidate });
              return;
            }
          }
        } catch {
          // Ignore unreachable addresses and continue scanning.
        }
        if (!stopped) {
          checked += 1;
          setScanState({
            status: 'scanning',
            checked,
            total: candidates.length + checked,
          });
        }
      }
    };

    await Promise.all(Array.from({ length: 24 }, () => worker()));
    if (!foundAddress) {
      setScanState({ status: 'not-found', checked });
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

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleScanNetwork}
              disabled={scanState.status === 'scanning'}
              className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-3.5 text-xs font-semibold text-[var(--vault-ink)] transition-colors hover:bg-[var(--vault-subtle)] disabled:cursor-not-allowed disabled:opacity-55 ${FOCUS_RING}`}
            >
              <Search className="h-3.5 w-3.5" />
              {scanState.status === 'scanning'
                ? `Scanning ${scanState.checked}/${scanState.total}`
                : 'Scan for Neptune 4 Max'}
            </button>
            {scanState.status === 'found' && (
              <span className="text-xs font-medium text-[var(--vault-accent)]">
                Found at {scanState.ipAddress}
              </span>
            )}
            {scanState.status === 'not-found' && (
              <span className="text-xs text-[var(--vault-secondary)]">
                No Neptune 4 Max identified after checking {scanState.checked} addresses.
              </span>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 rounded-lg border border-[var(--vault-border)] bg-[var(--vault-surface)] px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-[var(--vault-ink)]">Find printer automatically</p>
              <p className="mt-0.5 text-xs leading-relaxed text-[var(--vault-secondary)]">
                Rescan the local network if the printer IP address changes.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoDiscover}
              aria-label="Toggle automatic printer discovery"
              onClick={() => {
                setAutoDiscover((prev) => !prev);
                setDirty(true);
              }}
              className={`inline-flex h-9 shrink-0 items-center rounded-lg border px-3 text-xs font-semibold ${FOCUS_RING} ${
                autoDiscover
                  ? 'border-[var(--vault-highlight)] bg-[var(--vault-highlight)] text-[var(--vault-highlight-ink)]'
                  : 'border-[var(--vault-border-strong)] bg-[var(--vault-filter-bg)] text-[var(--vault-filter-ink)]'
              }`}
            >
              {autoDiscover ? 'On' : 'Off'}
            </button>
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
          </div>
        </aside>
      </div>
    </div>
  );
}
