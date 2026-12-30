import { SavedPlotRecord } from '../types';
import { parsePlotFromFirestore } from './firestoreValidation';

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type OfflineQueueOperation =
  | {
      type: 'upsert';
      plotId: string;
      record: SavedPlotRecord;
      queuedAt: string;
    }
  | {
      type: 'delete';
      plotId: string;
      queuedAt: string;
    }
  | {
      type: 'clear';
      queuedAt: string;
    };

const KEY_PREFIX = 'sci_offline_v1';

function getDefaultStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore storage access errors in restricted environments
  }
  return null;
}

function sanitizeScopeId(uid: string | null | undefined): string {
  if (!uid || typeof uid !== 'string' || !uid.trim()) {
    return 'guest';
  }
  return uid.trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function getCachedPlotsKey(uid: string | null | undefined): string {
  return `${KEY_PREFIX}_${sanitizeScopeId(uid)}_plots`;
}

export function getPendingQueueKey(uid: string | null | undefined): string {
  return `${KEY_PREFIX}_${sanitizeScopeId(uid)}_queue`;
}

/**
 * Loads validated plot records cached for a specific user UID (or 'guest').
 * Corrupted or invalid records are safely quarantined/discarded.
 */
export function loadCachedPlots(
  uid: string | null | undefined,
  storage: StorageAdapter | null = getDefaultStorage()
): SavedPlotRecord[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getCachedPlotsKey(uid));
    if (!raw) return [];
    const parsedJson = JSON.parse(raw);
    if (!Array.isArray(parsedJson)) return [];

    const validRecords: SavedPlotRecord[] = [];
    for (const item of parsedJson) {
      if (!item || typeof item !== 'object') continue;
      const obj = item as Record<string, unknown>;
      const id = typeof obj.id === 'string' && obj.id ? obj.id : '';
      if (!id) continue;

      const parsed = parsePlotFromFirestore(id, {
        ...obj,
        userId: typeof obj.userId === 'string' && obj.userId ? obj.userId : sanitizeScopeId(uid),
      });
      if (parsed.valid) {
        validRecords.push({
          ...parsed.record,
          synced: typeof obj.synced === 'boolean' ? obj.synced : parsed.record.synced,
        });
      }
    }

    validRecords.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return validRecords;
  } catch {
    return [];
  }
}

export function saveCachedPlots(
  uid: string | null | undefined,
  plots: SavedPlotRecord[],
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(getCachedPlotsKey(uid), JSON.stringify(plots.slice(0, 500)));
  } catch {
    // Ignore quota or restricted storage errors gracefully
  }
}

export function loadPendingQueue(
  uid: string | null | undefined,
  storage: StorageAdapter | null = getDefaultStorage()
): OfflineQueueOperation[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getPendingQueueKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (op): op is OfflineQueueOperation =>
        op &&
        typeof op === 'object' &&
        (op.type === 'upsert' || op.type === 'delete' || op.type === 'clear')
    );
  } catch {
    return [];
  }
}

function savePendingQueue(
  uid: string | null | undefined,
  queue: OfflineQueueOperation[],
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    if (queue.length === 0) {
      storage.removeItem(getPendingQueueKey(uid));
    } else {
      storage.setItem(getPendingQueueKey(uid), JSON.stringify(queue));
    }
  } catch {
    // Ignore quota or restricted storage errors gracefully
  }
}

export function enqueueOfflineOperation(
  uid: string,
  op: OfflineQueueOperation,
  storage: StorageAdapter | null = getDefaultStorage()
): OfflineQueueOperation[] {
  const existing = loadPendingQueue(uid, storage);
  let next: OfflineQueueOperation[];

  if (op.type === 'clear') {
    next = [op];
  } else {
    // Remove superseded operations for the same plotId
    next = existing.filter(
      (item) => item.type === 'clear' || item.plotId !== op.plotId
    );
    next.push(op);
  }

  savePendingQueue(uid, next, storage);
  return next;
}

export interface OfflineFlushExecutors {
  upsert: (uid: string, record: SavedPlotRecord) => Promise<SavedPlotRecord>;
  remove: (uid: string, plotId: string) => Promise<void>;
  clear: (uid: string) => Promise<void>;
}

export async function flushOfflineQueue(
  uid: string,
  executors: OfflineFlushExecutors,
  storage: StorageAdapter | null = getDefaultStorage()
): Promise<{
  flushedCount: number;
  remainingQueue: OfflineQueueOperation[];
}> {
  const queue = loadPendingQueue(uid, storage);
  if (queue.length === 0) {
    return { flushedCount: 0, remainingQueue: [] };
  }

  const remaining: OfflineQueueOperation[] = [];
  let flushedCount = 0;

  for (let i = 0; i < queue.length; i++) {
    const op = queue[i];
    try {
      if (op.type === 'clear') {
        await executors.clear(uid);
      } else if (op.type === 'upsert') {
        await executors.upsert(uid, { ...op.record, synced: true });
      } else if (op.type === 'delete') {
        await executors.remove(uid, op.plotId);
      }
      flushedCount++;
    } catch {
      // Keep this and any subsequent operations queued in order
      remaining.push(...queue.slice(i));
      break;
    }
  }

  savePendingQueue(uid, remaining, storage);
  return { flushedCount, remainingQueue: remaining };
}

/**
 * Merges remote Firestore records with locally cached / pending-sync records
 * without duplicating or losing unsynced offline operations.
 */
export function mergeRemoteWithOfflineState(
  remotePlots: SavedPlotRecord[],
  cachedPlots: SavedPlotRecord[],
  pendingQueue: OfflineQueueOperation[]
): SavedPlotRecord[] {
  const hasClear = pendingQueue.some((op) => op.type === 'clear');
  const deletedIds = new Set(
    pendingQueue.filter((op) => op.type === 'delete').map((op) => op.plotId)
  );
  const pendingUpserts = new Map<string, SavedPlotRecord>();
  for (const op of pendingQueue) {
    if (op.type === 'upsert') {
      pendingUpserts.set(op.plotId, { ...op.record, synced: false });
    }
  }

  const byId = new Map<string, SavedPlotRecord>();

  if (!hasClear) {
    for (const remote of remotePlots) {
      if (!deletedIds.has(remote.id)) {
        byId.set(remote.id, { ...remote, synced: true });
      }
    }
  } else {
    // Only keep cached records created after clear (represented in pendingUpserts or non-deleted local cache)
    for (const cached of cachedPlots) {
      if (!deletedIds.has(cached.id)) {
        byId.set(cached.id, cached);
      }
    }
  }

  // Apply queued upserts on top so offline edits win until synced
  for (const [id, rec] of pendingUpserts.entries()) {
    if (!deletedIds.has(id)) {
      byId.set(id, rec);
    }
  }

  const merged = Array.from(byId.values());
  merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  return merged;
}
