import {
  BACKUP_SCHEMA_VERSION,
  BackupPayload,
  generateTransactionsCsv,
  parseAndValidateBackupJson,
  serializeBackupJson,
} from '../../src/domain/backup';
import { AppSettings, Category, Transaction, Wallet } from '../../src/domain/types';

const sampleWallets: Wallet[] = [
  {
    id: 'w_bca',
    name: 'BCA',
    initialBalance: 2_000_000,
    iconKey: 'bank',
    colorHex: '#63B3ED',
    isArchived: false,
    sortOrder: 0,
    createdAt: 1700000000000,
  },
  {
    id: 'w_gopay',
    name: 'GoPay',
    initialBalance: 100_000,
    iconKey: 'wallet',
    colorHex: '#4CC97A',
    isArchived: true,
    sortOrder: 1,
    createdAt: 1700000001000,
  },
];

const sampleCategories: Category[] = [
  {
    id: 'c_makan',
    name: 'Makan',
    type: 'expense',
    iconKey: 'coffee',
    colorHex: '#E6485A',
    isArchived: false,
    sortOrder: 0,
    createdAt: 1700000000000,
  },
  {
    id: 'c_gaji',
    name: 'Gaji',
    type: 'income',
    iconKey: 'coin',
    colorHex: '#4CC97A',
    isArchived: false,
    sortOrder: 0,
    createdAt: 1700000000000,
  },
];

const sampleTransactions: Transaction[] = [
  {
    id: 'tx_1',
    type: 'expense',
    amount: 35_000,
    adminFee: 0,
    walletId: 'w_bca',
    toWalletId: null,
    categoryId: 'c_makan',
    note: 'Ayam geprek, "pedas"\nbungkus',
    occurredAt: new Date(2026, 11, 30, 12, 30, 0, 0).getTime(),
    createdAt: 1700000005000,
    updatedAt: 1700000006000,
  },
  {
    id: 'tx_2',
    type: 'transfer',
    amount: 500_000,
    adminFee: 1_000,
    walletId: 'w_bca',
    toWalletId: 'w_gopay',
    categoryId: null,
    note: null,
    occurredAt: new Date(2026, 11, 30, 9, 5, 0, 0).getTime(),
    createdAt: 1700000007000,
    updatedAt: 1700000007000,
  },
];

const sampleSettings: AppSettings = {
  themeMode: 'dark_rpg',
  cycleStartDay: 25,
  hideBalances: false,
  gamificationEnabled: true,
  sfxEnabled: true,
  hapticsEnabled: true,
  lastWalletId: 'w_bca',
  lastExpenseCategoryId: 'c_makan',
  lastIncomeCategoryId: null,
  initialBalanceBannerDismissed: true,
};

describe('domain/backup', () => {
  it('round-trips a valid v1 backup JSON preserving archived entities and timestamps verbatim', () => {
    const payload: BackupPayload = {
      schemaVersion: BACKUP_SCHEMA_VERSION,
      exportedAt: 1798635000000,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: sampleTransactions,
      settings: sampleSettings,
    };

    const raw = serializeBackupJson(payload);
    const parsed = parseAndValidateBackupJson(raw);

    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data).toEqual(payload);
    }
  });

  it('rejects malformed JSON, wrong schemaVersion, zero active wallets, and broken foreign keys', () => {
    expect(parseAndValidateBackupJson('{broken')).toMatchObject({ ok: false });

    const wrongVersion = JSON.stringify({
      schemaVersion: 99,
      exportedAt: 1,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(wrongVersion)).toMatchObject({ ok: false });

    const allArchivedWallets = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1,
      wallets: sampleWallets.map((w) => ({ ...w, isArchived: true })),
      categories: sampleCategories,
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(allArchivedWallets)).toMatchObject({ ok: false });

    const brokenWalletRef = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], walletId: 'missing_wallet' }],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(brokenWalletRef)).toMatchObject({ ok: false });

    const brokenCategoryRef = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], categoryId: 'missing_cat' }],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(brokenCategoryRef)).toMatchObject({ ok: false });
  });

  it('rejects cross-type field mismatches, category type mismatches, and unsafe timestamps', () => {
    const wrongCategoryType = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], type: 'expense', categoryId: 'c_gaji' }],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(wrongCategoryType)).toMatchObject({ ok: false });

    const expenseWithTransferFields = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [{ ...sampleTransactions[0], toWalletId: 'w_gopay', adminFee: 500 }],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(expenseWithTransferFields)).toMatchObject({ ok: false });

    const hugeTimestamp = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1e25,
      wallets: sampleWallets,
      categories: sampleCategories,
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(hugeTimestamp)).toMatchObject({ ok: false });
  });

  it('rejects missing active expense/income categories and invalid colorHex values', () => {
    const missingIncomeActive = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: sampleWallets,
      categories: sampleCategories.map((c) =>
        c.type === 'income' ? { ...c, isArchived: true } : c,
      ),
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(missingIncomeActive)).toMatchObject({ ok: false });

    const missingExpenseActive = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: sampleWallets,
      categories: sampleCategories.map((c) =>
        c.type === 'expense' ? { ...c, isArchived: true } : c,
      ),
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(missingExpenseActive)).toMatchObject({ ok: false });

    const badWalletColor = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: [{ ...sampleWallets[0], colorHex: 'not-a-hex' }],
      categories: sampleCategories,
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(badWalletColor)).toMatchObject({ ok: false });

    const badCategoryColor = JSON.stringify({
      schemaVersion: 1,
      exportedAt: 1700000000000,
      wallets: sampleWallets,
      categories: [{ ...sampleCategories[0], colorHex: '#FFF' }, sampleCategories[1]],
      transactions: [],
      settings: sampleSettings,
    });
    expect(parseAndValidateBackupJson(badCategoryColor)).toMatchObject({ ok: false });
  });

  it('generates valid UTF-8 CSV with RFC 4180 quoting and neutralizes spreadsheet formula injection', () => {
    const formulaTx: Transaction = {
      ...sampleTransactions[0],
      id: 'tx_formula',
      note: '=CMD("calc")',
    };
    const newlineFormulaTx: Transaction = {
      ...sampleTransactions[0],
      id: 'tx_nl_formula',
      note: '\n=HYPERLINK("http://evil")',
    };
    const csv = generateTransactionsCsv(
      [...sampleTransactions, formulaTx, newlineFormulaTx],
      sampleWallets,
      sampleCategories,
    );
    const lines = csv.split('\r\n');

    expect(lines[0]).toBe('Tanggal,Waktu,Tipe,Dompet,Dompet Tujuan,Kategori,Nominal,Biaya Admin,Catatan');
    expect(csv).toContain('2026-12-30,12:30,Keluar,BCA,,Makan,35000,0,"Ayam geprek, ""pedas""\nbungkus"');
    expect(csv).toContain('2026-12-30,09:05,Pindah,BCA,GoPay,,500000,1000,');
    expect(csv).toContain('2026-12-30,12:30,Keluar,BCA,,Makan,35000,0,"\'=CMD(""calc"")"');
    expect(csv).toContain('2026-12-30,12:30,Keluar,BCA,,Makan,35000,0,"\'\n=HYPERLINK(""http://evil"")"');
  });
});
