import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getLocalDayKey } from '../domain/dateFormat';

function msUntilNextLocalMidnight(): number {
  const now = new Date();
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0,
  );
  return Math.max(1000, nextMidnight.getTime() - now.getTime());
}

export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState(() => getLocalDayKey(Date.now()));

  useEffect(() => {
    const syncToday = () => {
      setTodayKey((prev) => {
        const next = getLocalDayKey(Date.now());
        return next === prev ? prev : next;
      });
    };

    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        syncToday();
      }
    });

    const midnightTimer = setTimeout(syncToday, msUntilNextLocalMidnight());

    return () => {
      sub.remove();
      clearTimeout(midnightTimer);
    };
  }, [todayKey]);

  return todayKey;
}
