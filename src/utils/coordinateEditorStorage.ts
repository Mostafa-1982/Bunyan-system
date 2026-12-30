import {
  CoordinateChangeLogEntry,
  MunicipalityReferenceId,
  MunicipalityReferencePoint,
} from '../types';
import { MUNICIPALITY_REFERENCE_POINTS } from '../data/municipalityReferencePoints';
import { latLngToUTM } from './coordinateConversion';
import { isValidWGS84Coordinate } from './sharjahBoundaries';
import { StorageAdapter } from './offlineSyncQueue';
export type { StorageAdapter };

const EDITOR_PREFIX = 'sci_coord_editor_v1';

export type CoordinateEditorOfflineOp =
  | {
      type: 'upsert_mun_ref';
      refId: MunicipalityReferenceId;
      override: MunicipalityReferencePoint;
      queuedAt: string;
    }
  | {
      type: 'append_changelog';
      logId: string;
      entry: CoordinateChangeLogEntry;
      queuedAt: string;
    };

function getDefaultStorage(): StorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Ignore restricted environment storage errors
  }
  return null;
}

function sanitizeScopeId(uid: string | null | undefined): string {
  if (!uid || typeof uid !== 'string' || !uid.trim()) {
    return 'guest';
  }
  return uid.trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
}

export function getMunOverridesKey(uid: string | null | undefined): string {
  return `${EDITOR_PREFIX}_${sanitizeScopeId(uid)}_mun_refs`;
}

export function getChangeLogKey(uid: string | null | undefined): string {
  return `${EDITOR_PREFIX}_${sanitizeScopeId(uid)}_changelog`;
}

export function getEditorQueueKey(uid: string | null | undefined): string {
  return `${EDITOR_PREFIX}_${sanitizeScopeId(uid)}_queue`;
}

export function loadMunicipalityOverrides(
  uid: string | null | undefined,
  storage: StorageAdapter | null = getDefaultStorage()
): Record<string, MunicipalityReferencePoint> {
  if (!storage) return {};
  try {
    const raw = storage.getItem(getMunOverridesKey(uid));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};

    const validMap: Record<string, MunicipalityReferencePoint> = {};
    const validIds = new Set(MUNICIPALITY_REFERENCE_POINTS.map((m) => m.id));

    for (const [id, item] of Object.entries(parsed)) {
      if (!validIds.has(id as MunicipalityReferenceId)) continue;
      if (!item || typeof item !== 'object') continue;
      const obj = item as Partial<MunicipalityReferencePoint>;
      if (
        typeof obj.latitude !== 'number' ||
        typeof obj.longitude !== 'number' ||
        !isValidWGS84Coordinate(obj.latitude, obj.longitude)
      ) {
        continue;
      }
      const base = MUNICIPALITY_REFERENCE_POINTS.find((m) => m.id === id);
      if (!base) continue;
      const utm = latLngToUTM(obj.latitude, obj.longitude);
      validMap[id] = {
        ...base,
        latitude: Number(obj.latitude.toFixed(7)),
        longitude: Number(obj.longitude.toFixed(7)),
        easting: typeof obj.easting === 'number' ? obj.easting : utm.easting,
        northing: typeof obj.northing === 'number' ? obj.northing : utm.northing,
        isUserModified: obj.isUserModified ?? true,
        updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : undefined,
        userId: typeof obj.userId === 'string' ? obj.userId : undefined,
        synced: typeof obj.synced === 'boolean' ? obj.synced : false,
      };
    }

    return validMap;
  } catch {
    return {};
  }
}

export function saveMunicipalityOverrides(
  uid: string | null | undefined,
  overrides: Record<string, MunicipalityReferencePoint>,
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(getMunOverridesKey(uid), JSON.stringify(overrides));
  } catch {
    // Ignore quota errors
  }
}

export function loadCoordinateChangeLog(
  uid: string | null | undefined,
  storage: StorageAdapter | null = getDefaultStorage()
): CoordinateChangeLogEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getChangeLogKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const valid = parsed.filter(
      (item): item is CoordinateChangeLogEntry =>
        Boolean(item) &&
        typeof item === 'object' &&
        typeof item.id === 'string' &&
        typeof item.recordId === 'string' &&
        typeof item.previousLat === 'number' &&
        typeof item.previousLng === 'number' &&
        typeof item.newLat === 'number' &&
        typeof item.newLng === 'number' &&
        typeof item.editedAt === 'string'
    );
    valid.sort(
      (a, b) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime()
    );
    return valid;
  } catch {
    return [];
  }
}

export function saveCoordinateChangeLog(
  uid: string | null | undefined,
  entries: CoordinateChangeLogEntry[],
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    const dedup = new Map<string, CoordinateChangeLogEntry>();
    for (const item of entries) {
      dedup.set(item.id, item);
    }
    const sorted = Array.from(dedup.values()).sort(
      (a, b) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime()
    );
    storage.setItem(getChangeLogKey(uid), JSON.stringify(sorted.slice(0, 500)));
  } catch {
    // Ignore quota errors
  }
}

export function loadEditorOfflineQueue(
  uid: string | null | undefined,
  storage: StorageAdapter | null = getDefaultStorage()
): CoordinateEditorOfflineOp[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(getEditorQueueKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (op): op is CoordinateEditorOfflineOp =>
        Boolean(op) &&
        typeof op === 'object' &&
        (op.type === 'upsert_mun_ref' || op.type === 'append_changelog')
    );
  } catch {
    return [];
  }
}

function saveEditorOfflineQueue(
  uid: string | null | undefined,
  queue: CoordinateEditorOfflineOp[],
  storage: StorageAdapter | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    if (queue.length === 0) {
      storage.removeItem(getEditorQueueKey(uid));
    } else {
      storage.setItem(getEditorQueueKey(uid), JSON.stringify(queue));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function enqueueEditorOfflineOperation(
  uid: string,
  op: CoordinateEditorOfflineOp,
  storage: StorageAdapter | null = getDefaultStorage()
): CoordinateEditorOfflineOp[] {
  const existing = loadEditorOfflineQueue(uid, storage);
  let next: CoordinateEditorOfflineOp[];
  if (op.type === 'upsert_mun_ref') {
    next = existing.filter(
      (item) => !(item.type === 'upsert_mun_ref' && item.refId === op.refId)
    );
    next.push(op);
  } else {
    next = existing.filter(
      (item) => !(item.type === 'append_changelog' && item.logId === op.logId)
    );
    next.push(op);
  }
  saveEditorOfflineQueue(uid, next, storage);
  return next;
}

export interface EditorQueueExecutors {
  upsertMunRef: (
    uid: string,
    override: MunicipalityReferencePoint
  ) => Promise<MunicipalityReferencePoint>;
  appendChangeLog: (
    uid: string,
    entry: CoordinateChangeLogEntry
  ) => Promise<CoordinateChangeLogEntry>;
}

export async function flushEditorOfflineQueue(
  uid: string,
  executors: EditorQueueExecutors,
  storage: StorageAdapter | null = getDefaultStorage()
): Promise<{
  flushedCount: number;
  remainingQueue: CoordinateEditorOfflineOp[];
}> {
  const queue = loadEditorOfflineQueue(uid, storage);
  if (queue.length === 0) {
    return { flushedCount: 0, remainingQueue: [] };
  }

  const remaining: CoordinateEditorOfflineOp[] = [];
  let flushedCount = 0;

  for (let i = 0; i < queue.length; i++) {
    const op = queue[i];
    try {
      if (op.type === 'upsert_mun_ref') {
        await executors.upsertMunRef(uid, { ...op.override, synced: true });
      } else {
        await executors.appendChangeLog(uid, { ...op.entry, synced: true });
      }
      flushedCount++;
    } catch {
      remaining.push(...queue.slice(i));
      break;
    }
  }

  saveEditorOfflineQueue(uid, remaining, storage);
  return { flushedCount, remainingQueue: remaining };
}

export function mergeCoordinateChangeLogs(
  remoteLogs: CoordinateChangeLogEntry[],
  localLogs: CoordinateChangeLogEntry[],
  pendingQueue: CoordinateEditorOfflineOp[]
): CoordinateChangeLogEntry[] {
  const byId = new Map<string, CoordinateChangeLogEntry>();

  for (const l of localLogs) {
    byId.set(l.id, l);
  }
  for (const r of remoteLogs) {
    byId.set(r.id, { ...r, synced: true });
  }
  for (const op of pendingQueue) {
    if (op.type === 'append_changelog') {
      byId.set(op.entry.id, { ...op.entry, synced: false });
    }
  }

  return Array.from(byId.values()).sort(
    (a, b) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime()
  );
}
