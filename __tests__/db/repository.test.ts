import { calculateActiveTotalBalance, calculateWalletBalances } from '../../src/domain/accounting';
import { BACKUP_SCHEMA_VERSION, BackupPayload } from '../../src/domain/backup';
import { runMigrations } from '../../src/db/migrations';
import { createDatabaseRepository } from '../../src/db/repository';
import { seedInitialData } from '../../src/db/seed';
import { createInMemorySqliteExecutor } from './sqliteTestHelper';

describe('db/repository (real SQLite)', () => {
  it('runs migrations and seeds initial wallets, categories, and settings idempotently', () => {
    const db = createInMemorySqliteExecutor();
    try {
      runMigrations(db);
      seedInitialData(db);
      // Calling a second time must be a safe no-op
      runMigrations(db);
      seedInitialData(db);

      const repo = createDatabaseRepository(db);
      const snap = repo.getSnapshot();

      expect(snap.wallets.map((w) => w.name)).toEqual(['Tunai', 'Bank', 'E-Wallet']);
      expect(snap.categories.filter((c) => c.type === 'expense').length).toBe(6);
      expect(snap.categories.filter((c) => c.type === 'income').length).toBe(3);
      expect(snap.settings.themeMode).toBe('dark_rpg');
      expect(snap.settings.cycleStartDay).toBe(1);
      expect(snap.settings.gamificationEnabled).toBe(true);
    } finally {
      db.close();
    }
  });

  it('persists transactions, updates last-used defaults, and supports edit + undo delete accurately', () => {
    const db = createInMemorySqliteExecutor();
    try {
      runMigrations(db);
      seedInitialData(db);
      const repo = createDatabaseRepository(db);

      const { wallets, categories } = repo.getSnapshot();
      const bank = wallets.find((w) => w.name === 'Bank')!;
      const ewallet = wallets.find((w) => w.name === 'E-Wallet')!;
      const makan = categories.find((c) => c.name === 'Makan')!;
      const gaji = categories.find((c) => c.name === 'Gaji')!;

      repo.updateWallet(bank.id, { initialBalance: 2_000_000 });

      const inc = repo.createTransaction({
        type: 'income',
        amount: 3_000_000,
        adminFee: 0,
        walletId: bank.id,
        toWalletId: null,
        categoryId: gaji.id,
        note: 'Gaji Desember',
        occurredAt: 1798600000000,
      });

      const trf = repo.createTransaction({
        type: 'transfer',
        amount: 500_000,
        adminFee: 1_000,
        walletId: bank.id,
        toWalletId: ewallet.id,
        categoryId: null,
        note: 'Top up',
        occurredAt: 1798601000000,
      });

      const exp = repo.createTransaction({
        type: 'expense',
        amount: 25_000,
        adminFee: 0,
        walletId: ewallet.id,
        toWalletId: null,
        categoryId: makan.id,
        note: 'Kopi susu',
        occurredAt: 1798602000000,
      });

      let snap = repo.getSnapshot();
      expect(snap.settings.lastWalletId).toBe(ewallet.id);
      expect(snap.settings.lastExpenseCategoryId).toBe(makan.id);
      expect(snap.settings.lastIncomeCategoryId).toBe(gaji.id);

      let balances = calculateWalletBalances(snap.wallets, snap.transactions);
      // Bank: 2.000.000 + 3.000.000 - 500.000 - 1.000 = 4.499.000
      expect(balances.get(bank.id)).toBe(4_499_000);
      // E-Wallet: 0 + 500.000 - 25.000 = 475.000
      expect(balances.get(ewallet.id)).toBe(475_000);

      // Edit expense from 25.000 -> 40.000
      repo.updateTransaction(exp.id, {
        type: 'expense',
        amount: 40_000,
        adminFee: 0,
        walletId: ewallet.id,
        toWalletId: null,
        categoryId: makan.id,
        note: 'Kopi + roti',
        occurredAt: 1798602000000,
      });

      snap = repo.getSnapshot();
      balances = calculateWalletBalances(snap.wallets, snap.transactions);
      expect(balances.get(ewallet.id)).toBe(460_000);

      // Undo / Delete transfer & income check
      repo.deleteTransaction(trf.id);
      snap = repo.getSnapshot();
      balances = calculateWalletBalances(snap.wallets, snap.transactions);
      expect(balances.get(bank.id)).toBe(5_000_000);
      expect(balances.get(ewallet.id)).toBe(-40_000);
      expect(inc.id).toBeTruthy();
    } finally {
      db.close();
    }
  });

  it('allows archiving/unarchiving wallets & categories while protecting the last active wallet', () => {
    const db = createInMemorySqliteExecutor();
    try {
      runMigrations(db);
      seedInitialData(db);
      const repo = createDatabaseRepository(db);

      const { wallets, categories } = repo.getSnapshot();
      const [w1, w2, w3] = wallets;
      const makan = categories.find((c) => c.name === 'Makan')!;

      repo.updateWallet(w1.id, { initialBalance: 100_000 });
      repo.createTransaction({
        type: 'expense',
        amount: 10_000,
        adminFee: 0,
        walletId: w1.id,
        toWalletId: null,
        categoryId: makan.id,
        note: 'Jajan',
        occurredAt: 1798602000000,
      });

      // Archiving wallet with non-zero balance (90.000) is allowed and preserves history
      repo.archiveWallet(w1.id);
      repo.archiveWallet(w2.id);

      // Attempting to archive the final remaining active wallet must throw
      expect(() => repo.archiveWallet(w3.id)).toThrow('Minimal 1 dompet harus tetap aktif.');

      // Archived wallet excluded from Active Total Balance, but transaction stays in history
      let snap = repo.getSnapshot();
      const balances = calculateWalletBalances(snap.wallets, snap.transactions);
      expect(balances.get(w1.id)).toBe(90_000);
      expect(calculateActiveTotalBalance(snap.wallets, balances)).toBe(0);
      expect(snap.transactions).toHaveLength(1);

      // Unarchiving restores wallet to active list
      repo.unarchiveWallet(w1.id);
      repo.archiveCategory(makan.id);
      repo.unarchiveCategory(makan.id);
      snap = repo.getSnapshot();
      expect(snap.wallets.find((w) => w.id === w1.id)?.isArchived).toBe(false);
      expect(snap.categories.find((c) => c.id === makan.id)?.isArchived).toBe(false);

      // Archiving all income categories must protect the final active category
      const incomeCats = snap.categories.filter((c) => c.type === 'income');
      for (let i = 0; i < incomeCats.length - 1; i += 1) {
        repo.archiveCategory(incomeCats[i].id);
      }
      expect(() => repo.archiveCategory(incomeCats[incomeCats.length - 1].id)).toThrow(
        'Minimal 1 kategori aktif harus tersisa untuk tipe ini.',
      );

      // Creating an expense transaction with an income category must fail
      expect(() =>
        repo.createTransaction({
          type: 'expense',
          amount: 10_000,
          adminFee: 0,
          walletId: w1.id,
          toWalletId: null,
          categoryId: incomeCats[incomeCats.length - 1].id,
          note: null,
          occurredAt: 1798603000000,
        }),
      ).toThrow('Kategori tidak sesuai dengan tipe transaksi.');
    } finally {
      db.close();
    }
  });

  it('restores JSON backup atomically and rolls back completely on failure', () => {
    const db = createInMemorySqliteExecutor();
    try {
      runMigrations(db);
      seedInitialData(db);
      const repo = createDatabaseRepository(db);

      const initialSnap = repo.getSnapshot();
      const bank = initialSnap.wallets.find((w) => w.name === 'Bank')!;
      const makan = initialSnap.categories.find((c) => c.name === 'Makan')!;
      repo.createTransaction({
        type: 'expense',
        amount: 50_000,
        adminFee: 0,
        walletId: bank.id,
        toWalletId: null,
        categoryId: makan.id,
        note: 'Sebelum restore',
        occurredAt: 1798600000000,
      });

      const exported = repo.exportBackupPayload(1798605000000);
      expect(exported.transactions).toHaveLength(1);

      // Mutate DB after export
      repo.createTransaction({
        type: 'expense',
        amount: 99_000,
        adminFee: 0,
        walletId: bank.id,
        toWalletId: null,
        categoryId: makan.id,
        note: 'Akan tertimpa',
        occurredAt: 1798606000000,
      });
      expect(repo.getSnapshot().transactions).toHaveLength(2);

      // Corrupted payload with invalid FK should fail and roll back cleanly leaving 2 transactions intact
      const badPayload: BackupPayload = {
        schemaVersion: BACKUP_SCHEMA_VERSION,
        exportedAt: 1798607000000,
        wallets: exported.wallets,
        categories: exported.categories,
        transactions: [
          {
            ...exported.transactions[0],
            walletId: 'non_existent_wallet',
          },
        ],
        settings: exported.settings,
      };

      expect(() => repo.restoreBackupPayload(badPayload)).toThrow();
      expect(repo.getSnapshot().transactions).toHaveLength(2);

      // Valid restore brings back exact 1 transaction & original timestamps
      repo.restoreBackupPayload(exported);
      const restored = repo.getSnapshot();
      expect(restored.transactions).toHaveLength(1);
      expect(restored.transactions[0]).toEqual(exported.transactions[0]);
    } finally {
      db.close();
    }
  });
});
