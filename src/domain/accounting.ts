import { MAX_AMOUNT_VALUE } from './format';
import { Transaction, TransactionType, Wallet } from './types';

export interface TransactionValidationInput {
  type: TransactionType;
  amount: number;
  adminFee: number;
  walletId: string;
  toWalletId: string | null;
  categoryId: string | null;
}

export type ValidationResult = { valid: true } | { valid: false; error: string };

export function validateTransactionInput(input: TransactionValidationInput): ValidationResult {
  if (!Number.isInteger(input.amount)) {
    return { valid: false, error: 'Nominal harus berupa angka bulat.' };
  }
  if (input.amount <= 0) {
    return { valid: false, error: 'Nominal harus lebih dari 0.' };
  }
  if (input.amount > MAX_AMOUNT_VALUE) {
    return { valid: false, error: 'Nominal melebihi batas maksimum.' };
  }
  if (!input.walletId) {
    return { valid: false, error: 'Dompet wajib dipilih.' };
  }

  if (input.type === 'transfer') {
    if (!input.toWalletId) {
      return { valid: false, error: 'Dompet tujuan wajib dipilih.' };
    }
    if (input.walletId === input.toWalletId) {
      return { valid: false, error: 'Dompet asal dan tujuan tidak boleh sama.' };
    }
    if (!Number.isInteger(input.adminFee) || input.adminFee < 0 || input.adminFee > MAX_AMOUNT_VALUE) {
      return { valid: false, error: 'Biaya admin tidak valid.' };
    }
    return { valid: true };
  }

  if (!input.categoryId) {
    return { valid: false, error: 'Kategori wajib dipilih.' };
  }
  return { valid: true };
}

export function calculateWalletBalances(
  wallets: readonly Wallet[],
  transactions: readonly Transaction[],
): Map<string, number> {
  const balances = new Map<string, number>();

  for (const wallet of wallets) {
    balances.set(wallet.id, wallet.initialBalance);
  }

  for (const tx of transactions) {
    const current = balances.get(tx.walletId);
    if (tx.type === 'income') {
      if (current !== undefined) {
        balances.set(tx.walletId, current + tx.amount);
      }
    } else if (tx.type === 'expense') {
      if (current !== undefined) {
        balances.set(tx.walletId, current - tx.amount);
      }
    } else if (tx.type === 'transfer') {
      if (current !== undefined) {
        balances.set(tx.walletId, current - tx.amount - tx.adminFee);
      }
      if (tx.toWalletId) {
        const dest = balances.get(tx.toWalletId);
        if (dest !== undefined) {
          balances.set(tx.toWalletId, dest + tx.amount);
        }
      }
    }
  }

  return balances;
}

export function calculateActiveTotalBalance(
  wallets: readonly Wallet[],
  balances: ReadonlyMap<string, number>,
): number {
  let total = 0;
  for (const wallet of wallets) {
    if (!wallet.isArchived) {
      total += balances.get(wallet.id) ?? wallet.initialBalance;
    }
  }
  return total;
}

export function calculateDailyNetCashflow(transactions: readonly Transaction[]): number {
  let net = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') {
      net += tx.amount;
    } else if (tx.type === 'expense') {
      net -= tx.amount;
    } else if (tx.type === 'transfer' && tx.adminFee > 0) {
      net -= tx.adminFee;
    }
  }
  return net;
}
