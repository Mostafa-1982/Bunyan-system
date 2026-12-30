import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  query,
  limit,
} from 'firebase/firestore';
import { db, auth, handleFirestoreError, OperationType } from '../../../lib/firebase';
import {
  SharjahPlotRecord,
  MunicipalityReferencePoint,
  CoordinateChangeLog,
} from '../types';
import {
  buildValidatedPlotPayload,
  buildValidatedMunicipalityRefPayload,
  buildValidatedChangeLogPayload,
  parsePlotFromFirestore,
} from '../utils/firestoreValidation';
import { isValidSharjahCoord } from '../utils/coordinateConversion';

export function getActiveCloudUid(): string | null {
  return auth.currentUser?.uid || null;
}

export async function fetchUserPlotsFromCloud(userId: string): Promise<SharjahPlotRecord[]> {
  const path = `users/${userId}/plots`;
  try {
    const q = query(collection(db, 'users', userId, 'plots'), limit(100));
    const snap = await getDocs(q);
    const results: SharjahPlotRecord[] = [];
    snap.forEach((docSnap) => {
      const parsed = parsePlotFromFirestore(docSnap.data() as Record<string, unknown>, docSnap.id);
      if (parsed) results.push(parsed);
    });
    results.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return results;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function savePlotToCloud(plot: SharjahPlotRecord): Promise<SharjahPlotRecord> {
  const validated = buildValidatedPlotPayload(plot);
  const path = `users/${validated.userId}/plots/${validated.id}`;
  try {
    await setDoc(doc(db, 'users', validated.userId, 'plots', validated.id), {
      ...validated,
      synced: true,
    });
    return { ...validated, synced: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return validated;
  }
}

export async function deletePlotFromCloud(userId: string, plotId: string): Promise<void> {
  const path = `users/${userId}/plots/${plotId}`;
  try {
    await deleteDoc(doc(db, 'users', userId, 'plots', plotId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fetchMunicipalityRefsFromCloud(
  userId: string
): Promise<MunicipalityReferencePoint[]> {
  const path = `users/${userId}/municipalityReferencePoints`;
  try {
    const q = query(collection(db, 'users', userId, 'municipalityReferencePoints'), limit(30));
    const snap = await getDocs(q);
    const items: MunicipalityReferencePoint[] = [];
    snap.forEach((d) => {
      const data = d.data() as MunicipalityReferencePoint;
      if (data && isValidSharjahCoord(Number(data.latitude), Number(data.longitude))) {
        items.push({ ...data, synced: true });
      }
    });
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function saveMunicipalityRefToCloud(
  refPoint: MunicipalityReferencePoint
): Promise<MunicipalityReferencePoint> {
  const validated = buildValidatedMunicipalityRefPayload(refPoint);
  const path = `users/${validated.userId}/municipalityReferencePoints/${validated.id}`;
  try {
    await setDoc(
      doc(db, 'users', validated.userId, 'municipalityReferencePoints', validated.id),
      { ...validated, synced: true }
    );
    return { ...validated, synced: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
    return validated;
  }
}

export async function fetchCoordinateChangeLogsFromCloud(
  userId: string
): Promise<CoordinateChangeLog[]> {
  const path = `users/${userId}/coordinateChangeLog`;
  try {
    const q = query(collection(db, 'users', userId, 'coordinateChangeLog'), limit(100));
    const snap = await getDocs(q);
    const items: CoordinateChangeLog[] = [];
    snap.forEach((d) => {
      const data = d.data() as CoordinateChangeLog;
      if (data && data.id && data.recordId) {
        items.push({ ...data, synced: true });
      }
    });
    items.sort((a, b) => String(b.editedAt).localeCompare(String(a.editedAt)));
    return items;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
    return [];
  }
}

export async function appendCoordinateChangeLogToCloud(
  logEntry: CoordinateChangeLog
): Promise<CoordinateChangeLog> {
  const validated = buildValidatedChangeLogPayload(logEntry);
  const path = `users/${validated.userId}/coordinateChangeLog/${validated.id}`;
  try {
    await setDoc(
      doc(db, 'users', validated.userId, 'coordinateChangeLog', validated.id),
      { ...validated, synced: true }
    );
    return { ...validated, synced: true };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
    return validated;
  }
}
