import { useEffect, useState } from 'react';
import { getDateStringInTimezone } from '@oruva/shared';

const MIDNIGHT_CHECK_INTERVAL_MS = 60_000;

export function useTodayDate(timezone: string): string {
  const [todayDate, setTodayDate] = useState<string>(() =>
    getDateStringInTimezone(new Date(), timezone),
  );

  useEffect(() => {
    const syncToday = () => {
      const next = getDateStringInTimezone(new Date(), timezone);
      setTodayDate((prev) => (prev === next ? prev : next));
    };

    syncToday();

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        syncToday();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', syncToday);
    const intervalId = window.setInterval(syncToday, MIDNIGHT_CHECK_INTERVAL_MS);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', syncToday);
      window.clearInterval(intervalId);
    };
  }, [timezone]);

  return todayDate;
}
