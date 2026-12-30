import {
  SharjahPlotRecord,
  MunicipalityReferencePoint,
  CoordinateChangeLog,
  OfflineSyncOperation,
} from '../types';

function getScope(uid?: string | null): string {
  return uid ? uid.replace(/[^a-zA-Z0-9_\-]/g, '_') : 'guest';
}

export function readOfflinePlots(uid?: string | null): SharjahPlotRecord[] {
  try {
    const raw = localStorage.getItem(`sci_offline_v1_${getScope(uid)}_plots`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflinePlots(plots: SharjahPlotRecord[], uid?: string | null): void {
  try {
    localStorage.setItem(`sci_offline_v1_${getScope(uid)}_plots`, JSON.stringify(plots));
  } catch {
    // ignore quota error
  }
}

export function readOfflineMunicipalityRefs(uid?: string | null): MunicipalityReferencePoint[] {
  try {
    const raw = localStorage.getItem(`sci_offline_v1_${getScope(uid)}_muns`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineMunicipalityRefs(
  refs: MunicipalityReferencePoint[],
  uid?: string | null
): void {
  try {
    localStorage.setItem(`sci_offline_v1_${getScope(uid)}_muns`, JSON.stringify(refs));
  } catch {
    // ignore
  }
}

export function readOfflineChangeLogs(uid?: string | null): CoordinateChangeLog[] {
  try {
    const raw = localStorage.getItem(`sci_offline_v1_${getScope(uid)}_logs`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineChangeLogs(logs: CoordinateChangeLog[], uid?: string | null): void {
  try {
    localStorage.setItem(`sci_offline_v1_${getScope(uid)}_logs`, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

export function readOfflineQueue(uid?: string | null): OfflineSyncOperation[] {
  try {
    const raw = localStorage.getItem(`sci_offline_v1_${getScope(uid)}_queue`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeOfflineQueue(queue: OfflineSyncOperation[], uid?: string | null): void {
  try {
    localStorage.setItem(`sci_offline_v1_${getScope(uid)}_queue`, JSON.stringify(queue));
  } catch {
    // ignore
  }
}

export function enqueueOfflineOp(op: OfflineSyncOperation, uid?: string | null): OfflineSyncOperation[] {
  const queue = readOfflineQueue(uid);
  const filtered = queue.filter(
    (item) => !(item.collection === op.collection && item.docId === op.docId)
  );
  const next = [...filtered, op];
  writeOfflineQueue(next, uid);
  return next;
}
