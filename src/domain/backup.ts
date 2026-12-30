import { validateTransactionInput } from './accounting';
import { MAX_AMOUNT_VALUE } from './format';
import { AppSettings, Category, Transaction, Wallet } from './types';

export const BACKUP_SCHEMA_VERSION = 1;
const MAX_EPOCH_MS = 8_640_000_000_000_000;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export interface BackupPayload {
  schemaVersion: number;
  exportedAt: number;
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  settings: AppSettings;
}

export type BackupParseResult =
  | { ok: true; data: BackupPayload }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string';
}

function isValidInt(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value);
}

function isValidEpochMs(value: unknown): value is number {
  return isValidInt(value) && value > 0 && value <= MAX_EPOCH_MS;
}

export function serializeBackupJson(payload: BackupPayload): string {
  return JSON.stringify(payload, null, 2);
}

export function parseAndValidateBackupJson(rawJson: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'File bukan JSON yang valid.' };
  }

  if (!isRecord(parsed)) {
    return { ok: false, error: 'Struktur file backup tidak valid.' };
  }
  if (parsed.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    return {
      ok: false,
      error: `Versi backup tidak didukung (diharapkan versi ${BACKUP_SCHEMA_VERSION}).`,
    };
  }
  if (!isValidEpochMs(parsed.exportedAt)) {
    return { ok: false, error: 'Timestamp ekspor tidak valid.' };
  }
  if (!Array.isArray(parsed.wallets) || !Array.isArray(parsed.categories) || !Array.isArray(parsed.transactions)) {
    return { ok: false, error: 'Data dompet, kategori, atau transaksi tidak lengkap.' };
  }
  if (!isRecord(parsed.settings)) {
    return { ok: false, error: 'Data pengaturan tidak valid.' };
  }

  const walletIds = new Set<string>();
  const wallets: Wallet[] = [];
  let activeWalletCount = 0;

  for (const item of parsed.wallets) {
    if (
      !isRecord(item) ||
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.name) ||
      !isValidInt(item.initialBalance) ||
      Math.abs(item.initialBalance) > MAX_AMOUNT_VALUE ||
      !isNonEmptyString(item.iconKey) ||
      !isValidHexColor(item.colorHex) ||
      typeof item.isArchived !== 'boolean' ||
      !isValidInt(item.sortOrder) ||
      !isValidEpochMs(item.createdAt)
    ) {
      return { ok: false, error: 'Terdapat data dompet yang rusak di file backup.' };
    }
    if (walletIds.has(item.id)) {
      return { ok: false, error: `ID dompet duplikat: ${item.id}.` };
    }
    walletIds.add(item.id);
    if (!item.isArchived) {
      activeWalletCount += 1;
    }
    wallets.push({
      id: item.id,
      name: item.name,
      initialBalance: item.initialBalance,
      iconKey: item.iconKey,
      colorHex: item.colorHex,
      isArchived: item.isArchived,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt,
    });
  }

  if (activeWalletCount < 1) {
    return { ok: false, error: 'Backup harus memiliki minimal 1 dompet aktif.' };
  }

  const categoryMap = new Map<string, Category>();
  const categories: Category[] = [];
  let activeExpenseCatCount = 0;
  let activeIncomeCatCount = 0;

  for (const item of parsed.categories) {
    if (
      !isRecord(item) ||
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.name) ||
      (item.type !== 'expense' && item.type !== 'income') ||
      !isNonEmptyString(item.iconKey) ||
      !isValidHexColor(item.colorHex) ||
      typeof item.isArchived !== 'boolean' ||
      !isValidInt(item.sortOrder) ||
      !isValidEpochMs(item.createdAt)
    ) {
      return { ok: false, error: 'Terdapat data kategori yang rusak di file backup.' };
    }
    if (categoryMap.has(item.id)) {
      return { ok: false, error: `ID kategori duplikat: ${item.id}.` };
    }
    if (!item.isArchived) {
      if (item.type === 'expense') activeExpenseCatCount += 1;
      else activeIncomeCatCount += 1;
    }
    const category: Category = {
      id: item.id,
      name: item.name,
      type: item.type,
      iconKey: item.iconKey,
      colorHex: item.colorHex,
      isArchived: item.isArchived,
      sortOrder: item.sortOrder,
      createdAt: item.createdAt,
    };
    categoryMap.set(item.id, category);
    categories.push(category);
  }

  if (activeExpenseCatCount < 1 || activeIncomeCatCount < 1) {
    return {
      ok: false,
      error: 'Backup harus memiliki minimal 1 kategori pengeluaran aktif dan 1 kategori pemasukan aktif.',
    };
  }

  const txIds = new Set<string>();
  const transactions: Transaction[] = [];

  for (const item of parsed.transactions) {
    if (
      !isRecord(item) ||
      !isNonEmptyString(item.id) ||
      (item.type !== 'expense' && item.type !== 'income' && item.type !== 'transfer') ||
      !isValidInt(item.amount) ||
      !isValidInt(item.adminFee) ||
      !isNonEmptyString(item.walletId) ||
      !isNullableString(item.toWalletId) ||
      !isNullableString(item.categoryId) ||
      !isNullableString(item.note) ||
      !isValidEpochMs(item.occurredAt) ||
      !isValidEpochMs(item.createdAt) ||
      !isValidEpochMs(item.updatedAt)
    ) {
      return { ok: false, error: 'Terdapat data transaksi yang rusak di file backup.' };
    }
    if (txIds.has(item.id)) {
      return { ok: false, error: `ID transaksi duplikat: ${item.id}.` };
    }
    if (!walletIds.has(item.walletId)) {
      return { ok: false, error: `Transaksi ${item.id} merujuk dompet yang tidak ditemukan.` };
    }
    if (item.type === 'transfer') {
      if (item.categoryId !== null) {
        return { ok: false, error: `Transaksi transfer ${item.id} tidak boleh memiliki kategori.` };
      }
      if (item.toWalletId === null || !walletIds.has(item.toWalletId)) {
        return { ok: false, error: `Transaksi ${item.id} merujuk dompet tujuan yang tidak ditemukan.` };
      }
    } else {
      if (item.toWalletId !== null || item.adminFee !== 0) {
        return { ok: false, error: `Transaksi ${item.id} memiliki field transfer yang tidak valid.` };
      }
      const cat = item.categoryId ? categoryMap.get(item.categoryId) : undefined;
      if (!cat) {
        return { ok: false, error: `Transaksi ${item.id} merujuk kategori yang tidak ditemukan.` };
      }
      if (cat.type !== item.type) {
        return { ok: false, error: `Kategori pada transaksi ${item.id} tidak sesuai tipenya.` };
      }
    }

    const validation = validateTransactionInput({
      type: item.type,
      amount: item.amount,
      adminFee: item.adminFee,
      walletId: item.walletId,
      toWalletId: item.toWalletId,
      categoryId: item.categoryId,
    });
    if (!validation.valid) {
      return { ok: false, error: `Transaksi ${item.id} tidak valid: ${validation.error}` };
    }

    txIds.add(item.id);
    transactions.push({
      id: item.id,
      type: item.type,
      amount: item.amount,
      adminFee: item.adminFee,
      walletId: item.walletId,
      toWalletId: item.toWalletId,
      categoryId: item.categoryId,
      note: item.note,
      occurredAt: item.occurredAt,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    });
  }

  const s = parsed.settings;
  if (
    (s.themeMode !== 'dark_rpg' && s.themeMode !== 'retro_cream') ||
    !isValidInt(s.cycleStartDay) ||
    s.cycleStartDay < 1 ||
    s.cycleStartDay > 31 ||
    typeof s.hideBalances !== 'boolean' ||
    typeof s.gamificationEnabled !== 'boolean' ||
    typeof s.sfxEnabled !== 'boolean' ||
    typeof s.hapticsEnabled !== 'boolean' ||
    !isNullableString(s.lastWalletId) ||
    !isNullableString(s.lastExpenseCategoryId) ||
    !isNullableString(s.lastIncomeCategoryId) ||
    typeof s.initialBalanceBannerDismissed !== 'boolean'
  ) {
    return { ok: false, error: 'Preferensi aplikasi di file backup tidak valid.' };
  }

  const settings: AppSettings = {
    themeMode: s.themeMode,
    cycleStartDay: s.cycleStartDay,
    hideBalances: s.hideBalances,
    gamificationEnabled: s.gamificationEnabled,
    sfxEnabled: s.sfxEnabled,
    hapticsEnabled: s.hapticsEnabled,
    lastWalletId: s.lastWalletId && walletIds.has(s.lastWalletId) ? s.lastWalletId : null,
    lastExpenseCategoryId:
      s.lastExpenseCategoryId && categoryMap.has(s.lastExpenseCategoryId)
        ? s.lastExpenseCategoryId
        : null,
    lastIncomeCategoryId:
      s.lastIncomeCategoryId && categoryMap.has(s.lastIncomeCategoryId)
        ? s.lastIncomeCategoryId
        : null,
    initialBalanceBannerDismissed: s.initialBalanceBannerDismissed,
  };

  return {
    ok: true,
    data: {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: parsed.exportedAt,
      wallets,
      categories,
      transactions,
      settings,
    },
  };
}

function escapeCsvCell(value: string): string {
  // Neutralize spreadsheet formula injection when opened in Excel/Google Sheets
  const neutralized = /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  if (
    neutralized.includes(',') ||
    neutralized.includes('"') ||
    neutralized.includes('\n') ||
    neutralized.includes('\r')
  ) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

const TYPE_LABEL: Record<Transaction['type'], string> = {
  expense: 'Keluar',
  income: 'Masuk',
  transfer: 'Pindah',
};

export function generateTransactionsCsv(
  transactions: readonly Transaction[],
  wallets: readonly Wallet[],
  categories: readonly Category[],
): string {
  const walletNames = new Map(wallets.map((w) => [w.id, w.name]));
  const categoryNames = new Map(categories.map((c) => [c.id, c.name]));

  const header = 'Tanggal,Waktu,Tipe,Dompet,Dompet Tujuan,Kategori,Nominal,Biaya Admin,Catatan';
  const rows = [header];

  for (const tx of transactions) {
    const d = new Date(tx.occurredAt);
    const dateStr = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    const timeStr = `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    const walletName = walletNames.get(tx.walletId) ?? '';
    const toWalletName = tx.toWalletId ? (walletNames.get(tx.toWalletId) ?? '') : '';
    const categoryName = tx.categoryId ? (categoryNames.get(tx.categoryId) ?? '') : '';

    const cells = [
      dateStr,
      timeStr,
      TYPE_LABEL[tx.type],
      walletName,
      toWalletName,
      categoryName,
      String(tx.amount),
      String(tx.adminFee),
      tx.note ?? '',
    ];
    rows.push(cells.map(escapeCsvCell).join(','));
  }

  return rows.join('\r\n');
}
