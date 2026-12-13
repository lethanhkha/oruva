import { ApiError } from '../api/http';

export type OfflineMutationKind = 'UPSERT_HABIT_LOG';

export interface OfflineQueueItem {
  /** Unique idempotency key for this mutation payload */
  id: string;
  /** Deduplication key `${habitId}::${date}` so repeated edits offline coalesce cleanly */
  dedupeKey: string;
  kind: OfflineMutationKind;
  habitId: string;
  date: string; // YYYY-MM-DD
  value: number;
  note?: string | null;
  createdAt: number;
  updatedAt: number;
  attempts: number;
}

export interface EnqueueUpsertHabitLogInput {
  habitId: string;
  date: string;
  value: number;
  note?: string | null;
}

export interface OfflineQueueStorage {
  getAll(): Promise<OfflineQueueItem[]>;
  get(dedupeKey: string): Promise<OfflineQueueItem | undefined>;
  put(item: OfflineQueueItem): Promise<void>;
  delete(dedupeKey: string): Promise<void>;
  clear(): Promise<void>;
}

export interface FlushQueueResult {
  synced: number;
  dropped: number;
  remaining: number;
  stoppedByNetwork: boolean;
}

const DB_NAME = 'oruva-offline-db';
const DB_VERSION = 1;
const STORE_NAME = 'pending_mutations';

function generateIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `oruva-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeHabitLogDedupeKey(habitId: string, date: string): string {
  return `${habitId}::${date}`;
}

export function isOfflineOrNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return true;
  }
  if (error instanceof ApiError && error.status === 0 && error.code === 'NETWORK_ERROR') {
    return true;
  }
  if (error instanceof TypeError && /fetch|network/i.test(error.message)) {
    return true;
  }
  return false;
}

export function createInMemoryOfflineStorage(): OfflineQueueStorage {
  const store = new Map<string, OfflineQueueItem>();

  return {
    async getAll() {
      return Array.from(store.values());
    },
    async get(dedupeKey) {
      return store.get(dedupeKey);
    },
    async put(item) {
      store.set(item.dedupeKey, { ...item });
    },
    async delete(dedupeKey) {
      store.delete(dedupeKey);
    },
    async clear() {
      store.clear();
    },
  };
}

function openOfflineDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'dedupeKey' });
        objectStore.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Không thể mở IndexedDB'));
  });
}

export function createIndexedDbOfflineStorage(): OfflineQueueStorage {
  if (typeof indexedDB === 'undefined') {
    return createInMemoryOfflineStorage();
  }

  let dbPromise: Promise<IDBDatabase> | null = null;
  const fallbackStorage = createInMemoryOfflineStorage();
  let useFallback = false;

  const getDb = async (): Promise<IDBDatabase | null> => {
    if (useFallback) return null;
    if (!dbPromise) {
      dbPromise = openOfflineDatabase().catch(() => {
        useFallback = true;
        return null as unknown as IDBDatabase;
      });
    }
    const db = await dbPromise;
    return useFallback ? null : db;
  };

  const withStore = async <T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>,
  ): Promise<T> => {
    const db = await getDb();
    if (!db) {
      throw new Error('IDB_UNAVAILABLE');
    }
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      const req = action(store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Lỗi truy vấn IndexedDB'));
    });
  };

  return {
    async getAll() {
      try {
        const result = await withStore<OfflineQueueItem[]>('readonly', (store) => store.getAll());
        return result ?? [];
      } catch {
        useFallback = true;
        return fallbackStorage.getAll();
      }
    },
    async get(dedupeKey) {
      try {
        return await withStore<OfflineQueueItem | undefined>('readonly', (store) =>
          store.get(dedupeKey),
        );
      } catch {
        useFallback = true;
        return fallbackStorage.get(dedupeKey);
      }
    },
    async put(item) {
      try {
        await withStore('readwrite', (store) => store.put(item));
      } catch {
        useFallback = true;
        await fallbackStorage.put(item);
      }
    },
    async delete(dedupeKey) {
      try {
        await withStore('readwrite', (store) => store.delete(dedupeKey));
      } catch {
        useFallback = true;
        await fallbackStorage.delete(dedupeKey);
      }
    },
    async clear() {
      try {
        await withStore('readwrite', (store) => store.clear());
      } catch {
        useFallback = true;
        await fallbackStorage.clear();
      }
    },
  };
}

export function createOfflineQueue(storage: OfflineQueueStorage = createIndexedDbOfflineStorage()) {
  const listeners = new Set<() => void>();
  let activeFlush: Promise<FlushQueueResult> | null = null;

  const notify = () => {
    for (const listener of listeners) {
      listener();
    }
  };

  const list = async (): Promise<OfflineQueueItem[]> => {
    const items = await storage.getAll();
    return [...items].sort((a, b) => a.createdAt - b.createdAt);
  };

  return {
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    list,

    async count(): Promise<number> {
      const items = await storage.getAll();
      return items.length;
    },

    async enqueueUpsertHabitLog(input: EnqueueUpsertHabitLogInput): Promise<OfflineQueueItem> {
      const dedupeKey = makeHabitLogDedupeKey(input.habitId, input.date);
      const existing = await storage.get(dedupeKey);
      const now = Date.now();

      const item: OfflineQueueItem = {
        id: generateIdempotencyKey(),
        dedupeKey,
        kind: 'UPSERT_HABIT_LOG',
        habitId: input.habitId,
        date: input.date,
        value: input.value,
        note: input.note !== undefined ? input.note : existing?.note,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
        attempts: 0,
      };

      await storage.put(item);
      notify();
      return item;
    },

    async remove(dedupeKey: string): Promise<void> {
      await storage.delete(dedupeKey);
      notify();
    },

    async clear(): Promise<void> {
      await storage.clear();
      notify();
    },

    async flush(executor: (item: OfflineQueueItem) => Promise<void>): Promise<FlushQueueResult> {
      if (activeFlush) {
        return activeFlush;
      }

      activeFlush = (async () => {
        let synced = 0;
        let dropped = 0;
        let stoppedByNetwork = false;

        const items = await list();
        for (const item of items) {
          try {
            await executor(item);
            // Only remove if item wasn't replaced with a newer edit while in-flight
            const latest = await storage.get(item.dedupeKey);
            if (!latest || latest.id === item.id) {
              await storage.delete(item.dedupeKey);
              notify();
            }
            synced += 1;
          } catch (error) {
            if (isOfflineOrNetworkError(error)) {
              stoppedByNetwork = true;
              break;
            }
            if (error instanceof ApiError) {
              // Session expired or server temporarily unavailable -> keep in queue for retry
              if (error.status === 401 || error.status >= 500) {
                stoppedByNetwork = true;
                break;
              }
              // Permanent client error (e.g. 400/404 habit deleted or archived) -> drop invalid item
              if (error.status >= 400 && error.status < 500) {
                await storage.delete(item.dedupeKey);
                notify();
                dropped += 1;
                continue;
              }
            }
            await storage.put({ ...item, attempts: item.attempts + 1, updatedAt: Date.now() });
            stoppedByNetwork = true;
            break;
          }
        }

        const remaining = (await storage.getAll()).length;
        return { synced, dropped, remaining, stoppedByNetwork };
      })().finally(() => {
        activeFlush = null;
      });

      return activeFlush;
    },
  };
}

export const offlineQueue = createOfflineQueue();
