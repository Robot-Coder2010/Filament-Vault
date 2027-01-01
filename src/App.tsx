import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { App as CapacitorApp } from '@capacitor/app';
import {
  AlertTriangle,
  ChevronDown,
  Nfc,
  Plus,
} from 'lucide-react';
import { AccountView } from './components/AccountView';
import { AddSpoolModal } from './components/AddSpoolModal';
import { BottomPillNav, type NavTab } from './components/BottomPillNav';
import { FilamentSpoolGraphic } from './components/FilamentSpoolGraphic';
import { LogPrintModal } from './components/LogPrintModal';
import { NfcTapModal } from './components/NfcTapModal';
import { PrintersView } from './components/PrintersView';
import { SpoolCard } from './components/SpoolCard';
import { Toast, type ToastMessage } from './components/Toast';
import { WishlistView } from './components/WishlistView';
import { INITIAL_SPOOLS } from './data/presets';
import { parseVaultBackup } from './utils/backup';
import {
  PALETTE_SLOTS,
  applyPaletteToDocument,
  loadCustomPalettePresets,
  loadSavedPalette,
  saveCustomPalettePresets,
  savePalette,
  type ColorPalette,
  type PalettePreset,
} from './theme/palette';
import {
  LOW_STOCK_THRESHOLD_G,
  MATERIAL_CATEGORIES,
  UNDEFINED_LOCATION,
  type DraftSpoolPrefill,
  type FilamentFinish,
  type MaterialCategory,
  type MaterialPrintDefaults,
  type PrinterRecord,
  type PrintLogEntry,
  type Spool,
  type SpoolLocation,
  type SpoolPreset,
  type UidBinding,
} from './types/filament';
import {
  clampWeight,
  DEFAULT_FINISHES,
  DEFAULT_LOCATIONS,
  DEFAULT_PRINTER_CONFIG,
  formatKg,
  generateId,
  hasNotifiedLowStockToday,
  isLowStock,
  loadBrands,
  loadDefaultLocation,
  loadFinishes,
  loadLocations,
  loadLowStockThreshold,
  loadMaterialPrintDefaults,
  loadMaterials,
  loadNotificationsEnabled,
  loadNotificationPrompted,
  loadPrinters,
  loadPrintLogs,
  loadSpools,
  loadTheme,
  loadUidBindings,
  markLowStockNotificationSentToday,
  saveBrands,
  saveDefaultLocation,
  saveFinishes,
  saveLocations,
  saveLowStockThreshold,
  saveMaterialPrintDefaults,
  saveMaterials,
  saveNotificationsEnabled,
  saveNotificationPrompted,
  savePrinters,
  savePrintLogs,
  saveSpools,
  saveTheme,
  saveUidBindings,
  type ThemeMode,
  DEFAULT_MATERIAL_PRINT_DEFAULTS,
} from './utils/storage';
import {
  disableNotifications,
  enableNotifications,
  sendLocalNotification,
} from './utils/notifications';

type PageView = NavTab | 'wishlist';
type LocationFilter = 'All' | SpoolLocation;
type MaterialFilter = 'All' | MaterialCategory;
type NavigationState = {
  source: 'filament-vault-navigation';
  currentView: PageView;
  addModalOpen: boolean;
  logPrintOpen: boolean;
  nfcOpen: boolean;
};

const PAGE_RANK: Record<PageView, number> = {
  inventory: 0,
  printers: 1,
  account: 2,
  wishlist: 3,
};

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--vault-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--vault-canvas)]';

function getColorGroupKey(spool: Spool): string {
  const colorMode = spool.colorMode ?? 'solid';
  const look = spool.filamentLook ?? (spool.finish === 'silk' ? 'shiny' : 'plain');
  return [
    spool.brand,
    spool.material,
    spool.materialCategory,
    spool.colorName,
    spool.colorHex,
    colorMode,
    colorMode === 'solid' ? '' : spool.secondaryColorHex,
    colorMode === 'triple' ? spool.tertiaryColorHex : '',
    spool.transparencyPercent ?? 0,
    look,
    look === 'glitter' ? spool.glitterColorHex ?? '#FFFFFF' : '',
    spool.finish,
  ].map((value) => String(value ?? '').trim().toLowerCase()).join('|');
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => loadTheme());
  const [palette, setPalette] = useState<ColorPalette>(() => loadSavedPalette());
  const [customPalettePresets, setCustomPalettePresets] = useState<PalettePreset[]>(
    () => loadCustomPalettePresets(),
  );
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
  const [materialPrintDefaults, setMaterialPrintDefaults] = useState<Record<string, MaterialPrintDefaults>>(
    () => loadMaterialPrintDefaults(loadMaterials()),
  );
  const [defaultLocation, setDefaultLocation] = useState<string>(() => loadDefaultLocation(loadLocations()));
  const [finishes, setFinishes] = useState<FilamentFinish[]>(() => loadFinishes());
  const [lowStockThreshold, setLowStockThreshold] = useState<number>(() => loadLowStockThreshold());
  const [printers, setPrinters] = useState<PrinterRecord[]>(() => loadPrinters());
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => loadNotificationsEnabled());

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
  const [expandedColorGroups, setExpandedColorGroups] = useState<Record<string, boolean>>({});

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingSpool, setEditingSpool] = useState<Spool | null>(null);
  const [prefillDraft, setPrefillDraft] = useState<DraftSpoolPrefill | null>(null);
  const [logPrintOpen, setLogPrintOpen] = useState(false);
  const [nfcOpen, setNfcOpen] = useState(false);
  const [nfcMode, setNfcMode] = useState<'tool' | 'find'>('tool');
  const navigationStateRef = useRef<NavigationState>({
    source: 'filament-vault-navigation',
    currentView: 'inventory',
    addModalOpen: false,
    logPrintOpen: false,
    nfcOpen: false,
  });
  const navigationDepthRef = useRef(0);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pageSwipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const applyNavigationState = (next: NavigationState) => {
    const previous = navigationStateRef.current;
    if (previous.currentView !== next.currentView) {
      scrollPositionsRef.current[previous.currentView] = window.scrollY;
      setSlideDir(PAGE_RANK[next.currentView] > PAGE_RANK[previous.currentView] ? 'right' : 'left');
    }
    if (previous.addModalOpen && !next.addModalOpen) {
      setEditingSpool(null);
      setPrefillDraft(null);
    }
    navigationStateRef.current = next;
    setCurrentView(next.currentView);
    setAddModalOpen(next.addModalOpen);
    setLogPrintOpen(next.logPrintOpen);
    setNfcOpen(next.nfcOpen);
  };

  const pushNavigationState = (updates: Partial<NavigationState>) => {
    const next = { ...navigationStateRef.current, ...updates };
    window.history.pushState(next, '');
    navigationDepthRef.current += 1;
    applyNavigationState(next);
  };

  const closeNavigationOverlay = (overlay: 'addModalOpen' | 'logPrintOpen' | 'nfcOpen') => {
    if (navigationStateRef.current[overlay] && navigationDepthRef.current > 0) {
      window.history.back();
      return;
    }
    applyNavigationState({ ...navigationStateRef.current, [overlay]: false });
  };

  useEffect(() => {
    window.history.replaceState(navigationStateRef.current, '');

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as NavigationState | null;
      if (!state || state.source !== 'filament-vault-navigation') return;
      navigationDepthRef.current = Math.max(0, navigationDepthRef.current - 1);
      applyNavigationState(state);
    };
    window.addEventListener('popstate', onPopState);

    const backButtonListener = CapacitorApp.addListener('backButton', () => {
      if (navigationDepthRef.current > 0) {
        window.history.back();
      } else {
        void CapacitorApp.exitApp();
      }
    });

    return () => {
      window.removeEventListener('popstate', onPopState);
      void backButtonListener.then((listener) => listener.remove());
    };
  }, []);

  useLayoutEffect(() => {
    applyPaletteToDocument(palette, theme);
    saveTheme(theme);
    savePalette(palette);
  }, [theme, palette]);

  useEffect(() => {
    saveCustomPalettePresets(customPalettePresets);
  }, [customPalettePresets]);

  useLayoutEffect(() => {
    const savedY = scrollPositionsRef.current[currentView] ?? 0;
    window.scrollTo({ top: savedY, behavior: 'auto' });
  }, [currentView]);

  useEffect(() => { saveSpools(spools); }, [spools]);
  useEffect(() => { saveUidBindings(uidBindings); }, [uidBindings]);
  useEffect(() => { savePrintLogs(printLogs); }, [printLogs]);
  useEffect(() => { saveBrands(brands); }, [brands]);
  useEffect(() => { saveMaterials(materials); }, [materials]);
  useEffect(() => { saveMaterialPrintDefaults(materialPrintDefaults); }, [materialPrintDefaults]);
  useEffect(() => { saveDefaultLocation(defaultLocation); }, [defaultLocation]);
  useEffect(() => { saveFinishes(finishes); }, [finishes]);
  useEffect(() => { saveLocations(locations); }, [locations]);
  useEffect(() => { savePrinters(printers); }, [printers]);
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
    const lowStockSpools = spools.filter((spool) => isLowStock(spool, lowStockThreshold));
    if (lowStockSpools.length === 0 || hasNotifiedLowStockToday()) return;
    markLowStockNotificationSentToday();

    void sendLocalNotification(
      2001,
      'Filament running low',
      `${lowStockSpools.length} spool${lowStockSpools.length === 1 ? '' : 's'} are below ${lowStockThreshold}g.`,
    );
  }, [notificationsEnabled, spools, lowStockThreshold]);

  const navigateTo = (next: PageView) => {
    if (next === currentView) return;
    scrollPositionsRef.current[currentView] = window.scrollY;
    setSlideDir(PAGE_RANK[next] > PAGE_RANK[currentView] ? 'right' : 'left');
    pushNavigationState({ currentView: next });
  };

  const handlePageTouchStart = (event: React.TouchEvent<HTMLElement>) => {
    const touch = event.touches[0];
    pageSwipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handlePageTouchEnd = (event: React.TouchEvent<HTMLElement>) => {
    const start = pageSwipeStartRef.current;
    pageSwipeStartRef.current = null;
    if (!start) return;

    const touch = event.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    if (Math.abs(deltaX) < 65 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.25) return;

    const tabOrder: PageView[] =
      currentView === 'wishlist'
        ? ['account', 'wishlist']
        : ['inventory', 'printers', 'account'];
    const currentIndex = tabOrder.indexOf(currentView);
    if (deltaX < 0 && currentIndex >= 0 && currentIndex < tabOrder.length - 1) {
      navigateTo(tabOrder[currentIndex + 1]);
    } else if (deltaX > 0 && currentIndex > 0) {
      navigateTo(tabOrder[currentIndex - 1]);
    }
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

  const handleSavePalettePreset = (name: string, presetPalette: ColorPalette) => {
    const existing = customPalettePresets.find(
      (preset) => preset.name.toLowerCase() === name.toLowerCase(),
    );
    if (existing) {
      setCustomPalettePresets((prev) =>
        prev.map((preset) =>
          preset.id === existing.id ? { ...preset, name, palette: { ...presetPalette } } : preset,
        ),
      );
      showToast(`Updated color preset "${name}".`);
      return;
    }
    setCustomPalettePresets((prev) => [
      ...prev,
      { id: generateId('palette'), name, palette: { ...presetPalette } },
    ]);
    showToast(`Saved color preset "${name}".`);
  };

  const handleDeletePalettePreset = (id: string) => {
    const preset = customPalettePresets.find((item) => item.id === id);
    setCustomPalettePresets((prev) => prev.filter((item) => item.id !== id));
    if (preset) showToast(`Deleted color preset "${preset.name}".`);
  };

  const handleAddBrand = (brand: string) => {
    const trimmed = brand.trim();
    if (!trimmed) return;
    setBrands((prev) =>
      prev.some((b) => b.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
  };

  const handleRemoveBrand = (brand: string) => {
    setBrands((prev) => prev.filter((item) => item.toLowerCase() !== brand.toLowerCase()));
  };

  const handleAddMaterial = (material: string) => {
    const trimmed = material.trim();
    if (!trimmed) return;
    setMaterials((prev) =>
      prev.some((m) => m.toLowerCase() === trimmed.toLowerCase()) ? prev : [...prev, trimmed],
    );
    setMaterialPrintDefaults((prev) => (
      prev[trimmed] ? prev : { ...prev, [trimmed]: { ...DEFAULT_MATERIAL_PRINT_DEFAULTS } }
    ));
  };

  const handleRemoveMaterial = (material: string) => {
    setMaterials((prev) => prev.filter((item) => item.toLowerCase() !== material.toLowerCase()));
    setMaterialPrintDefaults((prev) => {
      const next = { ...prev };
      delete next[material];
      return next;
    });
  };

  const handleChangeMaterialPrintDefaults = (
    material: string,
    defaults: MaterialPrintDefaults,
  ) => {
    setMaterialPrintDefaults((prev) => ({ ...prev, [material]: defaults }));
  };

  const handleAddFinish = (finish: string) => {
    const trimmed = finish.trim();
    if (!trimmed) return;
    setFinishes((prev) =>
      prev.some((item) => item.toLowerCase() === trimmed.toLowerCase())
        ? prev
        : [...prev, trimmed],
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
    const prevDefaultLocation = defaultLocation;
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
    if (defaultLocation.toLowerCase() === targetKey) {
      setDefaultLocation(prevLocations.find((item) => item.toLowerCase() !== targetKey) ?? 'Shelf');
    }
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
          setDefaultLocation(prevDefaultLocation);
        },
      },
    );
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
    const colorCount = new Set(spools.map(getColorGroupKey)).size;
    const totalGrams = spools.reduce((acc, s) => acc + s.weightGrams, 0);
    const lowStockCount = spools.filter((s) => isLowStock(s, lowStockThreshold)).length;
    const wishlistCount = spools.filter(
      (s) => isLowStock(s, lowStockThreshold) || s.onWishlist,
    ).length;
    return {
      totalSpools,
      colorCount,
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

  const groupedSpools = useMemo(() => {
    const groups = new Map<string, Spool[]>();
    filteredSpools.forEach((spool) => {
      const key = getColorGroupKey(spool);
      const group = groups.get(key);
      if (group) group.push(spool);
      else groups.set(key, [spool]);
    });
    return [...groups.entries()].map(([key, items]) => ({ key, items }));
  }, [filteredSpools]);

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

  const handleToggleIgnoreLowStock = (id: string) => {
    const target = spools.find((spool) => spool.id === id);
    if (!target) return;
    const ignoreLowStock = !target.ignoreLowStock;
    setSpools((prev) =>
      prev.map((spool) =>
        spool.id === id
          ? { ...spool, ignoreLowStock, updatedAt: new Date().toISOString() }
          : spool,
      ),
    );
    showToast(
      ignoreLowStock
        ? `${target.colorName} ignored from low-stock alerts, count, and low wishlist.`
        : `${target.colorName} included in low-stock alerts and wishlist again.`,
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
    let savedSpoolId = existingId;
    const boundUids = [
      ...(data.rfidUids ?? []),
      ...(data.rfidUid ? [data.rfidUid] : []),
    ]
      .map((uid) => uid.trim().toUpperCase())
      .filter(Boolean)
      .filter((uid, index, all) => all.indexOf(uid) === index);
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
      savedSpoolId = newSpool.id;
      setSpools((prev) => [newSpool, ...prev]);
      showToast(`Added ${data.brand} ${data.material} (${data.colorName}).`);
    }
    if (savedSpoolId) {
      setUidBindings((prev) => {
        const next = prev.filter((binding) =>
          binding.spoolId !== savedSpoolId &&
          !boundUids.includes(binding.uid.toUpperCase()),
        );
        for (const uid of boundUids) {
          next.unshift({
            uid,
            presetId: `custom-${uid}`,
            spoolId: savedSpoolId,
            brand: data.brand,
            material: data.material,
            colorName: data.colorName,
            colorHex: data.colorHex,
            boundAt: now,
          });
        }
        return next;
      });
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
    photoDataUrl?: string,
    printerId?: string,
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
      totalDeducted += actualUsed;
      logItems.push({
        spoolId: spool.id,
        label: `${spool.colorName} (${spool.material})`,
        gramsUsed: actualUsed,
        costUsed:
          spool.price !== undefined && spool.capacityGrams > 0
            ? spool.price * actualUsed / spool.capacityGrams
            : undefined,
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
      printerId,
      printerName: printers.find((printer) => printer.id === printerId)?.name,
      photoDataUrl,
      items: logItems,
      totalGrams: totalDeducted,
      totalCost: logItems.reduce((sum, item) => sum + (item.costUsed ?? 0), 0),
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

  const handleAddPrinter = (printer: PrinterRecord) => {
    setPrinters((prev) => [...prev, printer]);
    showToast(`Added ${printer.name}.`);
  };

  const handleDeletePrinter = (printerId: string) => {
    const printer = printers.find((item) => item.id === printerId);
    if (!printer) return;
    setPrinters((prev) => prev.filter((item) => item.id !== printerId));
    showToast(`Removed ${printer.name}.`);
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
      rfidUids: [uid],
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

    const lines = ['My FilamentVault Wishlist'];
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
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      locations,
      brands,
      materials,
      materialPrintDefaults,
      customPalettePresets,
      defaultLocation,
      finishes,
      lowStockThreshold,
      printers,
      spools,
      printLogs,
      uidBindings,
      theme,
      palette,
      notificationsEnabled,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `filamentvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('Backup exported.');
  };

  const handleImportJson = async (file: File) => {
    try {
      const backup = parseVaultBackup(JSON.parse(await file.text()) as unknown);
      setSpools(backup.spools);
      setLocations(backup.locations);
      setBrands(backup.brands);
      setMaterials(backup.materials);
      setPrinters(backup.printers);
      setPrintLogs(backup.printLogs);
      setUidBindings(backup.uidBindings);
      setLowStockThreshold(
        Math.max(50, Math.min(500, Math.round(backup.lowStockThreshold ?? LOW_STOCK_THRESHOLD_G))),
      );
      setFinishes(backup.finishes ?? DEFAULT_FINISHES);
      const importedDefaultLocation = backup.locations.find(
        (location) => location.toLowerCase() === backup.defaultLocation?.toLowerCase(),
      ) ?? backup.locations[0] ?? 'Shelf';
      setDefaultLocation(importedDefaultLocation);
      const importedDefaults = { ...(backup.materialPrintDefaults ?? {}) };
      backup.materials.forEach((material) => {
        if (!importedDefaults[material]) {
          importedDefaults[material] = { ...DEFAULT_MATERIAL_PRINT_DEFAULTS };
        }
      });
      setMaterialPrintDefaults(importedDefaults);
      setCustomPalettePresets(backup.customPalettePresets ?? []);
      if (backup.theme) setTheme(backup.theme);
      if (backup.palette) setPalette(backup.palette);
      if (backup.notificationsEnabled !== undefined) {
        setNotificationsEnabled(backup.notificationsEnabled);
        saveNotificationsEnabled(backup.notificationsEnabled);
      }
      setLocationFilter('All');
      setMaterialFilter('All');
      showToast('Backup imported successfully.');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The selected file could not be imported.';
      showToast(`Import failed: ${message}`);
    }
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
    const latestMaterials = loadMaterials();
    setBrands(loadBrands());
    setMaterials(latestMaterials);
    setMaterialPrintDefaults(loadMaterialPrintDefaults(latestMaterials));
    setEditingSpool(null);
    setPrefillDraft(null);
    pushNavigationState({ addModalOpen: true });
  };

  const openAddSpoolForColor = (spool: Spool) => {
    setEditingSpool(null);
    setPrefillDraft({
      brand: spool.brand,
      material: spool.material,
      materialCategory: spool.materialCategory,
      colorName: spool.colorName,
      colorHex: spool.colorHex,
      secondaryColorHex: spool.secondaryColorHex,
      tertiaryColorHex: spool.tertiaryColorHex,
      colorMode: spool.colorMode,
      transparencyPercent: spool.transparencyPercent,
      filamentLook: spool.filamentLook,
      glitterColorHex: spool.glitterColorHex,
      finish: spool.finish,
      weightGrams: spool.capacityGrams,
      capacityGrams: spool.capacityGrams,
      location: defaultLocation,
      nozzleTempC: spool.nozzleTempC,
      bedTempC: spool.bedTempC,
      onWishlist: spool.onWishlist,
      price: spool.price,
    });
    pushNavigationState({ addModalOpen: true });
  };

  const openEditSpool = (spool: Spool) => {
    setPrefillDraft(null);
    setEditingSpool(spool);
    pushNavigationState({ addModalOpen: true });
  };

  const openAnycubicPrefill = (prefill: DraftSpoolPrefill) => {
    setEditingSpool(null);
    setPrefillDraft(prefill);
    navigateTo('inventory');
    setLocationFilter('All');
    setMaterialFilter('All');
    pushNavigationState({ addModalOpen: true });
  };

  const slideAnimationClass =
    slideDir === 'right'
      ? 'animate-slide-from-right'
      : slideDir === 'left'
        ? 'animate-slide-from-left'
        : '';

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-[var(--vault-canvas)] text-[var(--vault-ink)] transition-colors duration-150">
      {/* Main Content */}
      <main
        onTouchStart={handlePageTouchStart}
        onTouchEnd={handlePageTouchEnd}
        className="mx-auto w-full max-w-5xl flex-1 scroll-pb-[280px] px-4 pt-[calc(env(safe-area-inset-top)+32px)] sm:scroll-pb-64 sm:px-6 sm:pt-[calc(env(safe-area-inset-top)+40px)]"
      >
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
                          {stats.colorCount}
                        </span>
                        <span className="ml-1 text-[var(--vault-band-sub)]">colors</span>
                      </div>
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

              {/* Colors group their individual physical spools */}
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
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    {groupedSpools.map(({ key, items }) => {
                      const representative = items[0];
                      const remainingGrams = items.reduce((sum, item) => sum + item.weightGrams, 0);
                      const expanded = expandedColorGroups[key] ?? false;
                      return (
                        <article key={key} className="overflow-hidden rounded-xl border border-[var(--vault-border)] bg-[var(--vault-surface)] px-3.5 shadow-sm">
                          <div className="flex items-center gap-2 border-b border-[var(--vault-border)] py-2.5">
                            <button
                              type="button"
                              aria-expanded={expanded}
                              aria-label={`${expanded ? 'Collapse' : 'Expand'} ${representative.colorName} spools`}
                              onClick={() => setExpandedColorGroups((prev) => ({ ...prev, [key]: !expanded }))}
                              className={`flex min-w-0 flex-1 items-center gap-3 rounded-lg py-1 text-left ${FOCUS_RING}`}
                            >
                              <FilamentSpoolGraphic
                                colorHex={representative.colorHex}
                                secondaryColorHex={representative.secondaryColorHex}
                                tertiaryColorHex={representative.tertiaryColorHex}
                                colorMode={representative.colorMode}
                                transparencyPercent={representative.transparencyPercent}
                                filamentLook={representative.filamentLook}
                                glitterColorHex={representative.glitterColorHex}
                                finish={representative.finish}
                                variant="swatch"
                                className="h-9 w-9 shrink-0"
                              />
                              <div className="min-w-0 flex-1">
                                <h3 className="truncate text-sm font-semibold text-[var(--vault-ink)]">{representative.colorName}</h3>
                                <p className="truncate text-[11px] text-[var(--vault-secondary)]">
                                  {representative.brand} · {representative.material} · {items.length} spool{items.length === 1 ? '' : 's'}
                                </p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                <span className="font-mono text-xs font-semibold tabular-nums text-[var(--vault-ink)]">{remainingGrams}g</span>
                                <ChevronDown className={`h-4 w-4 text-[var(--vault-muted)] transition-transform ${expanded ? 'rotate-180' : ''}`} />
                              </div>
                            </button>
                            <button
                              type="button"
                              onClick={() => openAddSpoolForColor(representative)}
                              aria-label={`Add spool of ${representative.colorName}`}
                              className={`inline-flex h-9 shrink-0 items-center gap-1 rounded-lg px-2 text-[11px] font-semibold text-[var(--vault-highlight-text)] hover:bg-[var(--vault-accent-soft)] ${FOCUS_RING}`}
                            >
                              <Plus className="h-3 w-3" /> Add
                            </button>
                          </div>
                          {expanded && items.map((spool) => (
                            <div key={spool.id} className="border-b border-[var(--vault-border)] last:border-b-0">
                              <SpoolCard
                                spool={spool}
                                lowStockThreshold={lowStockThreshold}
                                onToggleWishlist={handleToggleWishlist}
                                onToggleIgnoreLowStock={handleToggleIgnoreLowStock}
                                onAdjustWeight={handleAdjustWeight}
                                onSetExactWeight={handleSetExactWeight}
                                onEdit={openEditSpool}
                                onDelete={handleDeleteSpool}
                              />
                            </div>
                          ))}
                        </article>
                      );
                    })}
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
                        <div className="shrink-0 text-right font-mono text-xs font-semibold tabular-nums text-[var(--vault-danger)]">
                          <span>-{entry.totalGrams}g</span>
                          {(entry.totalCost ?? 0) > 0 && <span className="ml-1.5">· -${entry.totalCost?.toFixed(2)}</span>}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          ) : currentView === 'printers' ? (
            <PrintersView
              printers={printers}
              printLogs={printLogs}
              onAddPrinter={handleAddPrinter}
              onDeletePrinter={handleDeletePrinter}
              onOpenLogPrint={() => pushNavigationState({ logPrintOpen: true })}
            />
          ) : currentView === 'account' ? (
            <AccountView
              theme={theme}
              palette={palette}
              customPalettePresets={customPalettePresets}
              spools={spools}
              locations={locations}
              brands={brands}
              materials={materials}
              materialPrintDefaults={materialPrintDefaults}
              defaultLocation={defaultLocation}
              lowStockThreshold={lowStockThreshold}
              notificationsEnabled={notificationsEnabled}
              onToggleTheme={toggleTheme}
              onChangePalette={setPalette}
              onCopyPalette={handleCopyPalette}
              onSavePalettePreset={handleSavePalettePreset}
              onDeletePalettePreset={handleDeletePalettePreset}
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
              onRemoveBrand={(b) => {
                handleRemoveBrand(b);
                showToast(`Removed brand "${b}" from available brands.`);
              }}
              onAddMaterial={(m) => {
                handleAddMaterial(m);
                showToast(`Added material "${m}".`);
              }}
              onRemoveMaterial={(m) => {
                handleRemoveMaterial(m);
                showToast(`Removed material "${m}" from available materials.`);
              }}
              onChangeMaterialPrintDefaults={handleChangeMaterialPrintDefaults}
              onChangeDefaultLocation={setDefaultLocation}
              onChangeLowStockThreshold={(val) => {
                setLowStockThreshold(val);
                showToast(`Low-stock threshold set to ${val}g.`);
              }}
              onOpenNfc={() => {
                setNfcMode('tool');
                pushNavigationState({ nfcOpen: true });
              }}
              onToggleNotifications={() => {
                void handleToggleNotifications();
              }}
              onExportJson={handleExportJson}
              onImportJson={(file) => {
                void handleImportJson(file);
              }}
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

      {/* Inventory floating actions */}
      {currentView === 'inventory' && (
        <div className="fixed bottom-24 left-4 right-4 z-30 flex flex-row items-end justify-end gap-2 sm:left-auto sm:right-6 sm:gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNfcMode('find');
              pushNavigationState({ nfcOpen: true });
            }}
            className={`animate-fab-slide-in inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--vault-fab-top)] px-4 text-sm font-semibold text-[var(--vault-fab-top-ink)] shadow-lg transition-colors hover:bg-[var(--vault-fab-top-hover)] active:scale-[0.98] ${FOCUS_RING}`}
          >
            <Nfc className="h-5 w-5" strokeWidth={2.5} />
            <span>Find spool</span>
          </button>

          <button
            type="button"
            onClick={openAddManual}
            className={`animate-fab-slide-in inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--vault-fab-bottom)] px-4 text-sm font-semibold text-[var(--vault-fab-bottom-ink)] shadow-lg transition-colors hover:bg-[var(--vault-fab-bottom-hover)] active:scale-[0.98] ${FOCUS_RING}`}
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            <span>Add spool</span>
          </button>
        </div>
      )}

      {currentView === 'printers' && (
        <div className="fixed bottom-24 left-4 right-4 z-30 flex flex-row items-end justify-end sm:left-auto sm:right-6">
          <button
            type="button"
            onClick={() => pushNavigationState({ logPrintOpen: true })}
            className={`animate-fab-slide-in inline-flex h-14 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[var(--vault-highlight)] px-4 text-sm font-semibold text-[var(--vault-highlight-ink)] shadow-lg transition-colors hover:bg-[var(--vault-highlight-hover)] active:scale-[0.98] ${FOCUS_RING}`}
          >
            <Plus className="h-5 w-5" strokeWidth={2.5} />
            <span>Log print</span>
          </button>
        </div>
      )}

      {/* Pill Bottom Navigation */}
      <BottomPillNav
        activeTab={navTab}
        wishlistCount={stats.wishlistCount}
        onChangeTab={(tab) => navigateTo(tab)}
      />

      {/* Modals */}
      <AddSpoolModal
        open={addModalOpen}
        brands={brands}
        materials={materials}
        materialPrintDefaults={materialPrintDefaults}
        finishes={finishes}
        locations={locations}
        defaultLocation={defaultLocation}
        editingSpool={editingSpool}
        prefill={prefillDraft}
        spools={spools}
        uidBindings={uidBindings}
        onAddBrand={handleAddBrand}
        onAddMaterial={handleAddMaterial}
        onAddFinish={handleAddFinish}
        onAddLocation={handleAddLocation}
        onClose={() => {
          closeNavigationOverlay('addModalOpen');
        }}
        onSave={handleSaveSpool}
      />

      <LogPrintModal
        open={logPrintOpen}
        spools={spools}
        printers={printers}
        lowStockThreshold={lowStockThreshold}
        onClose={() => closeNavigationOverlay('logPrintOpen')}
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
        onClose={() => closeNavigationOverlay('nfcOpen')}
        onOpenPrefill={openAnycubicPrefill}
        onBindUid={handleBindUid}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
