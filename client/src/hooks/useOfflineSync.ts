import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { UpsertLogResponseDto } from '@oruva/shared';
import { HABITS_QUERY_KEY, TODAY_QUERY_KEY } from '@/api/habits';
import { apiFetch } from '@/api/http';
import { STATS_QUERY_KEY } from '@/api/stats';
import { useToast } from '@/components/ui';
import { offlineQueue, type OfflineQueueItem } from '@/lib/offlineQueue';

export interface OfflineSyncState {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  syncNow: () => Promise<void>;
}

async function executeQueuedItem(item: OfflineQueueItem): Promise<void> {
  if (item.kind === 'UPSERT_HABIT_LOG') {
    await apiFetch<UpsertLogResponseDto>(
      `/api/v1/habits/${encodeURIComponent(item.habitId)}/logs/${encodeURIComponent(item.date)}`,
      {
        method: 'PUT',
        headers: {
          'X-Idempotency-Key': item.id,
        },
        body: JSON.stringify(
          item.note !== undefined ? { value: item.value, note: item.note } : { value: item.value },
        ),
      },
    );
  }
}

export function useOfflineSync(enabled = true): OfflineSyncState {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );
  const [pendingCount, setPendingCount] = useState<number>(0);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const syncingRef = useRef<boolean>(false);

  const refreshCount = useCallback(async () => {
    const count = await offlineQueue.count();
    setPendingCount(count);
    return count;
  }, []);

  const syncNow = useCallback(async () => {
    if (!enabled || syncingRef.current) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    const currentCount = await offlineQueue.count();
    if (currentCount === 0) {
      setPendingCount(0);
      return;
    }

    syncingRef.current = true;
    setIsSyncing(true);
    try {
      const result = await offlineQueue.flush(executeQueuedItem);
      setPendingCount(result.remaining);

      if (result.synced > 0) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY }),
        ]);

        showToast({
          tone: 'success',
          message: `Đã đồng bộ thành công ${result.synced} thao tác ngoại tuyến.`,
        });
      }
    } finally {
      syncingRef.current = false;
      setIsSyncing(false);
    }
  }, [enabled, queryClient, showToast]);

  // Subscribe to IndexedDB queue changes
  useEffect(() => {
    void refreshCount();
    return offlineQueue.subscribe(() => {
      void refreshCount();
    });
  }, [refreshCount]);

  // Listen to browser online/offline events & auto-flush when back online
  useEffect(() => {
    if (!enabled) return;

    const handleOnline = () => {
      setIsOnline(true);
      void syncNow();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // If app opens while online with leftover queued items from a previous offline session, flush immediately
    if (typeof navigator === 'undefined' || navigator.onLine) {
      void syncNow();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [enabled, syncNow]);

  return {
    isOnline,
    pendingCount,
    isSyncing,
    syncNow,
  };
}
