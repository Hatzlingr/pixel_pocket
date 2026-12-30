import { Category, Transaction } from './types';

export const ADMIN_FEE_CATEGORY_ID = '__admin_fee__';

export interface CycleRange {
  startMs: number;
  endMs: number; // exclusive
  startDate: Date;
  inclusiveEndDate: Date;
}

export interface CategoryBreakdownItem {
  categoryId: string;
  name: string;
  iconKey: string;
  colorHex: string;
  total: number;
  percentage: number;
}

export interface CycleSummary {
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  expenseBreakdown: CategoryBreakdownItem[];
  incomeBreakdown: CategoryBreakdownItem[];
}

function clampedDateForMonth(year: number, month0Based: number, targetDay: number): Date {
  const firstOfMonth = new Date(year, month0Based, 1, 0, 0, 0, 0);
  const y = firstOfMonth.getFullYear();
  const m = firstOfMonth.getMonth();
  const lastDay = new Date(y, m + 1, 0).getDate();
  return new Date(y, m, Math.min(targetDay, lastDay), 0, 0, 0, 0);
}

export function getCycleRange(
  anchorDate: Date,
  cycleStartDay: number,
  offsetMonths = 0,
): CycleRange {
  const safeDay = Math.min(31, Math.max(1, Math.trunc(cycleStartDay)));
  const anchorYear = anchorDate.getFullYear();
  const anchorMonth = anchorDate.getMonth();
  const thisMonthStart = clampedDateForMonth(anchorYear, anchorMonth, safeDay);

  let baseMonth = anchorMonth;
  if (anchorDate.getDate() < thisMonthStart.getDate()) {
    baseMonth -= 1;
  }
  baseMonth += offsetMonths;

  const startDate = clampedDateForMonth(anchorYear, baseMonth, safeDay);
  const nextStart = clampedDateForMonth(anchorYear, baseMonth + 1, safeDay);
  const inclusiveEndDate = new Date(
    nextStart.getFullYear(),
    nextStart.getMonth(),
    nextStart.getDate() - 1,
    0,
    0,
    0,
    0,
  );

  return {
    startMs: startDate.getTime(),
    endMs: nextStart.getTime(),
    startDate,
    inclusiveEndDate,
  };
}

export function summarizeCycle(
  transactions: readonly Transaction[],
  categories: readonly Category[],
  range: CycleRange,
): CycleSummary {
  const categoryMap = new Map<string, Category>();
  for (const cat of categories) {
    categoryMap.set(cat.id, cat);
  }

  let totalIncome = 0;
  let totalExpense = 0;
  let adminFeeTotal = 0;
  const expenseByCat = new Map<string, number>();
  const incomeByCat = new Map<string, number>();

  for (const tx of transactions) {
    if (tx.occurredAt < range.startMs || tx.occurredAt >= range.endMs) {
      continue;
    }
    if (tx.type === 'income') {
      totalIncome += tx.amount;
      const key = tx.categoryId ?? '__uncategorized__';
      incomeByCat.set(key, (incomeByCat.get(key) ?? 0) + tx.amount);
    } else if (tx.type === 'expense') {
      totalExpense += tx.amount;
      const key = tx.categoryId ?? '__uncategorized__';
      expenseByCat.set(key, (expenseByCat.get(key) ?? 0) + tx.amount);
    } else if (tx.type === 'transfer' && tx.adminFee > 0) {
      totalExpense += tx.adminFee;
      adminFeeTotal += tx.adminFee;
    }
  }

  const buildBreakdown = (
    totals: Map<string, number>,
    grandTotal: number,
  ): CategoryBreakdownItem[] => {
    const items: CategoryBreakdownItem[] = [];
    for (const [categoryId, total] of totals.entries()) {
      const cat = categoryMap.get(categoryId);
      items.push({
        categoryId,
        name: cat?.name ?? 'Lainnya',
        iconKey: cat?.iconKey ?? 'box',
        colorHex: cat?.colorHex ?? '#9C8EBA',
        total,
        percentage: grandTotal > 0 ? Math.round((total / grandTotal) * 1000) / 10 : 0,
      });
    }
    return items.sort((a, b) => b.total - a.total);
  };

  if (adminFeeTotal > 0) {
    expenseByCat.set(ADMIN_FEE_CATEGORY_ID, adminFeeTotal);
  }

  const expenseBreakdown = buildBreakdown(expenseByCat, totalExpense).map((item) =>
    item.categoryId === ADMIN_FEE_CATEGORY_ID
      ? { ...item, name: 'Biaya Admin', iconKey: 'transfer', colorHex: '#63B3ED' }
      : item,
  );
  const incomeBreakdown = buildBreakdown(incomeByCat, totalIncome);

  return {
    totalIncome,
    totalExpense,
    netCashflow: totalIncome - totalExpense,
    expenseBreakdown,
    incomeBreakdown,
  };
}
