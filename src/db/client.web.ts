import { validateTransactionInput } from '../domain/accounting';
import { BACKUP_SCHEMA_VERSION, BackupPayload } from '../domain/backup';
import { MAX_AMOUNT_VALUE } from '../domain/format';
import { AppSettings, Category, Transaction, Wallet } from '../domain/types';
import {
  AppSnapshot,
  CreateCategoryInput,
  CreateWalletInput,
  DatabaseRepository,
  SaveTransactionInput,
  UpdateCategoryInput,
  UpdateWalletInput,
} from './repository';
import { DEFAULT_SETTINGS } from './seed';

const STORAGE_KEY = 'pixel_pocket_web_preview_v1';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function createInitialSnapshot(): AppSnapshot {
  const now = Date.now();
  return {
    wallets: [
      { id: 'wallet_tunai', name: 'Tunai', initialBalance: 0, iconKey: 'coin', colorHex: '#FFD166', isArchived: false, sortOrder: 0, createdAt: now },
      { id: 'wallet_bank', name: 'Bank', initialBalance: 0, iconKey: 'bank', colorHex: '#63B3ED', isArchived: false, sortOrder: 1, createdAt: now },
      { id: 'wallet_ewallet', name: 'E-Wallet', initialBalance: 0, iconKey: 'wallet', colorHex: '#4CC97A', isArchived: false, sortOrder: 2, createdAt: now },
    ],
    categories: [
      { id: 'cat_exp_makan', name: 'Makan', type: 'expense', iconKey: 'coffee', colorHex: '#E6485A', isArchived: false, sortOrder: 0, createdAt: now },
      { id: 'cat_exp_transport', name: 'Transport', type: 'expense', iconKey: 'car', colorHex: '#63B3ED', isArchived: false, sortOrder: 1, createdAt: now },
      { id: 'cat_exp_belanja', name: 'Belanja', type: 'expense', iconKey: 'cart', colorHex: '#FFD166', isArchived: false, sortOrder: 2, createdAt: now },
      { id: 'cat_exp_jajan', name: 'Jajan', type: 'expense', iconKey: 'gift', colorHex: '#F472B6', isArchived: false, sortOrder: 3, createdAt: now },
      { id: 'cat_exp_tagihan', name: 'Tagihan', type: 'expense', iconKey: 'zap', colorHex: '#FB923C', isArchived: false, sortOrder: 4, createdAt: now },
      { id: 'cat_exp_lainnya', name: 'Lainnya', type: 'expense', iconKey: 'box', colorHex: '#9C8EBA', isArchived: false, sortOrder: 5, createdAt: now },
      { id: 'cat_inc_gaji', name: 'Gaji', type: 'income', iconKey: 'coin', colorHex: '#4CC97A', isArchived: false, sortOrder: 0, createdAt: now },
      { id: 'cat_inc_bonus', name: 'Bonus', type: 'income', iconKey: 'trophy', colorHex: '#FFD166', isArchived: false, sortOrder: 1, createdAt: now },
      { id: 'cat_inc_lainnya', name: 'Lainnya', type: 'income', iconKey: 'box', colorHex: '#63B3ED', isArchived: false, sortOrder: 2, createdAt: now },
    ],
    transactions: [],
    settings: { ...DEFAULT_SETTINGS },
  };
}

function loadState(): AppSnapshot {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      return JSON.parse(raw) as AppSnapshot;
    }
  } catch {
    // Fallback to fresh seed if browser storage is unavailable
  }
  const fresh = createInitialSnapshot();
  persistState(fresh);
  return fresh;
}

function persistState(state: AppSnapshot): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage quota errors in preview mode
  }
}

let cachedRepo: DatabaseRepository | null = null;

// Web preview repository backed by browser localStorage (Android/iOS uses native expo-sqlite in client.ts)
export function getDatabaseRepository(): DatabaseRepository {
  if (cachedRepo) return cachedRepo;

  let state = loadState();

  const sortWallets = (list: Wallet[]) =>
    [...list].sort((a, b) => Number(a.isArchived) - Number(b.isArchived) || a.sortOrder - b.sortOrder);

  const sortCategories = (list: Category[]) =>
    [...list].sort(
      (a, b) =>
        a.type.localeCompare(b.type) ||
        Number(a.isArchived) - Number(b.isArchived) ||
        a.sortOrder - b.sortOrder,
    );

  const sortTransactions = (list: Transaction[]) =>
    [...list].sort((a, b) => b.occurredAt - a.occurredAt || b.createdAt - a.createdAt);

  const save = () => {
    state = {
      wallets: sortWallets(state.wallets),
      categories: sortCategories(state.categories),
      transactions: sortTransactions(state.transactions),
      settings: { ...state.settings },
    };
    persistState(state);
  };

  cachedRepo = {
    getSnapshot(): AppSnapshot {
      return {
        wallets: [...state.wallets],
        categories: [...state.categories],
        transactions: [...state.transactions],
        settings: { ...state.settings },
      };
    },
    getSettings(): AppSettings {
      return { ...state.settings };
    },
    updateSettings(patch: Partial<AppSettings>): AppSettings {
      state.settings = { ...state.settings, ...patch };
      save();
      return { ...state.settings };
    },
    listWallets(): Wallet[] {
      return [...state.wallets];
    },
    createWallet(input: CreateWalletInput): Wallet {
      const name = input.name.trim();
      if (!name) throw new Error('Nama dompet tidak boleh kosong.');
      const initialBalance = Math.trunc(input.initialBalance ?? 0);
      if (!Number.isSafeInteger(initialBalance) || Math.abs(initialBalance) > MAX_AMOUNT_VALUE) {
        throw new Error('Saldo awal melebihi batas maksimum.');
      }
      const maxOrder = state.wallets.reduce((m, w) => Math.max(m, w.sortOrder), -1);
      const wallet: Wallet = {
        id: generateId('wallet'),
        name,
        initialBalance,
        iconKey: input.iconKey,
        colorHex: input.colorHex,
        isArchived: false,
        sortOrder: maxOrder + 1,
        createdAt: Date.now(),
      };
      state.wallets.push(wallet);
      save();
      return wallet;
    },
    updateWallet(id: string, patch: UpdateWalletInput): void {
      const w = state.wallets.find((x) => x.id === id);
      if (!w) throw new Error('Dompet tidak ditemukan.');
      const name = patch.name !== undefined ? patch.name.trim() : w.name;
      if (!name) throw new Error('Nama dompet tidak boleh kosong.');
      const initialBalance =
        patch.initialBalance !== undefined ? Math.trunc(patch.initialBalance) : w.initialBalance;
      if (!Number.isSafeInteger(initialBalance) || Math.abs(initialBalance) > MAX_AMOUNT_VALUE) {
        throw new Error('Saldo awal melebihi batas maksimum.');
      }
      w.name = name;
      w.initialBalance = initialBalance;
      if (patch.iconKey !== undefined) w.iconKey = patch.iconKey;
      if (patch.colorHex !== undefined) w.colorHex = patch.colorHex;
      save();
    },
    archiveWallet(id: string): void {
      const remaining = state.wallets.filter((w) => !w.isArchived && w.id !== id);
      if (remaining.length < 1) throw new Error('Minimal 1 dompet harus tetap aktif.');
      const target = state.wallets.find((w) => w.id === id);
      if (target) target.isArchived = true;
      if (state.settings.lastWalletId === id) {
        state.settings.lastWalletId = remaining[0]?.id ?? null;
      }
      save();
    },
    unarchiveWallet(id: string): void {
      const target = state.wallets.find((w) => w.id === id);
      if (target) target.isArchived = false;
      save();
    },
    listCategories(): Category[] {
      return [...state.categories];
    },
    createCategory(input: CreateCategoryInput): Category {
      const name = input.name.trim();
      if (!name) throw new Error('Nama kategori tidak boleh kosong.');
      const maxOrder = state.categories
        .filter((c) => c.type === input.type)
        .reduce((m, c) => Math.max(m, c.sortOrder), -1);
      const cat: Category = {
        id: generateId('cat'),
        name,
        type: input.type,
        iconKey: input.iconKey,
        colorHex: input.colorHex,
        isArchived: false,
        sortOrder: maxOrder + 1,
        createdAt: Date.now(),
      };
      state.categories.push(cat);
      save();
      return cat;
    },
    updateCategory(id: string, patch: UpdateCategoryInput): void {
      const c = state.categories.find((x) => x.id === id);
      if (!c) throw new Error('Kategori tidak ditemukan.');
      const name = patch.name !== undefined ? patch.name.trim() : c.name;
      if (!name) throw new Error('Nama kategori tidak boleh kosong.');
      c.name = name;
      if (patch.iconKey !== undefined) c.iconKey = patch.iconKey;
      if (patch.colorHex !== undefined) c.colorHex = patch.colorHex;
      save();
    },
    archiveCategory(id: string): void {
      const target = state.categories.find((c) => c.id === id);
      if (!target) return;
      const remaining = state.categories.filter((c) => c.type === target.type && !c.isArchived && c.id !== id);
      if (remaining.length < 1) throw new Error('Minimal 1 kategori aktif harus tersisa untuk tipe ini.');
      target.isArchived = true;
      if (target.type === 'expense' && state.settings.lastExpenseCategoryId === id) {
        state.settings.lastExpenseCategoryId = remaining[0]?.id ?? null;
      } else if (target.type === 'income' && state.settings.lastIncomeCategoryId === id) {
        state.settings.lastIncomeCategoryId = remaining[0]?.id ?? null;
      }
      save();
    },
    unarchiveCategory(id: string): void {
      const target = state.categories.find((c) => c.id === id);
      if (target) target.isArchived = false;
      save();
    },
    listTransactions(): Transaction[] {
      return [...state.transactions];
    },
    createTransaction(input: SaveTransactionInput): Transaction {
      const adminFee = input.type === 'transfer' ? input.adminFee : 0;
      const toWalletId = input.type === 'transfer' ? input.toWalletId : null;
      const categoryId = input.type === 'transfer' ? null : input.categoryId;
      const validation = validateTransactionInput({
        type: input.type,
        amount: input.amount,
        adminFee,
        walletId: input.walletId,
        toWalletId,
        categoryId,
      });
      if (!validation.valid) throw new Error(validation.error);
      if (input.type !== 'transfer' && categoryId) {
        const cat = state.categories.find((c) => c.id === categoryId);
        if (!cat || cat.type !== input.type) throw new Error('Kategori tidak sesuai dengan tipe transaksi.');
      }
      const now = Date.now();
      const tx: Transaction = {
        id: generateId('tx'),
        type: input.type,
        amount: input.amount,
        adminFee,
        walletId: input.walletId,
        toWalletId,
        categoryId,
        note: input.note?.trim() ? input.note.trim() : null,
        occurredAt: input.occurredAt,
        createdAt: now,
        updatedAt: now,
      };
      state.transactions.push(tx);
      state.settings.lastWalletId = tx.walletId;
      if (tx.type === 'expense' && tx.categoryId) state.settings.lastExpenseCategoryId = tx.categoryId;
      if (tx.type === 'income' && tx.categoryId) state.settings.lastIncomeCategoryId = tx.categoryId;
      save();
      return tx;
    },
    updateTransaction(id: string, input: SaveTransactionInput): void {
      const tx = state.transactions.find((t) => t.id === id);
      if (!tx) return;
      const adminFee = input.type === 'transfer' ? input.adminFee : 0;
      const toWalletId = input.type === 'transfer' ? input.toWalletId : null;
      const categoryId = input.type === 'transfer' ? null : input.categoryId;
      const validation = validateTransactionInput({
        type: input.type,
        amount: input.amount,
        adminFee,
        walletId: input.walletId,
        toWalletId,
        categoryId,
      });
      if (!validation.valid) throw new Error(validation.error);
      if (input.type !== 'transfer' && categoryId) {
        const cat = state.categories.find((c) => c.id === categoryId);
        if (!cat || cat.type !== input.type) throw new Error('Kategori tidak sesuai dengan tipe transaksi.');
      }
      tx.type = input.type;
      tx.amount = input.amount;
      tx.adminFee = adminFee;
      tx.walletId = input.walletId;
      tx.toWalletId = toWalletId;
      tx.categoryId = categoryId;
      tx.note = input.note?.trim() ? input.note.trim() : null;
      tx.occurredAt = input.occurredAt;
      tx.updatedAt = Date.now();
      save();
    },
    deleteTransaction(id: string): void {
      state.transactions = state.transactions.filter((t) => t.id !== id);
      save();
    },
    exportBackupPayload(now: number = Date.now()): BackupPayload {
      return {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: now,
        wallets: [...state.wallets],
        categories: [...state.categories],
        transactions: [...state.transactions],
        settings: { ...state.settings },
      };
    },
    restoreBackupPayload(payload: BackupPayload): void {
      state = {
        wallets: [...payload.wallets],
        categories: [...payload.categories],
        transactions: [...payload.transactions],
        settings: { ...payload.settings },
      };
      save();
    },
  };

  return cachedRepo;
}
