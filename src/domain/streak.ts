import { Transaction } from './types';

export interface LoggingStreakResult {
  currentStreak: number;
  bestStreak: number;
}

export type HealthBarStatus = 'neutral' | 'healthy' | 'caution' | 'low';

export interface CycleHealthBarResult {
  ratio: number; // 0..1
  percent: number; // 0..100
  status: HealthBarStatus;
}

const MS_PER_DAY = 86_400_000;

function toLocalDayNumber(date: Date): number {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY);
}

export function calculateLoggingStreak(
  transactions: readonly Transaction[],
  today: Date = new Date(),
): LoggingStreakResult {
  const todayDay = toLocalDayNumber(today);
  const daySet = new Set<number>();

  for (const tx of transactions) {
    const txDay = toLocalDayNumber(new Date(tx.occurredAt));
    if (txDay <= todayDay) {
      daySet.add(txDay);
    }
  }

  if (daySet.size === 0) {
    return { currentStreak: 0, bestStreak: 0 };
  }

  const sortedDays = Array.from(daySet).sort((a, b) => a - b);

  let bestStreak = 1;
  let running = 1;
  for (let i = 1; i < sortedDays.length; i += 1) {
    if (sortedDays[i] === sortedDays[i - 1] + 1) {
      running += 1;
      if (running > bestStreak) {
        bestStreak = running;
      }
    } else {
      running = 1;
    }
  }

  // Keep streak alive through today if the user logged yesterday
  let cursor = daySet.has(todayDay) ? todayDay : daySet.has(todayDay - 1) ? todayDay - 1 : null;
  let currentStreak = 0;
  while (cursor !== null && daySet.has(cursor)) {
    currentStreak += 1;
    cursor -= 1;
  }

  return { currentStreak, bestStreak };
}

export function calculateCycleHealthBar(
  totalIncome: number,
  totalExpense: number,
): CycleHealthBarResult {
  if (totalIncome <= 0) {
    return { ratio: 0, percent: 0, status: 'neutral' };
  }

  const remaining = Math.max(0, totalIncome - totalExpense);
  const ratio = Math.min(1, remaining / totalIncome);
  const percent = Math.round(ratio * 100);

  if (percent >= 50) {
    return { ratio, percent, status: 'healthy' };
  }
  if (percent >= 20) {
    return { ratio, percent, status: 'caution' };
  }
  return { ratio, percent, status: 'low' };
}
