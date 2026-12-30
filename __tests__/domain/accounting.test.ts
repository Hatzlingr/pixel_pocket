import {
  calculateActiveTotalBalance,
  calculateDailyNetCashflow,
  calculateWalletBalances,
  validateTransactionInput,
} from '../../src/domain/accounting';
import { Transaction, Wallet } from '../../src/domain/types';

const makeWallet = (overrides: Partial<Wallet>): Wallet => ({
  id: 'w1',
  name: 'Tunai',
  initialBalance: 0,
  iconKey: 'wallet',
  colorHex: '#FFD166',
  isArchived: false,
  sortOrder: 0,
  createdAt: 1700000000000,
  ...overrides,
});

const makeTx = (overrides: Partial<Transaction>): Transaction => ({
  id: 't1',
  type: 'expense',
  amount: 25000,
  adminFee: 0,
  walletId: 'w1',
  toWalletId: null,
  categoryId: 'c1',
  note: null,
  occurredAt: 1700000000000,
  createdAt: 1700000000000,
  updatedAt: 1700000000000,
  ...overrides,
});

describe('domain/accounting', () => {
  it('computes wallet balances from initial balance, income, expense, and transfers with admin fee', () => {
    const wallets: Wallet[] = [
      makeWallet({ id: 'bca', name: 'BCA', initialBalance: 3_000_000 }),
      makeWallet({ id: 'gopay', name: 'GoPay', initialBalance: 200_000 }),
      makeWallet({ id: 'ovo', name: 'OVO Lama', initialBalance: 50_000, isArchived: true }),
    ];

    const transactions: Transaction[] = [
      makeTx({ id: 't1', type: 'income', amount: 1_000_000, walletId: 'bca', categoryId: 'gaji' }),
      makeTx({
        id: 't2',
        type: 'transfer',
        amount: 500_000,
        adminFee: 1_000,
        walletId: 'bca',
        toWalletId: 'gopay',
        categoryId: null,
      }),
      makeTx({ id: 't3', type: 'expense', amount: 25_000, walletId: 'gopay', categoryId: 'makan' }),
    ];

    const balances = calculateWalletBalances(wallets, transactions);

    // BCA: 3.000.000 + 1.000.000 - 500.000 - 1.000 (admin) = 3.499.000
    expect(balances.get('bca')).toBe(3_499_000);
    // GoPay: 200.000 + 500.000 - 25.000 = 675.000
    expect(balances.get('gopay')).toBe(675_000);
    // Archived wallet still retains its accurate balance
    expect(balances.get('ovo')).toBe(50_000);

    // Active Total Balance excludes archived OVO (3.499.000 + 675.000 = 4.174.000)
    expect(calculateActiveTotalBalance(wallets, balances)).toBe(4_174_000);
  });

  it('calculates daily net cashflow excluding transfer principal but including admin fee', () => {
    const txs: Transaction[] = [
      makeTx({ id: 't1', type: 'income', amount: 100_000 }),
      makeTx({ id: 't2', type: 'expense', amount: 25_000 }),
      makeTx({
        id: 't3',
        type: 'transfer',
        amount: 500_000,
        adminFee: 2_500,
        walletId: 'bca',
        toWalletId: 'gopay',
        categoryId: null,
      }),
    ];

    // +100.000 - 25.000 - 2.500 (admin fee) = +72.500
    expect(calculateDailyNetCashflow(txs)).toBe(72_500);
  });

  it('validates transaction input rules strictly', () => {
    expect(
      validateTransactionInput({
        type: 'expense',
        amount: 0,
        adminFee: 0,
        walletId: 'w1',
        toWalletId: null,
        categoryId: 'c1',
      }),
    ).toEqual({ valid: false, error: 'Nominal harus lebih dari 0.' });

    expect(
      validateTransactionInput({
        type: 'expense',
        amount: 25000.5,
        adminFee: 0,
        walletId: 'w1',
        toWalletId: null,
        categoryId: 'c1',
      }),
    ).toEqual({ valid: false, error: 'Nominal harus berupa angka bulat.' });

    expect(
      validateTransactionInput({
        type: 'transfer',
        amount: 100_000,
        adminFee: 1_000,
        walletId: 'w1',
        toWalletId: 'w1',
        categoryId: null,
      }),
    ).toEqual({ valid: false, error: 'Dompet asal dan tujuan tidak boleh sama.' });

    expect(
      validateTransactionInput({
        type: 'transfer',
        amount: 100_000,
        adminFee: -500,
        walletId: 'w1',
        toWalletId: 'w2',
        categoryId: null,
      }),
    ).toEqual({ valid: false, error: 'Biaya admin tidak valid.' });

    expect(
      validateTransactionInput({
        type: 'expense',
        amount: 25_000,
        adminFee: 0,
        walletId: 'w1',
        toWalletId: null,
        categoryId: null,
      }),
    ).toEqual({ valid: false, error: 'Kategori wajib dipilih.' });

    expect(
      validateTransactionInput({
        type: 'transfer',
        amount: 100_000,
        adminFee: 1_000,
        walletId: 'w1',
        toWalletId: 'w2',
        categoryId: null,
      }),
    ).toEqual({ valid: true });
  });
});
