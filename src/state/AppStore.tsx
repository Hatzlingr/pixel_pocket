import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { PopupData } from '../components/PixelPopup';
import { getDatabaseRepository } from '../db/client';
import { AppSnapshot, DatabaseRepository } from '../db/repository';
import { calculateActiveTotalBalance, calculateWalletBalances } from '../domain/accounting';
import { getPalette, PixelPalette } from '../theme/palettes';

export interface HistoryDrilldownFilter {
  categoryId: string | null;
  startMs: number | null;
  endMs: number | null;
  label: string | null;
}

interface AppStoreValue {
  repo: DatabaseRepository;
  snapshot: AppSnapshot;
  walletBalances: Map<string, number>;
  activeTotalBalance: number;
  palette: PixelPalette;
  refresh: () => void;
  drilldown: HistoryDrilldownFilter | null;
  setDrilldown: (filter: HistoryDrilldownFilter | null) => void;
  popup: PopupData | null;
  showPopup: (data: PopupData) => void;
  dismissPopup: () => void;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

export function AppStoreProvider({ children }: { children: React.ReactNode }) {
  const repo = useMemo(() => getDatabaseRepository(), []);
  const [snapshot, setSnapshot] = useState<AppSnapshot>(() => repo.getSnapshot());
  const [drilldown, setDrilldown] = useState<HistoryDrilldownFilter | null>(null);
  const [popup, setPopup] = useState<PopupData | null>(null);

  const refresh = useCallback(() => {
    setSnapshot(repo.getSnapshot());
  }, [repo]);

  const showPopup = useCallback((data: PopupData) => {
    setPopup(data);
  }, []);

  const dismissPopup = useCallback(() => {
    setPopup(null);
  }, []);

  const walletBalances = useMemo(
    () => calculateWalletBalances(snapshot.wallets, snapshot.transactions),
    [snapshot.wallets, snapshot.transactions],
  );

  const activeTotalBalance = useMemo(
    () => calculateActiveTotalBalance(snapshot.wallets, walletBalances),
    [snapshot.wallets, walletBalances],
  );

  const palette = useMemo(
    () => getPalette(snapshot.settings.themeMode),
    [snapshot.settings.themeMode],
  );

  const value = useMemo<AppStoreValue>(
    () => ({
      repo,
      snapshot,
      walletBalances,
      activeTotalBalance,
      palette,
      refresh,
      drilldown,
      setDrilldown,
      popup,
      showPopup,
      dismissPopup,
    }),
    [
      repo,
      snapshot,
      walletBalances,
      activeTotalBalance,
      palette,
      refresh,
      drilldown,
      popup,
      showPopup,
      dismissPopup,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
