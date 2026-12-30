import { calculateCycleHealthBar, calculateLoggingStreak } from '../../src/domain/streak';
import { Transaction } from '../../src/domain/types';

const txAt = (id: string, year: number, month1Based: number, day: number, hour = 10): Transaction => {
  const ts = new Date(year, month1Based - 1, day, hour, 0, 0, 0).getTime();
  return {
    id,
    type: 'expense',
    amount: 10000,
    adminFee: 0,
    walletId: 'w1',
    toWalletId: null,
    categoryId: 'c1',
    note: null,
    occurredAt: ts,
    createdAt: ts,
    updatedAt: ts,
  };
};

describe('domain/streak', () => {
  describe('calculateLoggingStreak', () => {
    const today = new Date(2026, 11, 30, 14, 0, 0, 0); // 2026-12-30

    it('returns zero for empty transactions', () => {
      expect(calculateLoggingStreak([], today)).toEqual({ currentStreak: 0, bestStreak: 0 });
    });

    it('counts consecutive days including today and deduplicates multiple logs on the same day', () => {
      const txs = [
        txAt('1', 2026, 12, 28, 9),
        txAt('2', 2026, 12, 29, 12),
        txAt('3', 2026, 12, 29, 19), // duplicate day
        txAt('4', 2026, 12, 30, 8),
      ];
      expect(calculateLoggingStreak(txs, today)).toEqual({ currentStreak: 3, bestStreak: 3 });
    });

    it('keeps current streak alive if user logged yesterday but not yet today', () => {
      const txs = [
        txAt('1', 2026, 12, 27),
        txAt('2', 2026, 12, 28),
        txAt('3', 2026, 12, 29),
      ];
      expect(calculateLoggingStreak(txs, today)).toEqual({ currentStreak: 3, bestStreak: 3 });
    });

    it('resets currentStreak when gap exceeds 1 day, preserves bestStreak, and ignores future dates', () => {
      const txs = [
        // Old 4-day run: Dec 10..13
        txAt('1', 2026, 12, 10),
        txAt('2', 2026, 12, 11),
        txAt('3', 2026, 12, 12),
        txAt('4', 2026, 12, 13),
        // Last log was Dec 27 (3 days before Dec 30 -> streak broken)
        txAt('5', 2026, 12, 27),
        // Future dated transaction (Dec 31 & Jan 1) must be excluded
        txAt('6', 2026, 12, 31),
        txAt('7', 2027, 1, 1),
      ];
      expect(calculateLoggingStreak(txs, today)).toEqual({ currentStreak: 0, bestStreak: 4 });
    });

    it('repairs streak when a missed day is backdated via occurredAt', () => {
      const txs = [
        txAt('1', 2026, 12, 28),
        // Backdated Dec 29 created on Dec 30
        {
          ...txAt('2', 2026, 12, 29),
          createdAt: today.getTime(),
        },
        txAt('3', 2026, 12, 30),
      ];
      expect(calculateLoggingStreak(txs, today)).toEqual({ currentStreak: 3, bestStreak: 3 });
    });
  });

  describe('calculateCycleHealthBar', () => {
    it('returns neutral when income is zero to avoid division by zero', () => {
      expect(calculateCycleHealthBar(0, 250_000)).toEqual({
        ratio: 0,
        percent: 0,
        status: 'neutral',
      });
    });

    it('classifies healthy (>=50%), caution (20-49%), and low (<20% / overspent)', () => {
      expect(calculateCycleHealthBar(5_000_000, 1_500_000)).toEqual({
        ratio: 0.7,
        percent: 70,
        status: 'healthy',
      });
      expect(calculateCycleHealthBar(5_000_000, 3_500_000)).toEqual({
        ratio: 0.3,
        percent: 30,
        status: 'caution',
      });
      expect(calculateCycleHealthBar(5_000_000, 4_500_000)).toEqual({
        ratio: 0.1,
        percent: 10,
        status: 'low',
      });
      expect(calculateCycleHealthBar(1_000_000, 1_500_000)).toEqual({
        ratio: 0,
        percent: 0,
        status: 'low',
      });
    });
  });
});
