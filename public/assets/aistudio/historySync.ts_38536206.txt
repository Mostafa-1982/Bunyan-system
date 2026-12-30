import { SavedPlotRecord, LocationResult } from '../types';
import {
  savePlotToFirestore,
  deletePlotFromFirestore,
  clearAllPlotsFromFirestore,
  getPlotsFromFirestore,
  getCurrentUserId,
} from './firestoreStorage';

/**
 * Get plot history from Cloud Firestore
 */
export async function getFirestorePlotHistory(): Promise<SavedPlotRecord[]> {
  const uid = getCurrentUserId();
  if (!uid) return [];
  try {
    return await getPlotsFromFirestore(uid);
  } catch (e) {
    console.error('Error reading plot history from Cloud Firestore:', e);
    return [];
  }
}

/**
 * Save a single plot record to Cloud Firestore
 */
export async function saveFirestorePlotRecord(record: SavedPlotRecord): Promise<SavedPlotRecord> {
  const uid = getCurrentUserId();
  if (!uid) {
    return record;
  }
  return await savePlotToFirestore(uid, record);
}

/**
 * Delete a plot record from Cloud Firestore
 */
export async function deleteFirestorePlotRecord(id: string): Promise<boolean> {
  const uid = getCurrentUserId();
  if (!uid) return false;
  try {
    await deletePlotFromFirestore(uid, id);
    return true;
  } catch (e) {
    console.warn('Could not delete from Cloud Firestore:', e);
    return false;
  }
}

/**
 * Clear all plots from Cloud Firestore
 */
export async function clearFirestorePlotHistory(): Promise<boolean> {
  const uid = getCurrentUserId();
  if (!uid) return false;
  try {
    await clearAllPlotsFromFirestore(uid);
    return true;
  } catch (e) {
    console.warn('Could not clear Cloud Firestore:', e);
    return false;
  }
}

/**
 * Create a new SavedPlotRecord from a LocationResult
 */
export function createRecordFromResult(
  result: LocationResult,
  additionalData?: {
    ownerName?: string;
    landAreaSqFt?: string;
    landAreaSqM?: string;
    deedNumber?: string;
    contractorNotes?: string;
  }
): SavedPlotRecord {
  const now = new Date().toISOString();
  return {
    id: `plot-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    plotNumber: result.plotNumber,
    municipality: result.municipality,
    community: result.community,
    lat: result.lat,
    lng: result.lng,
    easting: result.easting,
    northing: result.northing,
    coordinateSystem: result.coordinateSystem ?? 'WGS84',
    epsg: result.epsg ?? 4326,
    source: result.source,
    classification: result.classification,
    sourceKey: result.sourceKey,
    sourceDocument: result.sourceDocument ?? null,
    provenanceDescription: result.provenanceDescription,
    verificationStatus: result.verificationStatus,
    verifiedAt: result.verifiedAt ?? null,
    verifiedBy: result.verifiedBy ?? null,
    notes: result.notes,
    boundaryVerificationStatus: result.boundaryVerificationStatus,
    uncertaintyRadiusMeters: result.uncertaintyRadiusMeters,
    offsetApplied: result.offsetApplied,
    ownerName: additionalData?.ownerName || result.ownerName,
    landAreaSqFt: additionalData?.landAreaSqFt || result.landAreaSqFt,
    landAreaSqM: additionalData?.landAreaSqM || result.landAreaSqM,
    deedNumber: additionalData?.deedNumber || result.deedNumber,
    contractorNotes: additionalData?.contractorNotes || result.contractorNotes,
    createdAt: now,
    updatedAt: now,
    synced: true,
  };
}
