import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  onSnapshot,
  Unsubscribe,
  writeBatch,
} from 'firebase/firestore';
import { db, auth, OperationType, handleFirestoreError } from './firebase';
import {
  SavedPlotRecord,
  AppSettings,
  MunicipalityReferencePoint,
  CoordinateChangeLogEntry,
} from '../types';
import {
  buildValidatedCoordinateChangeLogPayload,
  buildValidatedMunicipalityRefPayload,
  buildValidatedPlotPayload,
  parseCoordinateChangeLogFromFirestore,
  parseMunicipalityRefFromFirestore,
  parsePlotFromFirestore,
} from '../utils/firestoreValidation';

/**
 * Get active authenticated user UID
 */
export function getCurrentUserId(): string | null {
  return auth.currentUser?.uid || null;
}

/**
 * Subscribe to real-time plot updates from Cloud Firestore.
 * Corrupted or unvalidated records are quarantined and skipped rather than coerced to (0, 0).
 */
export function subscribeToPlotHistory(
  userId: string,
  onUpdate: (plots: SavedPlotRecord[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const collectionPath = `users/${userId}/plots`;
  const plotsRef = collection(db, 'users', userId, 'plots');

  return onSnapshot(
    plotsRef,
    (snapshot) => {
      const records: SavedPlotRecord[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = parsePlotFromFirestore(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed.valid) {
          records.push(parsed.record);
        } else {
          console.warn(
            `Quarantined invalid Firestore plot record [${parsed.docId}]: ${parsed.reason}`
          );
        }
      });

      // Sort by updatedAt descending
      records.sort(
        (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
      onUpdate(records);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, collectionPath);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

/**
 * Fetch all plots for user once from Firestore with post-read validation.
 */
export async function getPlotsFromFirestore(userId: string): Promise<SavedPlotRecord[]> {
  const collectionPath = `users/${userId}/plots`;
  try {
    const plotsRef = collection(db, 'users', userId, 'plots');
    const snapshot = await getDocs(plotsRef);
    const records: SavedPlotRecord[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parsePlotFromFirestore(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed.valid) {
        records.push(parsed.record);
      } else {
        console.warn(
          `Quarantined invalid Firestore plot record [${parsed.docId}]: ${parsed.reason}`
        );
      }
    });

    records.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return records;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, collectionPath);
  }
}

/**
 * Save or update a plot record in Cloud Firestore with pre-write coordinate & classification validation.
 */
export async function savePlotToFirestore(
  userId: string,
  record: SavedPlotRecord
): Promise<SavedPlotRecord> {
  const { payload, normalizedRecord } = buildValidatedPlotPayload(userId, record);
  const docPath = `users/${userId}/plots/${normalizedRecord.id}`;
  try {
    const docRef = doc(db, 'users', userId, 'plots', normalizedRecord.id);
    await setDoc(docRef, payload, { merge: true });
    return normalizedRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

/**
 * Delete a single plot record from Cloud Firestore
 */
export async function deletePlotFromFirestore(userId: string, plotId: string): Promise<void> {
  const cleanId = plotId.replace(/[^a-zA-Z0-9_\-]/g, '_');
  const docPath = `users/${userId}/plots/${cleanId}`;
  try {
    const docRef = doc(db, 'users', userId, 'plots', cleanId);
    await deleteDoc(docRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

/**
 * Clear all plots for user in Cloud Firestore
 */
export async function clearAllPlotsFromFirestore(userId: string): Promise<void> {
  const collectionPath = `users/${userId}/plots`;
  try {
    const plotsRef = collection(db, 'users', userId, 'plots');
    const snapshot = await getDocs(plotsRef);
    const batch = writeBatch(db);
    snapshot.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, collectionPath);
  }
}

/**
 * Subscribe to project settings in Cloud Firestore
 */
export function subscribeToProjectSettings(
  userId: string,
  onUpdate: (settings: Partial<AppSettings>) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const docPath = `users/${userId}/settings/preferences`;
  const settingsRef = doc(db, 'users', userId, 'settings', 'preferences');

  return onSnapshot(
    settingsRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        onUpdate({
          language: data.language,
          theme: data.theme,
          officeName: data.officeName,
          defaultMapApp: data.defaultMapApp,
          hasDismissedPWA: data.hasDismissedPWA,
        });
      }
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, docPath);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

/**
 * Save project settings into Cloud Firestore
 */
export async function saveSettingsToFirestore(
  userId: string,
  settings: AppSettings
): Promise<void> {
  const docPath = `users/${userId}/settings/preferences`;
  try {
    const settingsRef = doc(db, 'users', userId, 'settings', 'preferences');
    const payload = {
      language: settings.language,
      theme: settings.theme,
      officeName: String(settings.officeName || 'مكتب المقاولات').slice(0, 150),
      defaultMapApp: settings.defaultMapApp,
      hasDismissedPWA: !!settings.hasDismissedPWA,
      userId,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(settingsRef, payload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

/**
 * Save user-edited municipality building reference override to Cloud Firestore
 */
export async function saveMunicipalityRefToFirestore(
  userId: string,
  ref: MunicipalityReferencePoint
): Promise<MunicipalityReferencePoint> {
  const { payload, normalizedRef } = buildValidatedMunicipalityRefPayload(userId, ref);
  const docPath = `users/${userId}/municipalityReferencePoints/${normalizedRef.id}`;
  try {
    const docRef = doc(db, 'users', userId, 'municipalityReferencePoints', normalizedRef.id);
    await setDoc(docRef, payload, { merge: true });
    return normalizedRef;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function getMunicipalityRefsFromFirestore(
  userId: string
): Promise<MunicipalityReferencePoint[]> {
  const collectionPath = `users/${userId}/municipalityReferencePoints`;
  try {
    const colRef = collection(db, 'users', userId, 'municipalityReferencePoints');
    const snapshot = await getDocs(colRef);
    const items: MunicipalityReferencePoint[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseMunicipalityRefFromFirestore(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed.valid) {
        items.push(parsed.reference);
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, collectionPath);
  }
}

export function subscribeToMunicipalityRefs(
  userId: string,
  onUpdate: (refs: MunicipalityReferencePoint[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const collectionPath = `users/${userId}/municipalityReferencePoints`;
  const colRef = collection(db, 'users', userId, 'municipalityReferencePoints');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: MunicipalityReferencePoint[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = parseMunicipalityRefFromFirestore(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed.valid) {
          items.push(parsed.reference);
        }
      });
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, collectionPath);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

/**
 * Append an immutable CoordinateChangeLogEntry (never overwrites existing log IDs)
 */
export async function appendCoordinateChangeLogToFirestore(
  userId: string,
  entry: CoordinateChangeLogEntry
): Promise<CoordinateChangeLogEntry> {
  const { payload, normalizedEntry } = buildValidatedCoordinateChangeLogPayload(userId, entry);
  const docPath = `users/${userId}/coordinateChangeLog/${normalizedEntry.id}`;
  try {
    const docRef = doc(db, 'users', userId, 'coordinateChangeLog', normalizedEntry.id);
    await setDoc(docRef, payload);
    return normalizedEntry;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function getCoordinateChangeLogFromFirestore(
  userId: string
): Promise<CoordinateChangeLogEntry[]> {
  const collectionPath = `users/${userId}/coordinateChangeLog`;
  try {
    const colRef = collection(db, 'users', userId, 'coordinateChangeLog');
    const snapshot = await getDocs(colRef);
    const items: CoordinateChangeLogEntry[] = [];
    snapshot.forEach((docSnap) => {
      const parsed = parseCoordinateChangeLogFromFirestore(
        docSnap.id,
        docSnap.data() as Record<string, unknown>
      );
      if (parsed.valid) {
        items.push(parsed.entry);
      }
    });
    items.sort((a, b) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime());
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, collectionPath);
  }
}

export function subscribeToCoordinateChangeLog(
  userId: string,
  onUpdate: (entries: CoordinateChangeLogEntry[]) => void,
  onError?: (error: Error) => void
): Unsubscribe {
  const collectionPath = `users/${userId}/coordinateChangeLog`;
  const colRef = collection(db, 'users', userId, 'coordinateChangeLog');

  return onSnapshot(
    colRef,
    (snapshot) => {
      const items: CoordinateChangeLogEntry[] = [];
      snapshot.forEach((docSnap) => {
        const parsed = parseCoordinateChangeLogFromFirestore(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        );
        if (parsed.valid) {
          items.push(parsed.entry);
        }
      });
      items.sort((a, b) => new Date(b.editedAt).getTime() - new Date(a.editedAt).getTime());
      onUpdate(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, collectionPath);
      } catch (e) {
        if (onError && e instanceof Error) onError(e);
      }
    }
  );
}

