import { ADMIN_FEE_CATEGORY_ID, getCycleRange, summarizeCycle } from '../../src/domain/cycle';
import { Category, Transaction } from '../../src/domain/types';

const localDate = (year: number, month1Based: number, day: number, hour = 12) =>
  new Date(year, month1Based - 1, day, hour, 0, 0, 0);

describe('domain/cycle', () => {
  describe('getCycleRange', () => {
    it('computes payday cycle 25th to 24th across month and year boundaries', () => {
      // Dec 10 with cycleStartDay=25 -> Nov 25 .. Dec 24
      const r1 = getCycleRange(localDate(2026, 12, 10), 25, 0);
      expect(new Date(r1.startMs)).toEqual(new Date(2026, 10, 25, 0, 0, 0, 0));
      expect(new Date(r1.endMs)).toEqual(new Date(2026, 11, 25, 0, 0, 0, 0));
      expect(r1.inclusiveEndDate).toEqual(new Date(2026, 11, 24, 0, 0, 0, 0));

      // Dec 30 with cycleStartDay=25 -> Dec 25, 2026 .. Jan 24, 2027
      const r2 = getCycleRange(localDate(2026, 12, 30), 25, 0);
      expect(new Date(r2.startMs)).toEqual(new Date(2026, 11, 25, 0, 0, 0, 0));
      expect(new Date(r2.endMs)).toEqual(new Date(2027, 0, 25, 0, 0, 0, 0));
      expect(r2.inclusiveEndDate).toEqual(new Date(2027, 0, 24, 0, 0, 0, 0));

      // Previous cycle offset (-1 from Dec 30) -> Nov 25 .. Dec 24
      const rPrev = getCycleRange(localDate(2026, 12, 30), 25, -1);
      expect(rPrev.startMs).toBe(r1.startMs);
      expect(rPrev.endMs).toBe(r1.endMs);
    });

    it('handles standard month start (day 1) including February non-leap and leap years', () => {
      const feb2026 = getCycleRange(localDate(2026, 2, 14), 1, 0);
      expect(new Date(feb2026.startMs)).toEqual(new Date(2026, 1, 1, 0, 0, 0, 0));
      expect(feb2026.inclusiveEndDate).toEqual(new Date(2026, 1, 28, 0, 0, 0, 0));

      const feb2024 = getCycleRange(localDate(2024, 2, 14), 1, 0);
      expect(feb2024.inclusiveEndDate).toEqual(new Date(2024, 1, 29, 0, 0, 0, 0));
    });

    it('supports cycleStartDay 29, 30, and 31 with contiguous clamping across short months', () => {
      // cycleStartDay=31 in 2026 (Feb has 28 days):
      // On Feb 15, 2026 -> cycle started Jan 31, ends exclusively Feb 28 (inclusive Feb 27)
      const janToFeb = getCycleRange(localDate(2026, 2, 15), 31, 0);
      expect(janToFeb.startDate).toEqual(new Date(2026, 0, 31, 0, 0, 0, 0));
      expect(new Date(janToFeb.endMs)).toEqual(new Date(2026, 1, 28, 0, 0, 0, 0));
      expect(janToFeb.inclusiveEndDate).toEqual(new Date(2026, 1, 27, 0, 0, 0, 0));

      // On Feb 28, 2026 (clamped payday for Feb!) -> cycle starts Feb 28, ends exclusively Mar 31
      const febToMar = getCycleRange(localDate(2026, 2, 28), 31, 0);
      expect(febToMar.startDate).toEqual(new Date(2026, 1, 28, 0, 0, 0, 0));
      expect(new Date(febToMar.endMs)).toEqual(new Date(2026, 2, 31, 0, 0, 0, 0));
      expect(febToMar.inclusiveEndDate).toEqual(new Date(2026, 2, 30, 0, 0, 0, 0));

      // Exact contiguity: janToFeb.endMs === febToMar.startMs
      expect(janToFeb.endMs).toBe(febToMar.startMs);

      // Next cycle from febToMar (+1) -> Mar 31 .. Apr 29 (Apr has 30 days -> ends exclusively Apr 30)
      const marToApr = getCycleRange(localDate(2026, 2, 28), 31, 1);
      expect(marToApr.startDate).toEqual(new Date(2026, 2, 31, 0, 0, 0, 0));
      expect(new Date(marToApr.endMs)).toEqual(new Date(2026, 3, 30, 0, 0, 0, 0));
      expect(marToApr.inclusiveEndDate).toEqual(new Date(2026, 3, 29, 0, 0, 0, 0));
      expect(febToMar.endMs).toBe(marToApr.startMs);

      // Leap year 2024: cycleStartDay=30 on Feb 29 -> starts Feb 29, ends exclusively Mar 30
      const leapFeb = getCycleRange(localDate(2024, 2, 29), 30, 0);
      expect(leapFeb.startDate).toEqual(new Date(2024, 1, 29, 0, 0, 0, 0));
      expect(new Date(leapFeb.endMs)).toEqual(new Date(2024, 2, 30, 0, 0, 0, 0));
    });
  });

  describe('summarizeCycle', () => {
    const categories: Category[] = [
      {
        id: 'makan',
        name: 'Makan',
        type: 'expense',
        iconKey: 'coffee',
        colorHex: '#E6485A',
        isArchived: false,
        sortOrder: 0,
        createdAt: 1,
      },
      {
        id: 'transport',
        name: 'Transport',
        type: 'expense',
        iconKey: 'car',
        colorHex: '#FFD166',
        isArchived: true, // archived category must still appear in historical reports
        sortOrder: 1,
        createdAt: 1,
      },
      {
        id: 'gaji',
        name: 'Gaji',
        type: 'income',
        iconKey: 'coin',
        colorHex: '#4CC97A',
        isArchived: false,
        sortOrder: 0,
        createdAt: 1,
      },
    ];

    it('aggregates income, expenses, transfer admin fees, and excludes transfer principal and out-of-range items', () => {
      const range = getCycleRange(localDate(2026, 12, 10), 25, 0); // Nov 25 .. Dec 24

      const txs: Transaction[] = [
        // Inside cycle: income 5.000.000
        {
          id: 't1',
          type: 'income',
          amount: 5_000_000,
          adminFee: 0,
          walletId: 'bca',
          toWalletId: null,
          categoryId: 'gaji',
          note: 'Gaji',
          occurredAt: localDate(2026, 11, 25, 9).getTime(),
          createdAt: 1,
          updatedAt: 1,
        },
        // Inside cycle: expense makan 600.000
        {
          id: 't2',
          type: 'expense',
          amount: 600_000,
          adminFee: 0,
          walletId: 'gopay',
          toWalletId: null,
          categoryId: 'makan',
          note: null,
          occurredAt: localDate(2026, 12, 1, 13).getTime(),
          createdAt: 1,
          updatedAt: 1,
        },
        // Inside cycle: expense archived category transport 395.000
        {
          id: 't3',
          type: 'expense',
          amount: 395_000,
          adminFee: 0,
          walletId: 'tunai',
          toWalletId: null,
          categoryId: 'transport',
          note: null,
          occurredAt: localDate(2026, 12, 24, 23).getTime(),
          createdAt: 1,
          updatedAt: 1,
        },
        // Inside cycle: transfer 1.000.000 with adminFee 5.000 (principal excluded, fee counted)
        {
          id: 't4',
          type: 'transfer',
          amount: 1_000_000,
          adminFee: 5_000,
          walletId: 'bca',
          toWalletId: 'gopay',
          categoryId: null,
          note: 'Top up',
          occurredAt: localDate(2026, 12, 5, 10).getTime(),
          createdAt: 1,
          updatedAt: 1,
        },
        // Outside cycle (Dec 25 00:00 -> next cycle)
        {
          id: 't5',
          type: 'expense',
          amount: 999_000,
          adminFee: 0,
          walletId: 'bca',
          toWalletId: null,
          categoryId: 'makan',
          note: 'Next cycle',
          occurredAt: new Date(2026, 11, 25, 0, 0, 0, 0).getTime(),
          createdAt: 1,
          updatedAt: 1,
        },
      ];

      const summary = summarizeCycle(txs, categories, range);

      expect(summary.totalIncome).toBe(5_000_000);
      // 600.000 + 395.000 + 5.000 (admin fee) = 1.000.000
      expect(summary.totalExpense).toBe(1_000_000);
      expect(summary.netCashflow).toBe(4_000_000);

      expect(summary.expenseBreakdown).toHaveLength(3);
      expect(summary.expenseBreakdown[0]).toMatchObject({
        categoryId: 'makan',
        total: 600_000,
        percentage: 60,
      });
      expect(summary.expenseBreakdown[1]).toMatchObject({
        categoryId: 'transport',
        name: 'Transport',
        total: 395_000,
        percentage: 39.5,
      });
      expect(summary.expenseBreakdown[2]).toMatchObject({
        categoryId: ADMIN_FEE_CATEGORY_ID,
        name: 'Biaya Admin',
        total: 5_000,
        percentage: 0.5,
      });
    });
  });
});
