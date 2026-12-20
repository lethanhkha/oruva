import type { QueryClient } from '@tanstack/react-query';

const DB_NAME = 'oruva-query-cache';
const STORE_NAME = 'cache';
const SNAPSHOT_KEY = 'snapshot';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
const PERSISTABLE_ROOT_KEYS = new Set(['today', 'habits', 'stats']);

interface PersistedEntry {
  queryKey: readonly unknown[];
  data: unknown;
  dataUpdatedAt: number;
}

interface PersistedSnapshot {
  updatedAt: number;
  entries: PersistedEntry[];
}

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readSnapshot(): Promise<PersistedSnapshot | null> {
  const db = await openCacheDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve((req.result as PersistedSnapshot | undefined) ?? null);
      req.onerror = () => resolve(null);
      tx.oncomplete = () => db.close();
    } catch {
      db.close();
      resolve(null);
    }
  });
}

async function writeSnapshot(snapshot: PersistedSnapshot): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(snapshot, SNAPSHOT_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function clearPersistedQueryCache(): Promise<void> {
  const db = await openCacheDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function hydrateQueryCache(queryClient: QueryClient): Promise<void> {
  const snapshot = await readSnapshot();
  if (!snapshot) return;
  if (Date.now() - snapshot.updatedAt > MAX_AGE_MS) {
    await clearPersistedQueryCache();
    return;
  }

  for (const entry of snapshot.entries) {
    if (queryClient.getQueryData(entry.queryKey) === undefined && entry.data !== undefined) {
      queryClient.setQueryData(entry.queryKey, entry.data, {
        updatedAt: entry.dataUpdatedAt,
      });
    }
  }
}

export function setupQueryCachePersistence(queryClient: QueryClient): () => void {
  let timerId: number | null = null;

  const flush = () => {
    const queries = queryClient.getQueryCache().getAll();
    const entries: PersistedEntry[] = [];
    for (const q of queries) {
      const rootKey = q.queryKey[0];
      if (
        typeof rootKey === 'string' &&
        PERSISTABLE_ROOT_KEYS.has(rootKey) &&
        q.state.status === 'success' &&
        q.state.data !== undefined
      ) {
        entries.push({
          queryKey: q.queryKey,
          data: q.state.data,
          dataUpdatedAt: q.state.dataUpdatedAt,
        });
      }
    }

    if (entries.length > 0) {
      void writeSnapshot({
        updatedAt: Date.now(),
        entries,
      });
    }
  };

  const unsubscribe = queryClient.getQueryCache().subscribe(() => {
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
    timerId = window.setTimeout(flush, 1000);
  });

  return () => {
    unsubscribe();
    if (timerId !== null) {
      window.clearTimeout(timerId);
    }
  };
}
