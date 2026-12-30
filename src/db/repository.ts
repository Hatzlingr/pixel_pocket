import { validateTransactionInput } from '../domain/accounting';
import { BACKUP_SCHEMA_VERSION, BackupPayload } from '../domain/backup';
import { MAX_AMOUNT_VALUE } from '../domain/format';
import {
  AppSettings,
  Category,
  CategoryType,
  ThemeMode,
  Transaction,
  TransactionType,
  Wallet,
} from '../domain/types';
import { SqlExecutor } from './executor';
import { DEFAULT_SETTINGS, serializeSettingsEntries } from './seed';

interface WalletRow {
  id: string;
  name: string;
  initial_balance: number;
  icon_key: string;
  color_hex: string;
  is_archived: number;
  sort_order: number;
  created_at: number;
}

interface CategoryRow {
  id: string;
  name: string;
  type: CategoryType;
  icon_key: string;
  color_hex: string;
  is_archived: number;
  sort_order: number;
  created_at: number;
}

interface TransactionRow {
  id: string;
  type: TransactionType;
  amount: number;
  admin_fee: number;
  wallet_id: string;
  to_wallet_id: string | null;
  category_id: string | null;
  note: string | null;
  occurred_at: number;
  created_at: number;
  updated_at: number;
}

export interface CreateWalletInput {
  name: string;
  initialBalance?: number;
  iconKey: string;
  colorHex: string;
}

export interface UpdateWalletInput {
  name?: string;
  initialBalance?: number;
  iconKey?: string;
  colorHex?: string;
}

export interface CreateCategoryInput {
  name: string;
  type: CategoryType;
  iconKey: string;
  colorHex: string;
}

export interface UpdateCategoryInput {
  name?: string;
  iconKey?: string;
  colorHex?: string;
}

export interface SaveTransactionInput {
  type: TransactionType;
  amount: number;
  adminFee: number;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
  note: string | null;
  occurredAt: number;
}

export interface AppSnapshot {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  settings: AppSettings;
}

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function mapWallet(row: WalletRow): Wallet {
  return {
    id: row.id,
    name: row.name,
    initialBalance: row.initial_balance,
    iconKey: row.icon_key,
    colorHex: row.color_hex,
    isArchived: row.is_archived === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function mapCategory(row: CategoryRow): Category {
  return {
    id: row.id,
    name: row.name,
    type: row.type,
    iconKey: row.icon_key,
    colorHex: row.color_hex,
    isArchived: row.is_archived === 1,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
  };
}

function mapTransaction(row: TransactionRow): Transaction {
  return {
    id: row.id,
    type: row.type,
    amount: row.amount,
    adminFee: row.admin_fee,
    walletId: row.wallet_id,
    toWalletId: row.to_wallet_id,
    categoryId: row.category_id,
    note: row.note,
    occurredAt: row.occurred_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function createDatabaseRepository(db: SqlExecutor) {
  function getSettings(): AppSettings {
    const rows = db.getAllSync<{ key: string; value: string }>('SELECT key, value FROM app_settings;');
    const map = new Map(rows.map((r) => [r.key, r.value]));

    const cycleDay = Number(map.get('cycleStartDay') ?? DEFAULT_SETTINGS.cycleStartDay);
    const themeRaw = map.get('themeMode');
    const themeMode: ThemeMode = themeRaw === 'retro_cream' ? 'retro_cream' : 'dark_rpg';

    return {
      themeMode,
      cycleStartDay: Number.isInteger(cycleDay) ? Math.min(28, Math.max(1, cycleDay)) : 1,
      hideBalances: map.get('hideBalances') === '1',
      gamificationEnabled: (map.get('gamificationEnabled') ?? '1') === '1',
      sfxEnabled: (map.get('sfxEnabled') ?? '1') === '1',
      hapticsEnabled: (map.get('hapticsEnabled') ?? '1') === '1',
      lastWalletId: map.get('lastWalletId') || null,
      lastExpenseCategoryId: map.get('lastExpenseCategoryId') || null,
      lastIncomeCategoryId: map.get('lastIncomeCategoryId') || null,
      initialBalanceBannerDismissed: map.get('initialBalanceBannerDismissed') === '1',
    };
  }

  function setSettingRaw(key: string, value: string): void {
    db.runSync(
      'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value;',
      [key, value],
    );
  }

  function updateSettings(patch: Partial<AppSettings>): AppSettings {
    const merged: AppSettings = { ...getSettings(), ...patch };
    db.withTransactionSync(() => {
      for (const [key, value] of serializeSettingsEntries(merged)) {
        setSettingRaw(key, value);
      }
    });
    return merged;
  }

  function listWallets(): Wallet[] {
    return db
      .getAllSync<WalletRow>('SELECT * FROM wallets ORDER BY is_archived ASC, sort_order ASC, created_at ASC;')
      .map(mapWallet);
  }

  function listCategories(): Category[] {
    return db
      .getAllSync<CategoryRow>(
        'SELECT * FROM categories ORDER BY type ASC, is_archived ASC, sort_order ASC, created_at ASC;',
      )
      .map(mapCategory);
  }

  function listTransactions(): Transaction[] {
    return db
      .getAllSync<TransactionRow>('SELECT * FROM transactions ORDER BY occurred_at DESC, created_at DESC;')
      .map(mapTransaction);
  }

  function getSnapshot(): AppSnapshot {
    return {
      wallets: listWallets(),
      categories: listCategories(),
      transactions: listTransactions(),
      settings: getSettings(),
    };
  }

  function createWallet(input: CreateWalletInput): Wallet {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Nama dompet tidak boleh kosong.');
    }
    const initialBalance = Math.trunc(input.initialBalance ?? 0);
    if (!Number.isSafeInteger(initialBalance) || Math.abs(initialBalance) > MAX_AMOUNT_VALUE) {
      throw new Error('Saldo awal melebihi batas maksimum.');
    }
    const maxOrder = db.getFirstSync<{ max_order: number | null }>('SELECT MAX(sort_order) AS max_order FROM wallets;');
    const wallet: Wallet = {
      id: generateId('wallet'),
      name,
      initialBalance,
      iconKey: input.iconKey,
      colorHex: input.colorHex,
      isArchived: false,
      sortOrder: (maxOrder?.max_order ?? -1) + 1,
      createdAt: Date.now(),
    };
    db.runSync(
      `INSERT INTO wallets (id, name, initial_balance, icon_key, color_hex, is_archived, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?);`,
      [wallet.id, wallet.name, wallet.initialBalance, wallet.iconKey, wallet.colorHex, wallet.sortOrder, wallet.createdAt],
    );
    return wallet;
  }

  function updateWallet(id: string, patch: UpdateWalletInput): void {
    const existing = db.getFirstSync<WalletRow>('SELECT * FROM wallets WHERE id = ?;', [id]);
    if (!existing) {
      throw new Error('Dompet tidak ditemukan.');
    }
    const name = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!name) {
      throw new Error('Nama dompet tidak boleh kosong.');
    }
    const initialBalance =
      patch.initialBalance !== undefined ? Math.trunc(patch.initialBalance) : existing.initial_balance;
    if (!Number.isSafeInteger(initialBalance) || Math.abs(initialBalance) > MAX_AMOUNT_VALUE) {
      throw new Error('Saldo awal melebihi batas maksimum.');
    }
    db.runSync(
      'UPDATE wallets SET name = ?, initial_balance = ?, icon_key = ?, color_hex = ? WHERE id = ?;',
      [name, initialBalance, patch.iconKey ?? existing.icon_key, patch.colorHex ?? existing.color_hex, id],
    );
  }

  function archiveWallet(id: string): void {
    db.withTransactionSync(() => {
      const activeCount = db.getFirstSync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM wallets WHERE is_archived = 0 AND id != ?;',
        [id],
      );
      if ((activeCount?.count ?? 0) < 1) {
        throw new Error('Minimal 1 dompet harus tetap aktif.');
      }
      db.runSync('UPDATE wallets SET is_archived = 1 WHERE id = ?;', [id]);

      const settings = getSettings();
      if (settings.lastWalletId === id) {
        const fallback = db.getFirstSync<{ id: string }>(
          'SELECT id FROM wallets WHERE is_archived = 0 ORDER BY sort_order ASC LIMIT 1;',
        );
        setSettingRaw('lastWalletId', fallback?.id ?? '');
      }
    });
  }

  function unarchiveWallet(id: string): void {
    db.runSync('UPDATE wallets SET is_archived = 0 WHERE id = ?;', [id]);
  }

  function createCategory(input: CreateCategoryInput): Category {
    const name = input.name.trim();
    if (!name) {
      throw new Error('Nama kategori tidak boleh kosong.');
    }
    const maxOrder = db.getFirstSync<{ max_order: number | null }>(
      'SELECT MAX(sort_order) AS max_order FROM categories WHERE type = ?;',
      [input.type],
    );
    const cat: Category = {
      id: generateId('cat'),
      name,
      type: input.type,
      iconKey: input.iconKey,
      colorHex: input.colorHex,
      isArchived: false,
      sortOrder: (maxOrder?.max_order ?? -1) + 1,
      createdAt: Date.now(),
    };
    db.runSync(
      `INSERT INTO categories (id, name, type, icon_key, color_hex, is_archived, sort_order, created_at)
       VALUES (?, ?, ?, ?, ?, 0, ?, ?);`,
      [cat.id, cat.name, cat.type, cat.iconKey, cat.colorHex, cat.sortOrder, cat.createdAt],
    );
    return cat;
  }

  function updateCategory(id: string, patch: UpdateCategoryInput): void {
    const existing = db.getFirstSync<CategoryRow>('SELECT * FROM categories WHERE id = ?;', [id]);
    if (!existing) {
      throw new Error('Kategori tidak ditemukan.');
    }
    const name = patch.name !== undefined ? patch.name.trim() : existing.name;
    if (!name) {
      throw new Error('Nama kategori tidak boleh kosong.');
    }
    db.runSync('UPDATE categories SET name = ?, icon_key = ?, color_hex = ? WHERE id = ?;', [
      name,
      patch.iconKey ?? existing.icon_key,
      patch.colorHex ?? existing.color_hex,
      id,
    ]);
  }

  function archiveCategory(id: string): void {
    db.withTransactionSync(() => {
      const target = db.getFirstSync<{ type: CategoryType }>('SELECT type FROM categories WHERE id = ?;', [id]);
      if (!target) return;

      const activeCount = db.getFirstSync<{ count: number }>(
        'SELECT COUNT(*) AS count FROM categories WHERE type = ? AND is_archived = 0 AND id != ?;',
        [target.type, id],
      );
      if ((activeCount?.count ?? 0) < 1) {
        throw new Error('Minimal 1 kategori aktif harus tersisa untuk tipe ini.');
      }

      db.runSync('UPDATE categories SET is_archived = 1 WHERE id = ?;', [id]);

      const settings = getSettings();
      const settingKey = target.type === 'expense' ? 'lastExpenseCategoryId' : 'lastIncomeCategoryId';
      const currentLast = target.type === 'expense' ? settings.lastExpenseCategoryId : settings.lastIncomeCategoryId;
      if (currentLast === id) {
        const fallback = db.getFirstSync<{ id: string }>(
          'SELECT id FROM categories WHERE type = ? AND is_archived = 0 ORDER BY sort_order ASC LIMIT 1;',
          [target.type],
        );
        setSettingRaw(settingKey, fallback?.id ?? '');
      }
    });
  }

  function unarchiveCategory(id: string): void {
    db.runSync('UPDATE categories SET is_archived = 0 WHERE id = ?;', [id]);
  }

  function createTransaction(input: SaveTransactionInput): Transaction {
    const normalizedAdminFee = input.type === 'transfer' ? input.adminFee : 0;
    const normalizedToWallet = input.type === 'transfer' ? input.toWalletId : null;
    const normalizedCategory = input.type === 'transfer' ? null : input.categoryId;

    const validation = validateTransactionInput({
      type: input.type,
      amount: input.amount,
      adminFee: normalizedAdminFee,
      walletId: input.walletId,
      toWalletId: normalizedToWallet,
      categoryId: normalizedCategory,
    });
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    if (input.type !== 'transfer' && normalizedCategory) {
      const cat = db.getFirstSync<{ type: CategoryType }>('SELECT type FROM categories WHERE id = ?;', [
        normalizedCategory,
      ]);
      if (!cat || cat.type !== input.type) {
        throw new Error('Kategori tidak sesuai dengan tipe transaksi.');
      }
    }

    const now = Date.now();
    const tx: Transaction = {
      id: generateId('tx'),
      type: input.type,
      amount: input.amount,
      adminFee: normalizedAdminFee,
      walletId: input.walletId,
      toWalletId: normalizedToWallet,
      categoryId: normalizedCategory,
      note: input.note?.trim() ? input.note.trim() : null,
      occurredAt: input.occurredAt,
      createdAt: now,
      updatedAt: now,
    };

    db.withTransactionSync(() => {
      db.runSync(
        `INSERT INTO transactions (id, type, amount, admin_fee, wallet_id, to_wallet_id, category_id, note, occurred_at, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
        [
          tx.id,
          tx.type,
          tx.amount,
          tx.adminFee,
          tx.walletId,
          tx.toWalletId,
          tx.categoryId,
          tx.note,
          tx.occurredAt,
          tx.createdAt,
          tx.updatedAt,
        ],
      );
      setSettingRaw('lastWalletId', tx.walletId);
      if (tx.type === 'expense' && tx.categoryId) {
        setSettingRaw('lastExpenseCategoryId', tx.categoryId);
      } else if (tx.type === 'income' && tx.categoryId) {
        setSettingRaw('lastIncomeCategoryId', tx.categoryId);
      }
    });

    return tx;
  }

  function updateTransaction(id: string, input: SaveTransactionInput): void {
    const normalizedAdminFee = input.type === 'transfer' ? input.adminFee : 0;
    const normalizedToWallet = input.type === 'transfer' ? input.toWalletId : null;
    const normalizedCategory = input.type === 'transfer' ? null : input.categoryId;

    const validation = validateTransactionInput({
      type: input.type,
      amount: input.amount,
      adminFee: normalizedAdminFee,
      walletId: input.walletId,
      toWalletId: normalizedToWallet,
      categoryId: normalizedCategory,
    });
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    if (input.type !== 'transfer' && normalizedCategory) {
      const cat = db.getFirstSync<{ type: CategoryType }>('SELECT type FROM categories WHERE id = ?;', [
        normalizedCategory,
      ]);
      if (!cat || cat.type !== input.type) {
        throw new Error('Kategori tidak sesuai dengan tipe transaksi.');
      }
    }

    db.runSync(
      `UPDATE transactions
       SET type = ?, amount = ?, admin_fee = ?, wallet_id = ?, to_wallet_id = ?, category_id = ?, note = ?, occurred_at = ?, updated_at = ?
       WHERE id = ?;`,
      [
        input.type,
        input.amount,
        normalizedAdminFee,
        input.walletId,
        normalizedToWallet,
        normalizedCategory,
        input.note?.trim() ? input.note.trim() : null,
        input.occurredAt,
        Date.now(),
        id,
      ],
    );
  }

  function deleteTransaction(id: string): void {
    db.runSync('DELETE FROM transactions WHERE id = ?;', [id]);
  }

  function exportBackupPayload(now: number = Date.now()): BackupPayload {
    const snap = getSnapshot();
    return {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: now,
      wallets: snap.wallets,
      categories: snap.categories,
      transactions: snap.transactions,
      settings: snap.settings,
    };
  }

  function restoreBackupPayload(payload: BackupPayload): void {
    db.withTransactionSync(() => {
      // Delete children first to satisfy foreign key constraints cleanly
      db.runSync('DELETE FROM transactions;');
      db.runSync('DELETE FROM categories;');
      db.runSync('DELETE FROM wallets;');
      db.runSync('DELETE FROM app_settings;');

      for (const w of payload.wallets) {
        db.runSync(
          `INSERT INTO wallets (id, name, initial_balance, icon_key, color_hex, is_archived, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [w.id, w.name, w.initialBalance, w.iconKey, w.colorHex, w.isArchived ? 1 : 0, w.sortOrder, w.createdAt],
        );
      }

      for (const c of payload.categories) {
        db.runSync(
          `INSERT INTO categories (id, name, type, icon_key, color_hex, is_archived, sort_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?);`,
          [c.id, c.name, c.type, c.iconKey, c.colorHex, c.isArchived ? 1 : 0, c.sortOrder, c.createdAt],
        );
      }

      for (const tx of payload.transactions) {
        db.runSync(
          `INSERT INTO transactions (id, type, amount, admin_fee, wallet_id, to_wallet_id, category_id, note, occurred_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            tx.id,
            tx.type,
            tx.amount,
            tx.adminFee,
            tx.walletId,
            tx.toWalletId,
            tx.categoryId,
            tx.note,
            tx.occurredAt,
            tx.createdAt,
            tx.updatedAt,
          ],
        );
      }

      for (const [key, value] of serializeSettingsEntries(payload.settings)) {
        setSettingRaw(key, value);
      }
    });
  }

  return {
    getSnapshot,
    getSettings,
    updateSettings,
    listWallets,
    createWallet,
    updateWallet,
    archiveWallet,
    unarchiveWallet,
    listCategories,
    createCategory,
    updateCategory,
    archiveCategory,
    unarchiveCategory,
    listTransactions,
    createTransaction,
    updateTransaction,
    deleteTransaction,
    exportBackupPayload,
    restoreBackupPayload,
  };
}

export type DatabaseRepository = ReturnType<typeof createDatabaseRepository>;
