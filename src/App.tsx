import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Nfc,
  Plus,
  X,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AddSpoolModal } from './components/AddSpoolModal';
import { BottomPillNav, type NavTab } from './components/BottomPillNav';
import { LogPrintModal } from './components/LogPrintModal';
import { NfcTapModal } from './components/NfcTapModal';
import { PrintersView } from './components/PrintersView';
import { SpoolCard } from './components/SpoolCard';
import { Toast, type ToastMessage } from './components/Toast';
import { WishlistView } from './components/WishlistView';
import { INITIAL_SPOOLS } from './data/presets';
import {
  PALETTE_SLOTS,
  applyPaletteToDocument,
  loadSavedPalette,
  savePalette,
  type ColorPalette,
} from './theme/palette';
import {
  LOW_STOCK_THRESHOLD_G,
  MATERIAL_CATEGORIES,
  UNDEFINED_LOCATION,
  type DraftSpoolPrefill,
  type FilamentFinish,
  type MaterialCategory,
  type PendingPrintAlert,
  type PrinterConfig,
  type PrintLogEntry,
  type Spool,
  type SpoolLocation,
  type SpoolPreset,
  type UidBinding,
  type UserProfile,
} from './types/filament';
import {
  clampWeight,
  DEFAULT_LOCATIONS,
  DEFAULT_PRINTER_CONFIG,
  DEFAULT_PROFILE,
  formatKg,
  generateId,
  isLowStock,
  loadBrands,
  loadLocations,
  loadLowStockThreshold,
  loadMaterials,
  loadNotificationsEnabled,
  loadNotificationPrompted,
  loadPushToken,
  loadPrinterConfig,
  loadPrintLogs,
  loadProfile,
  loadSpools,
  loadTheme,
  loadUidBindings,
  saveBrands,
  saveLocations,
  saveLowStockThreshold,
  saveMaterials,
  saveNotificationsEnabled,
  saveNotificationPrompted,
  savePushToken,
  savePrinterConfig,
  savePrintLogs,
  saveProfile,
  saveSpools,
  saveTheme,
  saveUidBindings,
  type ThemeMode,
} from './utils/storage';
import {
  disableNotifications,
  enableNotifications,
  sendLocalNotification,
} from './utils/notifications';

type PageView = NavTab | 'wishlist';
type LocationFilter = 'All' | SpoolLocation;
type MaterialFilter = 'All' | MaterialCategory;

const PAGE_RANK: Record<PageView, number> = {
  inventory: 0,
  printers: 1,
  account: 2,
  wishlist: 3,
};

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

declare global {
  interface Window {
    PrinterBridge?: {
      getJson?: (url: string) => string;
    };
  }
}

async function readPrinterJson(url: string): Promise<{ ok: boolean; payload?: unknown }> {
  if (window.PrinterBridge?.getJson) {
    const result = window.PrinterBridge.getJson(url);
    if (result.startsWith('__HTTP_STATUS:')) {
      const newline = result.indexOf('\n');
      const status = Number(result.slice('__HTTP_STATUS:'.length, newline < 0 ? undefined : newline));
      const body = newline >= 0 ? result.slice(newline + 1) : '';
      if (status >= 200 && status < 300) {
        try {
          return { ok: true, payload: JSON.parse(body) };
        } catch {
          return { ok: false };
        }
      }
    }
    return { ok: false };
  }
  try {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    return response.ok
      ? { ok: true, payload: await response.json() }
      : { ok: false };
  } catch {
    return { ok: false };
  }
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [palette, setPalette] = useState<ColorPalette>(() => loadSavedPalette());
  const [profile, setProfile] = useState<UserProfile>(() => loadProfile());
  const [locations, setLocations] = useState<string[]>(() => loadLocations());
  const [spools, setSpools] = useState<Spool[]>(() => {
    const initialLocations = loadLocations();
    const validKeys = new Set(initialLocations.map((l) => l.toLowerCase()));
    return loadSpools().map((spool) => {
      if (spool.location && validKeys.has(spool.location.toLowerCase())) {
        return spool;
      }
      return { ...spool, location: UNDEFINED_LOCATION };
    });
  });
  const [uidBindings, setUidBindings] = useState<UidBinding[]>(() => loadUidBindings());
  const [printLogs, setPrintLogs] = useState<PrintLogEntry[]>(() => loadPrintLogs());
  const [brands, setBrands] = useState<string[]>(() => loadBrands());
  const [materials, setMaterials] = useState<string[]>(() => loadMaterials());
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(() => loadLowStockThreshold());
  const [printerConfig, setPrinterConfig] = useState<PrinterConfig>(() => loadPrinterConfig());
  const [pendingPrintAlert, setPendingPrintAlert] = useState<PendingPrintAlert | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => loadNotificationsEnabled());
  const [pushToken, setPushToken] = useState<string | null>(() => loadPushToken());

  const [currentView, setCurrentView] = useState<PageView>('inventory');
  const [slideDir, setSlideDir] = useState<'right' | 'left' | null>(null);
  const scrollPositionsRef = useRef<Record<PageView, number>>({
    inventory: 0,
    printers: 0,
    account: 0,
    wishlist: 0,
  });

  const [locationFilter, setLocationFilter] = useState<LocationFilter>('All');
  const [materialFilter, setMaterialFilter] = useState<MaterialFilter>('All');

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingSpool, setEditingSpool] = useState<Spool | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<DraftSpoolPrefill | null>(null);
  const [logPrintOpen, setLogPrintOpen] = useState(false);
  const [nfcOpen, setNfcOpen] = useState(false);
  const [nfcMode, setNfcMode] = useState<'tool' | 'find'>('tool');

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useLayoutEffect(() => {
    applyPaletteToDocument(palette, theme);
    saveTheme(theme);
    savePalette(palette);
  }, [theme, palette]);

  useLayoutEffect(() => {
    const savedY = scrollPositionsRef.current[currentView] ?? 0;
    window.scrollTo({ top: savedY, behavior: 'auto' });
  }, [currentView]);

  useEffect(() => { saveSpools(spools); }, [spools]);
  useEffect(() => { saveUidBindings(uidBindings); }, [uidBindings]);
  useEffect(() => { savePrintLogs(printLogs); }, [printLogs]);
  useEffect(() => { saveBrands(brands); }, [brands]);
  useEffect(() => { saveMaterials(materials); }, [materials]);
  useEffect(() => { saveLocations(locations); }, [locations]);
  useEffect(() => { savePrinterConfig(printerConfig); }, [printerConfig]);
  useEffect(() => { saveProfile(profile); }, [profile]);
  useEffect(() => { saveLowStockThreshold(lowStockThreshold); }, [lowStockThreshold]);

  useEffect(() => {
    if (loadNotificationPrompted()) return;
    const timer = window.setTimeout(() => {
      saveNotificationPrompted();
      void enableNotifications().then((status) => {
        setNotificationsEnabled(status.enabled);
        saveNotificationsEnabled(status.enabled);
        if (!status.enabled) {
          showToast(status.message);
        }
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!notificationsEnabled) return;

    const handlePushRegistered = (event: Event) => {
      const customEvent = event as CustomEvent<{ token: string }>;
      if (!customEvent.detail?.token) return;
      setPushToken(customEvent.detail.token);
      savePushToken(customEvent.detail.token);
    };
    const handlePushError = (event: Event) => {
      const customEvent = event as CustomEvent<{ message?: string }>;
      showToast(customEvent.detail?.message || 'Push notification registration failed.');
    };

    window.addEventListener('filamentVaultPushRegistered', handlePushRegistered);
    window.addEventListener('filamentVaultPushError', handlePushError);
    return () => {
      window.removeEventListener('filamentVaultPushRegistered', handlePushRegistered);
      window.removeEventListener('filamentVaultPushError', handlePushError);
    };
  }, [notificationsEnabled]);

  useEffect(() => {
    if (!notificationsEnabled) return;
    const lowStockSpools = spools.filter((spool) => isLowStock(spool, lowStockThreshold));
    if (lowStockSpools.length === 0) {
      window.sessionStorage.removeItem('filamentvault-low-stock-notified');
      return;
    }

    const ids = lowStockSpools.map((spool) => spool.id).sort().join('|');
    const lastIds = window.sessionStorage.getItem('filamentvault-low-stock-notified');
    if (lastIds === ids) return;
    window.sessionStorage.setItem('filamentvault-low-stock-notified', ids);

    void sendLocalNotification(
      2001,
      'Filament running low',
      `${lowStockSpools.length} spool${lowStockSpools.length === 1 ? '' : 's'} are below ${lowStockThreshold}g.`,
    );
  }, [notificationsEnabled, spools, lowStockThreshold]);

  useEffect(() => {
    if (!printerConfig.autoDiscover) return;
    if (!printerConfig.ipAddress) return;
    let cancelled = false;
    let discoveryRunning = false;
    let lastDiscoveryAt = 0;

    const discoverPrinter = async () => {
      if (discoveryRunning || cancelled) return;
      discoveryRunning = true;
      const match = printerConfig.ipAddress.match(/^(\d{1,3}\.\d{1,3}\.\d{1,3})\./);
      const prefixes = match ? [match[1]] : ['192.168.1', '192.168.0', '10.0.0'];
      const queue = [...new Set(prefixes.flatMap((prefix) =>
        Array.from({ length: 254 }, (_, index) => `${prefix}.${index + 1}`),
      ))];
      let stopped = false;

      const worker = async () => {
        while (!stopped && !cancelled) {
          const candidate = queue.shift();
          if (!candidate) return;
          const controller = new AbortController();
          const timeoutId = window.setTimeout(() => controller.abort(), 650);
          try {
            for (const probePort of [printerConfig.port || '7125', '80']) {
              const result = await readPrinterJson(`http://${candidate}:${probePort}/printer/info`);
              if (!result.ok) continue;
              const payload = result.payload;
              const text = JSON.stringify(payload).toLowerCase();
              if (
                /neptune.{0,20}4.{0,12}max/.test(text) ||
                /n4.{0,4}max/.test(text) ||
                text.includes('klipper') ||
                text.includes('moonraker')
              ) {
                stopped = true;
                setPrinterConfig((prev) => ({
                  ...prev,
                  ipAddress: candidate,
                  port: probePort,
                  lastSavedAt: new Date().toISOString(),
                }));
                showToast(`Printer found at ${candidate}.`);
                return;
              }
            }
          } catch {
            // Continue scanning.
          } finally {
            window.clearTimeout(timeoutId);
          }
        }
      };

      await Promise.all(Array.from({ length: 24 }, () => worker()));
      discoveryRunning = false;
    };

    const normalizedEndpoint = printerConfig.pollingEndpoint.startsWith('/')
      ? printerConfig.pollingEndpoint
      : `/${printerConfig.pollingEndpoint}`;
    const pollUrl = `http://${printerConfig.ipAddress}:${printerConfig.port || '7125'}${normalizedEndpoint}`;

    const poll = async () => {
      try {
        await readPrinterJson(pollUrl);
      } catch {
        const now = Date.now();
        if (now - lastDiscoveryAt >= 60000) {
          lastDiscoveryAt = now;
          void discoverPrinter();
        }
      }
    };

    void poll();
    const intervalId = window.setInterval(poll, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [printerConfig]);

  const navigateTo = (next: PageView) => {
    if (next === currentView) return;
    scrollPositionsRef.current[currentView] = window.scrollY;
    setSlideDir(PAGE_RANK[next] > PAGE_RANK[currentView] ? 'right' : 'left');
    setCurrentView(next);
  };

  const navTab: NavTab = currentView === 'wishlist' ? 'account' : currentView;

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleCopyPalette = () => {
    const text = PALETTE_SLOTS.map(({ key, label }) => `${label}: ${palette[key]}`).join(' | ');
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(
        () => showToast('Palette hex codes copied.'),
        () => showToast('Palette ready to copy.'),
      );
    } else {
      showToast('Palette ready to copy.');
    }
  };

  const handleAddBrand = (brand: string) => {
    const trimmed = brand.trim();
    if (!trimmed) return;
    setBrands((prev) =>
      prev.some((b) => b.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
  };

  const handleAddMaterial = (material: string) => {
    const trimmed = material.trim();
    if (!trimmed) return;
    setMaterials((prev) =>
      prev.some((m) => m.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
  };

  const handleAddLocation = (location: string) => {
    const trimmed = location.trim();
    if (!trimmed) return;
    setLocations((prev) =>
      prev.some((l) => l.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
  };

  const handleRemoveLocation = (location: string) => {
    if (locations.length <= 1) return;
    const prevLocations = locations;
    const prevSpools = spools;
    const targetKey = location.toLowerCase();
    const now = new Date().toISOString();

    let movedCount = 0;
    const nextSpools = spools.map((spool) => {
      if (spool.location.toLowerCase() === targetKey) {
        movedCount += 1;
        return {
          ...spool,
          location: UNDEFINED_LOCATION,
          updatedAt: now,
        };
      }
      return spool;
    });

    setLocations((prev) => prev.filter((l) => l !== location));
    if (movedCount > 0) {
      setSpools(nextSpools);
    }
    if (locationFilter === location) {
      setLocationFilter('All');
    }

    showToast(
      movedCount > 0
        ? `Removed "${location}". Moved ${movedCount} spool${movedCount === 1 ? '' : 's'} to ${UNDEFINED_LOCATION}.`
        : `Removed location "${location}".`,
      {
        label: 'Undo',
        onUndo: () => {
          setLocations(prevLocations);
          setSpools(prevSpools);
        },
      },
    );
  };

  const handleSavePrinterConfig = (next: PrinterConfig) => {
    setPrinterConfig(next);
    showToast(`Saved settings for ${next.name}.`);
  };

  const handleToggleNotifications = async () => {
    if (notificationsEnabled) {
      await disableNotifications();
      setNotificationsEnabled(false);
      saveNotificationsEnabled(false);
      showToast('Notifications disabled.');
      return;
    }

    const status = await enableNotifications();
    setNotificationsEnabled(status.enabled);
    saveNotificationsEnabled(status.enabled);
    showToast(status.message);
  };

  const handlePrintFinished = (spool: Spool, gramsUsed: number) => {
    handleConfirmLogPrint([{ spoolId: spool.id, gramsUsed }], `Print completion (${gramsUsed}g)`);
  };

  const handleLivePrintFinished = (spool: Spool, gramsUsed: number) => {
    setPendingPrintAlert({
      id: generateId('print-alert'),
      printerName: printerConfig.name,
      spoolId: spool.id,
      spoolLabel: `${spool.brand} ${spool.colorName}`,
      gramsUsed,
      triggeredAt: new Date().toISOString(),
    });
    if (notificationsEnabled) {
      void sendLocalNotification(
        2002,
        `${printerConfig.name} print finished`,
        `Used ${gramsUsed}g of ${spool.brand} ${spool.colorName}.`,
      );
    }
  };

  const handleConfirmPendingDeduction = () => {
    if (!pendingPrintAlert) return;
    const alert = pendingPrintAlert;
    handleConfirmLogPrint(
      [{ spoolId: alert.spoolId, gramsUsed: alert.gramsUsed }],
      `${alert.printerName} print (Moonraker)`,
    );
    setPendingPrintAlert(null);
  };

  const showToast = (text: string, undo?: { label?: string; onUndo: () => void }) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    const id = generateId('toast');
    setToast({
      id,
      text,
      undoLabel: undo?.label,
      onUndo: undo?.onUndo,
    });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, undo ? 5500 : 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const allLocationFilters = useMemo(() => {
    const hasUndefined = spools.some((s) => s.location === UNDEFINED_LOCATION);
    if (hasUndefined && !locations.some((l) => l.toLowerCase() === UNDEFINED_LOCATION.toLowerCase())) {
      return [...locations, UNDEFINED_LOCATION];
    }
    return locations;
  }, [locations, spools]);

  const stats = useMemo(() => {
    const totalSpools = spools.length;
    const totalGrams = spools.reduce((acc, s) => acc + s.weightGrams, 0);
    const lowStockCount = spools.filter((s) => isLowStock(s, lowStockThreshold)).length;
    const wishlistCount = spools.filter(
      (s) => isLowStock(s, lowStockThreshold) || s.onWishlist,
    ).length;
    return {
      totalSpools,
      totalKg: formatKg(totalGrams),
      lowStockCount,
      wishlistCount,
    };
  }, [spools, lowStockThreshold]);

  const filteredSpools = useMemo(() => {
    return spools.filter((spool) => {
      if (locationFilter !== 'All' && spool.location !== locationFilter) return false;
      if (materialFilter !== 'All' && spool.materialCategory !== materialFilter) return false;
      return true;
    });
  }, [spools, locationFilter, materialFilter]);

  const hasActiveFilters = locationFilter !== 'All' || materialFilter !== 'All';

  const handleToggleWishlist = (id: string) => {
    const target = spools.find((s) => s.id === id);
    if (!target) return;
    const nextValue = !target.onWishlist;
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id
          ? { ...s, onWishlist: nextValue, updatedAt: new Date().toISOString() }
          : s,
      ),
    );
    showToast(
      nextValue
        ? `${target.colorName} added to wishlist.`
        : `${target.colorName} removed from wishlist.`,
    );
  };

  const handleAdjustWeight = (id: string, deltaGrams: number) => {
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              weightGrams: clampWeight(s.weightGrams + deltaGrams, s.capacityGrams),
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
  };

  const handleSetExactWeight = (id: string, weightGrams: number) => {
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              weightGrams: clampWeight(weightGrams, s.capacityGrams),
              updatedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
  };

  const handleSaveSpool = (
    data: Omit<Spool, 'id' | 'claimedBy' | 'claimedAt' | 'updatedAt'>,
    existingId?: string,
  ) => {
    const now = new Date().toISOString();
    if (existingId) {
      setSpools((prev) =>
        prev.map((s) =>
          s.id === existingId ? { ...s, ...data, updatedAt: now } : s,
        ),
      );
      showToast(`Updated ${data.brand} ${data.colorName}.`);
    } else {
      const newSpool: Spool = {
        ...data,
        id: generateId('spool'),
        claimedBy: null,
        claimedAt: null,
        updatedAt: now,
      };
      setSpools((prev) => [newSpool, ...prev]);
      showToast(`Added ${data.brand} ${data.material} (${data.colorName}).`);
    }
    setEditingSpool(null);
    setPrefillDraft(null);
  };

  const handleDeleteSpool = (id: string) => {
    const target = spools.find((s) => s.id === id);
    if (!target) return;
    const prevSnapshot = spools;
    setSpools((prev) => prev.filter((s) => s.id !== id));
    showToast(`Removed ${target.colorName} from inventory.`, {
      label: 'Undo',
      onUndo: () => setSpools(prevSnapshot),
    });
  };

  const handleConfirmLogPrint = (
    deductions: Array<{ spoolId: string; gramsUsed: number }>,
    note: string,
  ) => {
    const prevSpoolsSnapshot = spools;
    const prevLogsSnapshot = printLogs;
    const deductionMap = new Map(deductions.map((d) => [d.spoolId, d.gramsUsed]));

    const logItems: PrintLogEntry['items'] = [];
    let totalDeducted = 0;

    const updatedSpools = spools.map((spool) => {
      const used = deductionMap.get(spool.id);
      if (!used) return spool;
      const actualUsed = Math.min(used, spool.weightGrams);
      totalDeducted += used;
      logItems.push({
        spoolId: spool.id,
        label: `${spool.colorName} (${spool.material})`,
        gramsUsed: actualUsed,
      });
      return {
        ...spool,
        weightGrams: clampWeight(spool.weightGrams - used, spool.capacityGrams),
        updatedAt: new Date().toISOString(),
      };
    });

    const newLog: PrintLogEntry = {
      id: generateId('log'),
      note: note || '3D print',
      timestamp: new Date().toISOString(),
      items: logItems,
      totalGrams: totalDeducted,
    };

    setSpools(updatedSpools);
    setPrintLogs((prev) => [newLog, ...prev].slice(0, 20));
    showToast(
      `Logged ${note || 'print'} (-${totalDeducted}g across ${deductions.length} spool${deductions.length === 1 ? '' : 's'}).`,
      {
        label: 'Undo',
        onUndo: () => {
          setSpools(prevSpoolsSnapshot);
          setPrintLogs(prevLogsSnapshot);
        },
      },
    );
  };

  const handleBindUid = ({
    uid,
    brand,
    material,
    materialCategory,
    colorName,
    colorHex,
    finish,
    location,
    weightGrams,
    capacityGrams,
    nozzleTempC,
    bedTempC,
  }: {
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
  }) => {
    const now = new Date().toISOString();
    const newSpoolId = generateId('spool');
    const newSpool: Spool = {
      id: newSpoolId,
      brand,
      material,
      materialCategory,
      colorName,
      colorHex,
      finish,
      weightGrams: clampWeight(weightGrams, capacityGrams),
      capacityGrams,
      location,
      nozzleTempC,
      bedTempC,
      onWishlist: false,
      claimedBy: null,
      claimedAt: null,
      rfidUid: uid,
      tagSource: 'manual',
      updatedAt: now,
    };

    const binding: UidBinding = {
      uid,
      presetId: 'custom-' + uid,
      spoolId: newSpoolId,
      brand,
      material,
      colorName,
      colorHex,
      boundAt: now,
    };

    setSpools((prev) => [newSpool, ...prev]);
    setUidBindings((prev) => [
      binding,
      ...prev.filter((b) => b.uid.toUpperCase() !== uid.toUpperCase()),
    ]);
    navigateTo('inventory');
    setLocationFilter('All');
    setMaterialFilter('All');
    showToast(`Linked UID ${uid} to ${brand} ${material} (${colorName}).`);
  };

  const handleClaimSpool = (id: string, claimedBy: string) => {
    const target = spools.find((s) => s.id === id);
    if (!target) return;
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              claimedBy,
              claimedAt: new Date().toISOString(),
            }
          : s,
      ),
    );
    showToast(`${target.colorName} claimed by ${claimedBy}.`);
  };

  const handleUnclaimSpool = (id: string) => {
    const target = spools.find((s) => s.id === id);
    if (!target) return;
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, claimedBy: null, claimedAt: null } : s,
      ),
    );
    showToast(`${target.colorName} is available to claim again.`);
  };

  const handleMarkReceived = (id: string) => {
    const target = spools.find((s) => s.id === id);
    if (!target) return;
    const prevSnapshot = spools;
    const now = new Date().toISOString();
    setSpools((prev) =>
      prev.map((s) =>
        s.id === id
          ? {
              ...s,
              weightGrams: s.capacityGrams,
              onWishlist: false,
              claimedBy: null,
              claimedAt: null,
              receivedAt: now,
              updatedAt: now,
            }
          : s,
      ),
    );
    showToast(`${target.colorName} marked received (${target.capacityGrams}g).`, {
      label: 'Undo',
      onUndo: () => setSpools(prevSnapshot),
    });
  };

  const handleCopyWishlistSummary = async () => {
    const runningLow = spools.filter((s) => isLowStock(s, lowStockThreshold));
    const starred = spools.filter((s) => !isLowStock(s, lowStockThreshold) && s.onWishlist);
    const alreadyHave = spools.filter((s) => !isLowStock(s, lowStockThreshold) && !s.onWishlist);
    const formatLine = (s: Spool, tag: string) => {
      const claim = s.claimedAt ? ` [Claimed by ${s.claimedBy || 'a friend'}]` : '';
      return `- ${s.brand} ${s.material} — ${s.colorName} (${s.capacityGrams}g spool, ${tag})${claim}`;
    };

    const lines = [`${profile.displayName}'s FilamentVault Wishlist`];
    if (runningLow.length > 0) {
      lines.push('', 'Running Low / Needed Soon:');
      runningLow.forEach((s) => lines.push(formatLine(s, `${s.weightGrams}g left`)));
    }
    if (starred.length > 0) {
      lines.push('', 'Wishlist Requests:');
      starred.forEach((s) => lines.push(formatLine(s, 'Requested')));
    }
    if (alreadyHave.length > 0) {
      lines.push('', "Already Have (Don't Buy Duplicates):");
      alreadyHave.forEach((s) =>
        lines.push(`- ${s.brand} ${s.material} — ${s.colorName} (${s.weightGrams}g / ${s.capacityGrams}g)`),
      );
    }
    const text = lines.join('\n');

    try {
      await navigator.clipboard.writeText(text);
      showToast('Wishlist copied to clipboard.');
    } catch {
      showToast('Clipboard copy failed in this browser context.');
    }
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      locations,
      brands,
      materials,
      lowStockThreshold,
      printerConfig,
      spools,
      printLogs,
      uidBindings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filamentvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Backup exported.');
  };

  const handleClearVaultData = () => {
    setSpools([]);
    setUidBindings([]);
    setPrintLogs([]);
    setLocationFilter('All');
    setMaterialFilter('All');
    saveSpools([]);
    saveUidBindings([]);
    savePrintLogs([]);
    showToast('Vault inventory cleared.');
  };

  const openAddManual = () => {
    setEditingSpool(null);
    setPrefillDraft(null);
    setAddModalOpen(true);
  };

  const openEditSpool = (spool: Spool) => {
    setPrefillDraft(null);
    setEditingSpool(spool);
    setAddModalOpen(true);
  };

  const openAnycubicPrefill = (prefill: DraftSpoolPrefill) => {
    setEditingSpool(null);
    setPrefillDraft(prefill);
    navigateTo('inventory');
    setLocationFilter('All');
    setMaterialFilter('All');
    setAddModalOpen(true);
  };

  const slideAnimationClass =
    slideDir === 'right'
      ? 'animate-slide-from-right'
      : slideDir === 'left'
        ? 'animate-slide-from-left'
        : '';

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[var(--vault-canvas)] text-[var(--vault-ink)] transition-colors duration-150">
      {/* Flat Print-Finished Alert Bar */}
      {pendingPrintAlert && (
        <div
          role="alert"
          aria-live="assertive"
          className="border-b-4 border-[var(--vault-danger-bg)] bg-[var(--vault-band-alt)] text-[var(--vault-band-alt-ink)] animate-sheet-up"
        >
          <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <p className="text-sm font-medium leading-snug text-[var(--vault-band-alt-ink)]">
              {pendingPrintAlert.printerName} finished printing. Used{' '}
              <span className="font-mono font-semibold tabular-nums text-[var(--vault-highlight)]">{pendingPrintAlert.gramsUsed}g</span> of{' '}
              <span className="text-[var(--vault-band-alt-muted)]">{pendingPrintAlert.spoolLabel}</span>. Log &amp; deduct?
            </p>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleConfirmPendingDeduction}
                className={`inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--vault-highlight)] px-3.5 text-xs font-semibold text-[var(--vault-highlight-ink)] transition-colors hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
              >
                <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                Confirm deduction
              </button>
              <button
                type="button"
                onClick={() => setPendingPrintAlert(null)}
                className={`inline-flex h-9 items-center justify-center gap-1 whitespace-nowrap rounded-lg border border-[var(--vault-band-border)] bg-[var(--vault-band)] px-3 text-xs font-medium text-[var(--vault-band-ink)] transition-colors hover:opacity-90 ${FOCUS_RING}`}
              >
                <X className="h-3.5 w-3.5" />
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="mx-auto w-full max-w-5xl flex-1 scroll-pb-[280px] px-4 pt-[calc(env(safe-area-inset-top)+32px)] sm:scroll-pb-64 sm:px-6 sm:pt-[calc(env(safe-area-inset-top)+40px)]">
        <div key={currentView} className={slideAnimationClass}>
          {currentView === 'inventory' ? (
            <div className="pb-[280px] sm:pb-64">
              {/* Primary Focal Point: Color-Blocked Weight Total Band */}
              <section
                aria-label="Inventory summary"
                className="flex flex-col justify-between gap-4 rounded-xl border-b-4 border-[var(--vault-highlight)] bg-[var(--vault-band)] px-5 py-5 text-[var(--vault-band-ink)] sm:flex-row sm:items-end sm:px-6"
              >
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--vault-band-muted)]">
                    Total filament on hand
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-baseline gap-5">
                    <p className="font-mono text-4xl font-semibold tabular-nums tracking-tight text-[var(--vault-band-ink)] sm:text-[42px]">
                      {stats.totalKg}
                      <span className="ml-1 text-lg font-semibold text-[var(--vault-highlight)]">kg</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-3 border-l border-[var(--vault-band-border)] pl-5 text-sm">
                      <div>
                        <span className="font-mono font-semibold tabular-nums text-[var(--vault-band-ink)]">
                          {stats.totalSpools}
                        </span>
                        <span className="ml-1 text-[var(--vault-band-sub)]">spools</span>
                      </div>
                      <div
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                          stats.lowStockCount > 0
                            ? 'bg-[var(--vault-danger-bg)] text-[var(--vault-danger-ink)]'
                            : 'bg-[var(--vault-band-alt)] text-[var(--vault-band-alt-muted)]'
                        }`}
                      >
                        {stats.lowStockCount > 0 && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                        <span className="font-mono tabular-nums">
                          {stats.lowStockCount}
                        </span>
                        <span className="whitespace-nowrap">
                          low (&lt;{lowStockThreshold}g)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              {/* Color-Blocked Filter Toolbar */}
              <section
                className="mt-4 flex flex-col gap-2.5 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-filter-bg)] px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                aria-label="Filter inventory"
              >
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                  {/* Location Filter */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    <span className="mr-1 shrink-0 text-xs font-semibold text-[var(--vault-highlight-text)]">
                      Location:
                    </span>
                    {(['All', ...allLocationFilters] as LocationFilter[]).map((loc) => {
                      const active = locationFilter === loc;
                      return (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => setLocationFilter(loc)}
                          aria-pressed={active}
                          className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                            active
                              ? 'bg-[var(--vault-accent2)] text-[var(--vault-accent2-ink)]'
                              : 'text-[var(--vault-filter-ink)] hover:bg-[var(--vault-accent-soft)]'
                          }`}
                        >
                          {loc}
                        </button>
                      );
                    })}
                  </div>

                  {/* Material Filter */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                    <span className="mr-1 shrink-0 text-xs font-semibold text-[var(--vault-highlight-text)]">
                      Material:
                    </span>
                    {(['All', ...MATERIAL_CATEGORIES] as MaterialFilter[]).map((mat) => {
                      const active = materialFilter === mat;
                      return (
                        <button
                          key={mat}
                          type="button"
                          onClick={() => setMaterialFilter(mat)}
                          aria-pressed={active}
                          className={`inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors ${FOCUS_RING} ${
                            active
                              ? 'bg-[var(--vault-highlight)] text-[var(--vault-highlight-ink)]'
                              : 'text-[var(--vault-filter-ink)] hover:bg-[var(--vault-accent-soft)]'
                          }`}
                        >
                          {mat}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3 text-xs">
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocationFilter('All');
                        setMaterialFilter('All');
                      }}
                      className={`font-semibold text-[var(--vault-highlight-text)] underline underline-offset-2 ${FOCUS_RING}`}
                    >
                      Clear filters
                    </button>
                  )}
                  <span className="font-mono font-medium tabular-nums text-[var(--vault-filter-ink)]">
                    {filteredSpools.length}
                    {hasActiveFilters ? ` of ${spools.length}` : ''} shown
                  </span>
                </div>
              </section>

              {/* Flat Hairline-Divided Spool Ledger */}
              <section aria-label="Filament spools list" className="mt-4">
                {filteredSpools.length === 0 ? (
                  <div className="border-t-2 border-[var(--vault-mist-border)] py-14 text-center">
                    <p className="text-base font-semibold text-[var(--vault-ink)]">
                      No spools match these filters
                    </p>
                    <p className="mt-1 text-sm text-[var(--vault-secondary)]">
                      {materialFilter !== 'All'
                        ? `No ${materialFilter} spools found in this location.`
                        : 'Clear your filters or add a new spool.'}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={() => {
                            setLocationFilter('All');
                            setMaterialFilter('All');
                          }}
                          className={`h-10 rounded-lg border border-[var(--vault-border-strong)] bg-[var(--vault-surface)] px-4 text-sm font-medium text-[var(--vault-ink)] hover:bg-[var(--vault-subtle)] ${FOCUS_RING}`}
                        >
                          Reset filters
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={openAddManual}
                        className={`inline-flex h-10 items-center gap-1.5 rounded-lg bg-[var(--vault-highlight)] px-4 text-sm font-semibold text-[var(--vault-highlight-ink)] hover:bg-[var(--vault-highlight-hover)] ${FOCUS_RING}`}
                      >
                        <Plus className="h-4 w-4" strokeWidth={2.5} />
                        Add spool
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 border-t-2 border-[var(--vault-mist-border)] md:grid-cols-2 md:gap-x-10">
                    {filteredSpools.map((spool) => (
                      <div key={spool.id} className="border-b border-[var(--vault-border)]">
                        <SpoolCard
                          spool={spool}
                          lowStockThreshold={lowStockThreshold}
                          onToggleWishlist={handleToggleWishlist}
                          onAdjustWeight={handleAdjustWeight}
                          onSetExactWeight={handleSetExactWeight}
                          onEdit={openEditSpool}
                          onDelete={handleDeleteSpool}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Recent Print Logs */}
              {printLogs.length > 0 && (
                <section className="mt-10" aria-labelledby="recent-prints-heading">
                  <div className="flex items-baseline justify-between border-b-2 border-[var(--vault-danger-bg)] pb-1.5">
                    <h2
                      id="recent-prints-heading"
                      className="text-sm font-semibold text-[var(--vault-ink)]"
                    >
                      Recent prints
                    </h2>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vault-danger)]">
                      {printLogs.length}
                    </span>
                  </div>
                  <div className="divide-y divide-[var(--vault-border)]">
                    {printLogs.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-start justify-between gap-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--vault-ink)]">{entry.note}</p>
                          <p className="truncate text-xs text-[var(--vault-secondary)]">
                            {entry.items.map((i) => `${i.label} (-${i.gramsUsed}g)`).join(' · ')}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold tabular-nums text-[var(--vault-danger)]">
                          -{entry.totalGrams}g
                        </span>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : currentView === 'printers' ? (
            <PrintersView
              config={printerConfig}
              spools={spools}
              onSaveConfig={handleSavePrinterConfig}
              onLogCompletedPrint={handlePrintFinished}
              onPrintFinished={handleLivePrintFinished}
            />
          ) : currentView === 'account' ? (
            <AccountView
              profile={profile}
              theme={theme}
              palette={palette}
              spools={spools}
              locations={locations}
              brands={brands}
              materials={materials}
              lowStockThreshold={lowStockThreshold}
              notificationsEnabled={notificationsEnabled}
              pushToken={pushToken}
              onUpdateProfile={(next) => {
                setProfile(next);
                showToast('Name saved.');
              }}
              onToggleTheme={toggleTheme}
              onChangePalette={setPalette}
              onCopyPalette={handleCopyPalette}
              onOpenWishlist={() => navigateTo('wishlist')}
              onCopyWishlist={handleCopyWishlistSummary}
              onAddLocation={(loc) => {
                handleAddLocation(loc);
                showToast(`Added location "${loc}".`);
              }}
              onRemoveLocation={handleRemoveLocation}
              onAddBrand={(b) => {
                handleAddBrand(b);
                showToast(`Added brand "${b}".`);
              }}
              onAddMaterial={(m) => {
                handleAddMaterial(m);
                showToast(`Added material "${m}".`);
              }}
              onChangeLowStockThreshold={(val) => {
                setLowStockThreshold(val);
                showToast(`Low-stock threshold set to ${val}g.`);
              }}
              onOpenNfc={() => {
                setNfcMode('tool');
                setNfcOpen(true);
              }}
              onToggleNotifications={() => {
                void handleToggleNotifications();
              }}
              onExportJson={handleExportJson}
              onClearVaultData={handleClearVaultData}
            />
          ) : (
            <WishlistView
              spools={spools}
              lowStockThreshold={lowStockThreshold}
              onClaimSpool={handleClaimSpool}
              onUnclaimSpool={handleUnclaimSpool}
              onMarkReceived={handleMarkReceived}
              onToggleWishlist={handleToggleWishlist}
              onCopySummary={handleCopyWishlistSummary}
              onBackToAccount={() => navigateTo('account')}
              onGoToInventory={() => navigateTo('inventory')}
            />
          )}
        </div>
      </main>

      {/* Stacked Floating Action Buttons (Inventory tab): Log print above Add spool */}
      {currentView === 'inventory' && (
        <div className="fixed bottom-24 left-4 right-4 z-30 flex flex-row items-end justify-end gap-1.5 sm:left-auto sm:right-6 sm:gap-2">
          <button
            type="button"
            onClick={() => setLogPrintOpen(true)}
            style={{ animationDelay: '60ms' }}
            className={`animate-fab-slide-in inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--vault-accent2)] px-2.5 text-xs font-semibold text-[var(--vault-accent2-ink)] shadow-md transition-colors hover:bg-[var(--vault-accent2-hover)] active:scale-[0.98] sm:px-4 sm:text-sm ${FOCUS_RING}`}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Log print</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNfcMode('find');
              setNfcOpen(true);
            }}
            className={`animate-fab-slide-in inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--vault-fab-top)] px-2.5 text-xs font-semibold text-[var(--vault-fab-top-ink)] shadow-md transition-colors hover:bg-[var(--vault-fab-top-hover)] active:scale-[0.98] sm:px-4 sm:text-sm ${FOCUS_RING}`}
          >
            <Nfc className="h-4 w-4" strokeWidth={2.5} />
            <span>Find spool</span>
          </button>

          <button
            type="button"
            onClick={openAddManual}
            className={`animate-fab-slide-in inline-flex h-11 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-[var(--vault-fab-bottom)] px-2.5 text-xs font-semibold text-[var(--vault-fab-bottom-ink)] shadow-md transition-colors hover:bg-[var(--vault-fab-bottom-hover)] active:scale-[0.98] sm:px-4 sm:text-sm ${FOCUS_RING}`}
          >
            <Plus className="h-4 w-4" strokeWidth={2.5} />
            <span>Add spool</span>
          </button>
        </div>
      )}

      {/* Pill Bottom Navigation */}
      <BottomPillNav
        activeTab={navTab}
        wishlistCount={stats.wishlistCount}
        hasPendingAlert={Boolean(pendingPrintAlert)}
        onChangeTab={(tab) => navigateTo(tab)}
      />

      {/* Modals */}
      <AddSpoolModal
        open={addModalOpen}
        brands={brands}
        materials={materials}
        locations={locations}
        editingSpool={editingSpool}
        prefill={prefillDraft}
        spools={spools}
        uidBindings={uidBindings}
        onAddBrand={handleAddBrand}
        onAddMaterial={handleAddMaterial}
        onAddLocation={handleAddLocation}
        onClose={() => {
          setAddModalOpen(false);
          setEditingSpool(null);
          setPrefillDraft(null);
        }}
        onSave={handleSaveSpool}
      />

      <LogPrintModal
        open={logPrintOpen}
        spools={spools}
        lowStockThreshold={lowStockThreshold}
        onClose={() => setLogPrintOpen(false)}
        onConfirmLog={handleConfirmLogPrint}
      />

      <NfcTapModal
        open={nfcOpen}
        mode={nfcMode}
        locations={locations}
        brands={brands}
        materials={materials}
        spools={spools}
        uidBindings={uidBindings}
        onClose={() => setNfcOpen(false)}
        onOpenPrefill={openAnycubicPrefill}
        onBindUid={handleBindUid}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
