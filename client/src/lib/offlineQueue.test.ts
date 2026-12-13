import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/http';
import {
  createInMemoryOfflineStorage,
  createOfflineQueue,
  type OfflineQueueItem,
} from './offlineQueue';

describe('Offline-First Queue (IndexedDB / Storage Layer)', () => {
  it('enqueues check-ins with timestamp & idempotency key and coalesces repeated edits on same habit+date', async () => {
    const queue = createOfflineQueue(createInMemoryOfflineStorage());
    const listener = vi.fn();
    const unsubscribe = queue.subscribe(listener);

    const first = await queue.enqueueUpsertHabitLog({
      habitId: 'habit-1',
      date: '2026-12-13',
      value: 1,
    });
    const second = await queue.enqueueUpsertHabitLog({
      habitId: 'habit-2',
      date: '2026-12-13',
      value: 250,
    });
    // Add note to habit-1 while offline -> coalesces into habit-1::2026-12-13 with fresh idempotency key
    const updatedFirst = await queue.enqueueUpsertHabitLog({
      habitId: 'habit-1',
      date: '2026-12-13',
      value: 1,
      note: 'Chạy 5km buổi sáng',
    });
    // Increment habit-2 value without overriding note
    await queue.enqueueUpsertHabitLog({
      habitId: 'habit-2',
      date: '2026-12-13',
      value: 500,
    });
    await queue.enqueueUpsertHabitLog({
      habitId: 'habit-3',
      date: '2026-12-13',
      value: 1,
    });

    expect(updatedFirst.id).not.toBe(first.id);
    expect(updatedFirst.createdAt).toBe(first.createdAt);
    expect(await queue.count()).toBe(3);

    const items = await queue.list();
    expect(items.map((i) => i.habitId)).toEqual(['habit-1', 'habit-2', 'habit-3']);
    expect(items[0]?.note).toBe('Chạy 5km buổi sáng');
    expect(items[1]?.value).toBe(500);
    expect(second.dedupeKey).toBe('habit-2::2026-12-13');
    expect(listener).toHaveBeenCalledTimes(5);

    unsubscribe();
  });

  it('flushes queued items sequentially when online and empties the queue', async () => {
    const queue = createOfflineQueue(createInMemoryOfflineStorage());

    await queue.enqueueUpsertHabitLog({ habitId: 'h-1', date: '2026-12-13', value: 1 });
    await queue.enqueueUpsertHabitLog({
      habitId: 'h-2',
      date: '2026-12-13',
      value: 20,
      note: 'Đọc xong chương 3',
    });
    await queue.enqueueUpsertHabitLog({ habitId: 'h-3', date: '2026-12-13', value: 1 });

    const executedOrder: string[] = [];
    const result = await queue.flush(async (item: OfflineQueueItem) => {
      executedOrder.push(`${item.habitId}:${item.value}:${item.note ?? ''}`);
    });

    expect(result).toEqual({
      synced: 3,
      dropped: 0,
      remaining: 0,
      stoppedByNetwork: false,
    });
    expect(executedOrder).toEqual(['h-1:1:', 'h-2:20:Đọc xong chương 3', 'h-3:1:']);
    expect(await queue.count()).toBe(0);
  });

  it('stops flushing on network error without losing remaining items and drops permanent 404 items', async () => {
    const queue = createOfflineQueue(createInMemoryOfflineStorage());

    await queue.enqueueUpsertHabitLog({ habitId: 'h-ok', date: '2026-12-13', value: 1 });
    await queue.enqueueUpsertHabitLog({ habitId: 'h-deleted', date: '2026-12-13', value: 1 });
    await queue.enqueueUpsertHabitLog({ habitId: 'h-net-drop', date: '2026-12-13', value: 1 });
    await queue.enqueueUpsertHabitLog({ habitId: 'h-after', date: '2026-12-13', value: 1 });

    const firstFlush = await queue.flush(async (item) => {
      if (item.habitId === 'h-deleted') {
        throw new ApiError(404, 'HABIT_NOT_FOUND', 'Không tìm thấy thói quen');
      }
      if (item.habitId === 'h-net-drop') {
        throw new ApiError(0, 'NETWORK_ERROR', 'Mất kết nối');
      }
    });

    expect(firstFlush).toEqual({
      synced: 1,
      dropped: 1,
      remaining: 2,
      stoppedByNetwork: true,
    });

    const remainingItems = await queue.list();
    expect(remainingItems.map((i) => i.habitId)).toEqual(['h-net-drop', 'h-after']);
  });
});
