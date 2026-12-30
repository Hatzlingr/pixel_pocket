export type TransactionType = 'expense' | 'income' | 'transfer';
export type CategoryType = 'expense' | 'income';
export type ThemeMode = 'dark_rpg' | 'retro_cream';

export interface Wallet {
  id: string;
  name: string;
  initialBalance: number; // integer IDR
  iconKey: string;
  colorHex: string;
  isArchived: boolean;
  sortOrder: number;
  createdAt: number; // epoch ms
}

export interface Category {
  id: string;
  name: string;
  type: CategoryType;
  iconKey: string;
  colorHex: string;
  isArchived: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number; // positive integer IDR
  adminFee: number; // >= 0 integer IDR (only meaningful when type === 'transfer')
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  note: string | null;
  occurredAt: number; // epoch ms
  createdAt: number;
  updatedAt: number;
}

export interface AppSettings {
  themeMode: ThemeMode;
  cycleStartDay: number; // 1..31
  hideBalances: boolean;
  gamificationEnabled: boolean;
  sfxEnabled: boolean;
  hapticsEnabled: boolean;
  lastWalletId: string | null;
  lastExpenseCategoryId: string | null;
  lastIncomeCategoryId: string | null;
  initialBalanceBannerDismissed: boolean;
}
