import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { getLocalDayKey } from '../domain/dateFormat';

export function useTodayKey(refreshTrigger?: unknown): string {
  const [todayKey, setTodayKey] = useState(() => getLocalDayKey(Date.now()));

  useEffect(() => {
    setTodayKey(getLocalDayKey(Date.now()));
  }, [refreshTrigger]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        setTodayKey(getLocalDayKey(Date.now()));
      }
    });
    return () => sub.remove();
  }, []);

  return todayKey;
}
