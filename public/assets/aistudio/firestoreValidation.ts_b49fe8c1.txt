import {
  BoundaryVerificationStatus,
  CoordinateChangeActionType,
  CoordinateChangeLogEntry,
  CoordinateEditReviewStatus,
  CoordinateSourceClassification,
  EditableCoordinateRecordType,
  GeocodeSource,
  MunicipalityReferenceId,
  MunicipalityReferencePoint,
  SavedPlotRecord,
} from '../types';
import { MUNICIPALITY_REFERENCE_POINTS } from '../data/municipalityReferencePoints';
import { isAlMaashiPlot783 } from '../services/cadastralResolver';
import { latLngToUTM } from './coordinateConversion';
import { isValidWGS84Coordinate, verifySharjahBoundary } from './sharjahBoundaries';

export interface FirestoreParseSuccess {
  valid: true;
  record: SavedPlotRecord;
}

export interface FirestoreParseFailure {
  valid: false;
  docId: string;
  reason: string;
}

export type FirestorePlotParseResult = FirestoreParseSuccess | FirestoreParseFailure;

const VALID_SAVED_CLASSIFICATIONS: readonly CoordinateSourceClassification[] = [
  'cadastral_plot',
  'community_centroid',
];

const VALID_BOUNDARY_STATUSES: readonly BoundaryVerificationStatus[] = [
  'verified',
  'incomplete',
  'municipality_mismatch',
  'outside_bounds',
];

/**
 * Validates and builds the canonical Firestore Plot payload prior to saving.
 * Throws an explicit Error if coordinates, classification, or required keys are invalid.
 */
export function buildValidatedPlotPayload(
  userId: string,
  record: SavedPlotRecord
): { payload: Record<string, unknown>; normalizedRecord: SavedPlotRecord } {
  const cleanId = String(record.id || '').replace(/[^a-zA-Z0-9_\-]/g, '_');
  if (!cleanId || cleanId.length > 128) {
    throw new Error('INVALID_PLOT_ID: Plot document ID must be 1..128 safe characters.');
  }

  if (!userId || !/^[a-zA-Z0-9_\-]{1,128}$/.test(userId)) {
    throw new Error('INVALID_USER_ID: Valid authenticated UID is required.');
  }

  const plotNumber = String(record.plotNumber || '').trim().slice(0, 64);
  const municipality = String(record.municipality || '').trim().slice(0, 100);
  const community = String(record.community || '').trim().slice(0, 100);

  if (!plotNumber || !municipality || !community) {
    throw new Error(
      'INVALID_PLOT_IDENTITY: plotNumber, municipality, and community are mandatory.'
    );
  }

  if (typeof record.lat !== 'number' || typeof record.lng !== 'number') {
    throw new Error('INVALID_COORDINATES: lat and lng must be explicit numbers.');
  }

  if (!isValidWGS84Coordinate(record.lat, record.lng)) {
    throw new Error(
      `INVALID_COORDINATES: Coordinates (${record.lat}, ${record.lng}) failed finite/non-zero WGS84 check.`
    );
  }

  const boundaryCheck = verifySharjahBoundary(record.lat, record.lng, municipality);
  if (!boundaryCheck.withinEmirateTerritory) {
    throw new Error(
      `OUT_OF_BOUNDS_COORDINATE: Coordinates (${record.lat}, ${record.lng}) fall outside Sharjah territorial polygons.`
    );
  }
  if (boundaryCheck.withinSelectedMunicipality === false) {
    throw new Error(
      `MUNICIPALITY_MISMATCH: Coordinates (${record.lat}, ${record.lng}) do not match selected municipality "${municipality}".`
    );
  }

  // Strictly validate classification — NEVER infer or promote blindly
  if (!VALID_SAVED_CLASSIFICATIONS.includes(record.classification)) {
    throw new Error(
      `INVALID_CLASSIFICATION: Saved plot classification "${String(
        record.classification
      )}" is invalid or represents search_failure.`
    );
  }

  const sourceDocument =
    typeof record.sourceDocument === 'string' && record.sourceDocument.trim()
      ? record.sourceDocument.trim().slice(0, 200)
      : null;

  // Prevent unauthorized promotion to cadastral_plot unless it is Al Ma'ashi Plot 783 OR backed by a sourceDocument
  if (
    record.classification === 'cadastral_plot' &&
    !sourceDocument &&
    !isAlMaashiPlot783(municipality, community, plotNumber)
  ) {
    throw new Error(
      'UNSUPPORTED_CADASTRAL_CLASSIFICATION: Cannot save as cadastral_plot without Plot 783 reference or official sourceDocument.'
    );
  }

  const utm = latLngToUTM(record.lat, record.lng);
  const now = new Date().toISOString();
  const createdAt =
    typeof record.createdAt === 'string' && record.createdAt.trim()
      ? record.createdAt.slice(0, 50)
      : now;

  const provenanceDescription = String(record.provenanceDescription || '').slice(0, 250);
  const verificationStatus = String(record.verificationStatus || '').slice(0, 250);
  const boundaryVerificationStatus: BoundaryVerificationStatus =
    record.boundaryVerificationStatus &&
    VALID_BOUNDARY_STATUSES.includes(record.boundaryVerificationStatus)
      ? record.boundaryVerificationStatus
      : boundaryCheck.status;

  const payload: Record<string, unknown> = {
    id: cleanId,
    plotNumber,
    municipality,
    community,
    lat: Number(record.lat.toFixed(6)),
    lng: Number(record.lng.toFixed(6)),
    easting:
      typeof record.easting === 'number' && Number.isFinite(record.easting)
        ? Number(record.easting.toFixed(2))
        : utm.easting,
    northing:
      typeof record.northing === 'number' && Number.isFinite(record.northing)
        ? Number(record.northing.toFixed(2))
        : utm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    source: String(record.source || 'مركز الضاحية الاسترشادي (Community Centroid)').slice(
      0,
      100
    ),
    classification: record.classification,
    sourceKey: record.sourceKey ? String(record.sourceKey).slice(0, 100) : null,
    sourceDocument,
    provenanceDescription,
    verificationStatus,
    verifiedAt:
      typeof record.verifiedAt === 'string' && record.verifiedAt.trim()
        ? record.verifiedAt.slice(0, 50)
        : null,
    verifiedBy:
      typeof record.verifiedBy === 'string' && record.verifiedBy.trim()
        ? record.verifiedBy.slice(0, 120)
        : null,
    notes: String(record.notes || '').slice(0, 500),
    boundaryVerificationStatus,
    offsetApplied: !!record.offsetApplied,
    ownerName: String(record.ownerName || '').slice(0, 120),
    landAreaSqFt: String(record.landAreaSqFt || '').slice(0, 50),
    landAreaSqM: String(record.landAreaSqM || '').slice(0, 50),
    deedNumber: String(record.deedNumber || '').slice(0, 60),
    contractorNotes: String(record.contractorNotes || '').slice(0, 1000),
    userId,
    createdAt,
    updatedAt: now,
    synced: true,
  };

  const normalizedRecord: SavedPlotRecord = {
    id: cleanId,
    plotNumber,
    municipality,
    community,
    lat: payload.lat as number,
    lng: payload.lng as number,
    easting: payload.easting as number,
    northing: payload.northing as number,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    source: payload.source as GeocodeSource,
    classification: record.classification,
    sourceKey: payload.sourceKey as string | null,
    sourceDocument,
    provenanceDescription,
    verificationStatus,
    verifiedAt: payload.verifiedAt as string | null,
    verifiedBy: payload.verifiedBy as string | null,
    notes: payload.notes as string,
    boundaryVerificationStatus,
    uncertaintyRadiusMeters: record.uncertaintyRadiusMeters,
    offsetApplied: payload.offsetApplied as boolean,
    ownerName: payload.ownerName as string,
    landAreaSqFt: payload.landAreaSqFt as string,
    landAreaSqM: payload.landAreaSqM as string,
    deedNumber: payload.deedNumber as string,
    contractorNotes: payload.contractorNotes as string,
    createdAt,
    updatedAt: now,
    synced: true,
  };

  return { payload, normalizedRecord };
}

/**
 * Parses and validates a Firestore document snapshot after retrieval.
 * Rejects/quarantines corrupted, out-of-bounds, (0,0), or unverified/missing classification legacy records
 * instead of silently defaulting lat/lng to 0 or guessing classification.
 */
export function parsePlotFromFirestore(
  docId: string,
  data: Record<string, unknown> | null | undefined
): FirestorePlotParseResult {
  if (!data || typeof data !== 'object') {
    return { valid: false, docId, reason: 'Empty or non-object document payload.' };
  }

  const plotNumber = typeof data.plotNumber === 'string' ? data.plotNumber.trim() : '';
  const municipality =
    typeof data.municipality === 'string' ? data.municipality.trim() : '';
  const community = typeof data.community === 'string' ? data.community.trim() : '';

  if (!plotNumber || !municipality || !community) {
    return {
      valid: false,
      docId,
      reason: 'Missing required identity fields (plotNumber, municipality, or community).',
    };
  }

  // Strictly reject missing, non-numeric, NaN, or (0,0) coordinates — NEVER do Number(x) || 0
  if (typeof data.lat !== 'number' || typeof data.lng !== 'number') {
    return {
      valid: false,
      docId,
      reason: 'Coordinates lat/lng are missing or not numeric.',
    };
  }

  if (!isValidWGS84Coordinate(data.lat, data.lng)) {
    return {
      valid: false,
      docId,
      reason: `Corrupted or zero coordinates (${data.lat}, ${data.lng}).`,
    };
  }

  const boundaryCheck = verifySharjahBoundary(data.lat, data.lng, municipality);
  if (!boundaryCheck.withinEmirateTerritory) {
    return {
      valid: false,
      docId,
      reason: `Out-of-territory coordinates (${data.lat}, ${data.lng}).`,
    };
  }

  // Strictly validate classification — NEVER infer or auto-promote missing legacy classifications
  const rawClassification = data.classification;
  if (
    typeof rawClassification !== 'string' ||
    !VALID_SAVED_CLASSIFICATIONS.includes(
      rawClassification as CoordinateSourceClassification
    )
  ) {
    return {
      valid: false,
      docId,
      reason: `Missing or invalid legacy classification "${String(rawClassification)}".`,
    };
  }

  const classification = rawClassification as CoordinateSourceClassification;
  const sourceDocument =
    typeof data.sourceDocument === 'string' && data.sourceDocument.trim()
      ? data.sourceDocument.trim()
      : null;

  // Reject falsely promoted cadastral_plot records that are not Plot 783 (Al Ma'ashi, Al Madam) and lack sourceDocument
  if (
    classification === 'cadastral_plot' &&
    !sourceDocument &&
    !isAlMaashiPlot783(municipality, community, plotNumber)
  ) {
    return {
      valid: false,
      docId,
      reason:
        'Tampered or invalid cadastral_plot classification without Plot 783 identity or sourceDocument.',
    };
  }

  const utm = latLngToUTM(data.lat, data.lng);
  const boundaryStatus: BoundaryVerificationStatus =
    typeof data.boundaryVerificationStatus === 'string' &&
    VALID_BOUNDARY_STATUSES.includes(
      data.boundaryVerificationStatus as BoundaryVerificationStatus
    )
      ? (data.boundaryVerificationStatus as BoundaryVerificationStatus)
      : boundaryCheck.status;

  const record: SavedPlotRecord = {
    id: docId,
    plotNumber,
    municipality,
    community,
    lat: data.lat,
    lng: data.lng,
    easting:
      typeof data.easting === 'number' && Number.isFinite(data.easting)
        ? data.easting
        : utm.easting,
    northing:
      typeof data.northing === 'number' && Number.isFinite(data.northing)
        ? data.northing
        : utm.northing,
    coordinateSystem: 'WGS84',
    epsg: typeof data.epsg === 'number' ? data.epsg : 4326,
    source:
      (typeof data.source === 'string' && data.source
        ? (data.source as GeocodeSource)
        : undefined) ||
      (classification === 'cadastral_plot'
        ? 'مرجع إحداثي مقدّم للقطعة (User-provided Plot Reference)'
        : 'مركز الضاحية الاسترشادي (Community Centroid)'),
    classification,
    sourceKey: typeof data.sourceKey === 'string' ? data.sourceKey : null,
    sourceDocument,
    provenanceDescription:
      typeof data.provenanceDescription === 'string' ? data.provenanceDescription : '',
    verificationStatus:
      typeof data.verificationStatus === 'string' ? data.verificationStatus : '',
    verifiedAt: typeof data.verifiedAt === 'string' ? data.verifiedAt : null,
    verifiedBy: typeof data.verifiedBy === 'string' ? data.verifiedBy : null,
    notes: typeof data.notes === 'string' ? data.notes : '',
    boundaryVerificationStatus: boundaryStatus,
    offsetApplied: !!data.offsetApplied,
    ownerName: typeof data.ownerName === 'string' ? data.ownerName : '',
    landAreaSqFt: typeof data.landAreaSqFt === 'string' ? data.landAreaSqFt : '',
    landAreaSqM: typeof data.landAreaSqM === 'string' ? data.landAreaSqM : '',
    deedNumber: typeof data.deedNumber === 'string' ? data.deedNumber : '',
    contractorNotes: typeof data.contractorNotes === 'string' ? data.contractorNotes : '',
    createdAt:
      typeof data.createdAt === 'string' && data.createdAt
        ? data.createdAt
        : new Date().toISOString(),
    updatedAt:
      typeof data.updatedAt === 'string' && data.updatedAt
        ? data.updatedAt
        : new Date().toISOString(),
    synced: true,
  };

  return { valid: true, record };
}

const VALID_MUNICIPALITY_REF_IDS = new Set<MunicipalityReferenceId>(
  MUNICIPALITY_REFERENCE_POINTS.map((m) => m.id)
);

const VALID_REVIEW_STATUSES: readonly CoordinateEditReviewStatus[] = [
  'pending_review',
  'reviewed',
  'approved',
  'reverted',
];

const VALID_ACTION_TYPES: readonly CoordinateChangeActionType[] = [
  'edit',
  'revert',
];

const VALID_RECORD_TYPES: readonly EditableCoordinateRecordType[] = [
  'plot',
  'municipality_reference',
];

export function buildValidatedMunicipalityRefPayload(
  userId: string,
  ref: MunicipalityReferencePoint
): { payload: Record<string, unknown>; normalizedRef: MunicipalityReferencePoint } {
  if (!userId || !/^[a-zA-Z0-9_\-]{1,128}$/.test(userId)) {
    throw new Error('INVALID_USER_ID: Valid authenticated UID is required.');
  }

  if (!VALID_MUNICIPALITY_REF_IDS.has(ref.id)) {
    throw new Error(`INVALID_MUNICIPALITY_REF_ID: Unknown municipality ID "${String(ref.id)}".`);
  }

  const base = MUNICIPALITY_REFERENCE_POINTS.find((m) => m.id === ref.id);
  if (!base) {
    throw new Error(`UNKNOWN_MUNICIPALITY_REF: "${String(ref.id)}".`);
  }

  if (
    typeof ref.latitude !== 'number' ||
    typeof ref.longitude !== 'number' ||
    !isValidWGS84Coordinate(ref.latitude, ref.longitude)
  ) {
    throw new Error('INVALID_COORDINATES: Valid numeric latitude and longitude required.');
  }

  const boundary = verifySharjahBoundary(
    ref.latitude,
    ref.longitude,
    base.canonicalMunicipality
  );
  if (!boundary.withinEmirateTerritory) {
    throw new Error('OUT_OF_BOUNDS_COORDINATE: Coordinates fall outside Sharjah territorial polygons.');
  }

  const utm = latLngToUTM(ref.latitude, ref.longitude);
  const now = new Date().toISOString();

  const payload: Record<string, unknown> = {
    id: base.id,
    canonicalMunicipality: base.canonicalMunicipality,
    nameAr: base.nameAr,
    nameEn: base.nameEn,
    latitude: Number(ref.latitude.toFixed(7)),
    longitude: Number(ref.longitude.toFixed(7)),
    easting: utm.easting,
    northing: utm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    sourceUrl: base.sourceUrl,
    sourceStatus: 'google_maps_link_matched',
    isUserModified: true,
    userId,
    updatedAt: ref.updatedAt && ref.updatedAt.trim() ? ref.updatedAt.slice(0, 50) : now,
    synced: true,
  };

  const normalizedRef: MunicipalityReferencePoint = {
    ...base,
    latitude: payload.latitude as number,
    longitude: payload.longitude as number,
    easting: payload.easting as number,
    northing: payload.northing as number,
    isUserModified: true,
    userId,
    updatedAt: payload.updatedAt as string,
    synced: true,
  };

  return { payload, normalizedRef };
}

export function parseMunicipalityRefFromFirestore(
  docId: string,
  data: Record<string, unknown> | null | undefined
):
  | { valid: true; reference: MunicipalityReferencePoint }
  | { valid: false; docId: string; reason: string } {
  if (!data || typeof data !== 'object') {
    return { valid: false, docId, reason: 'Empty document payload.' };
  }

  const id = (typeof data.id === 'string' ? data.id : docId) as MunicipalityReferenceId;
  if (!VALID_MUNICIPALITY_REF_IDS.has(id)) {
    return { valid: false, docId, reason: `Unknown municipality reference id "${id}".` };
  }

  const base = MUNICIPALITY_REFERENCE_POINTS.find((m) => m.id === id);
  if (!base) {
    return { valid: false, docId, reason: 'Base municipality missing.' };
  }

  if (
    typeof data.latitude !== 'number' ||
    typeof data.longitude !== 'number' ||
    !isValidWGS84Coordinate(data.latitude, data.longitude)
  ) {
    return { valid: false, docId, reason: 'Invalid numeric coordinates.' };
  }

  const boundary = verifySharjahBoundary(data.latitude, data.longitude);
  if (!boundary.withinEmirateTerritory) {
    return { valid: false, docId, reason: 'Coordinates outside Sharjah territory.' };
  }

  const utm = latLngToUTM(data.latitude, data.longitude);
  return {
    valid: true,
    reference: {
      ...base,
      latitude: data.latitude,
      longitude: data.longitude,
      easting:
        typeof data.easting === 'number' && Number.isFinite(data.easting)
          ? data.easting
          : utm.easting,
      northing:
        typeof data.northing === 'number' && Number.isFinite(data.northing)
          ? data.northing
          : utm.northing,
      isUserModified: data.isUserModified !== false,
      userId: typeof data.userId === 'string' ? data.userId : undefined,
      updatedAt:
        typeof data.updatedAt === 'string'
          ? data.updatedAt
          : new Date().toISOString(),
      synced: true,
    },
  };
}

export function buildValidatedCoordinateChangeLogPayload(
  userId: string,
  entry: CoordinateChangeLogEntry
): { payload: Record<string, unknown>; normalizedEntry: CoordinateChangeLogEntry } {
  if (!userId || !/^[a-zA-Z0-9_\-]{1,128}$/.test(userId)) {
    throw new Error('INVALID_USER_ID: Valid authenticated UID is required.');
  }

  const cleanId = String(entry.id || '').replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  if (!cleanId) {
    throw new Error('INVALID_LOG_ID: Change log ID is required.');
  }

  if (
    !VALID_RECORD_TYPES.includes(entry.recordType) ||
    !VALID_REVIEW_STATUSES.includes(entry.reviewStatus) ||
    !VALID_ACTION_TYPES.includes(entry.actionType)
  ) {
    throw new Error('INVALID_LOG_ENUM: Invalid recordType, reviewStatus, or actionType.');
  }

  if (
    !isValidWGS84Coordinate(entry.previousLat, entry.previousLng) ||
    !isValidWGS84Coordinate(entry.newLat, entry.newLng)
  ) {
    throw new Error('INVALID_LOG_COORDINATES: Both previous and new coordinates must be valid WGS84.');
  }

  const reason = String(entry.reason || '').trim().slice(0, 500);
  const editSource = String(entry.editSource || '').trim().slice(0, 120);
  if (!reason || !editSource) {
    throw new Error('INVALID_LOG_METADATA: reason and editSource are mandatory.');
  }

  const prevUtm = latLngToUTM(entry.previousLat, entry.previousLng);
  const newUtm = latLngToUTM(entry.newLat, entry.newLng);
  const editedAt =
    typeof entry.editedAt === 'string' && entry.editedAt.trim()
      ? entry.editedAt.slice(0, 50)
      : new Date().toISOString();

  const payload: Record<string, unknown> = {
    id: cleanId,
    recordId: String(entry.recordId).slice(0, 128),
    recordType: entry.recordType,
    recordLabel: String(entry.recordLabel || '').slice(0, 160),
    municipality: String(entry.municipality || '').slice(0, 100),
    community: String(entry.community || '').slice(0, 100),
    plotNumber: String(entry.plotNumber || '').slice(0, 64),
    previousLat: Number(entry.previousLat.toFixed(6)),
    previousLng: Number(entry.previousLng.toFixed(6)),
    newLat: Number(entry.newLat.toFixed(6)),
    newLng: Number(entry.newLng.toFixed(6)),
    previousEasting: Number((entry.previousEasting ?? prevUtm.easting).toFixed(2)),
    previousNorthing: Number((entry.previousNorthing ?? prevUtm.northing).toFixed(2)),
    newEasting: Number((entry.newEasting ?? newUtm.easting).toFixed(2)),
    newNorthing: Number((entry.newNorthing ?? newUtm.northing).toFixed(2)),
    coordinateSystem: 'WGS84',
    epsg: 4326,
    editedAt,
    editSource,
    editedByUid: userId,
    editedByEmail: entry.editedByEmail ? String(entry.editedByEmail).slice(0, 150) : null,
    editedByLabel: String(entry.editedByLabel || 'User').slice(0, 120),
    reason,
    reviewStatus: entry.reviewStatus,
    actionType: entry.actionType,
    revertedFromLogId: entry.revertedFromLogId
      ? String(entry.revertedFromLogId).slice(0, 128)
      : null,
    classification: entry.classification,
    userId,
    synced: true,
  };

  const normalizedEntry: CoordinateChangeLogEntry = {
    ...entry,
    id: cleanId,
    editedAt,
    editedByUid: userId,
    reason,
    editSource,
    userId,
    synced: true,
  };

  return { payload, normalizedEntry };
}

export function parseCoordinateChangeLogFromFirestore(
  docId: string,
  data: Record<string, unknown> | null | undefined
):
  | { valid: true; entry: CoordinateChangeLogEntry }
  | { valid: false; docId: string; reason: string } {
  if (!data || typeof data !== 'object') {
    return { valid: false, docId, reason: 'Empty changelog payload.' };
  }

  if (
    typeof data.recordId !== 'string' ||
    typeof data.previousLat !== 'number' ||
    typeof data.previousLng !== 'number' ||
    typeof data.newLat !== 'number' ||
    typeof data.newLng !== 'number' ||
    !isValidWGS84Coordinate(data.previousLat, data.previousLng) ||
    !isValidWGS84Coordinate(data.newLat, data.newLng)
  ) {
    return { valid: false, docId, reason: 'Invalid coordinate values or recordId.' };
  }

  const recordType = VALID_RECORD_TYPES.includes(
    data.recordType as EditableCoordinateRecordType
  )
    ? (data.recordType as EditableCoordinateRecordType)
    : 'plot';
  const reviewStatus = VALID_REVIEW_STATUSES.includes(
    data.reviewStatus as CoordinateEditReviewStatus
  )
    ? (data.reviewStatus as CoordinateEditReviewStatus)
    : 'pending_review';
  const actionType = VALID_ACTION_TYPES.includes(
    data.actionType as CoordinateChangeActionType
  )
    ? (data.actionType as CoordinateChangeActionType)
    : 'edit';

  const prevUtm = latLngToUTM(data.previousLat, data.previousLng);
  const newUtm = latLngToUTM(data.newLat, data.newLng);

  return {
    valid: true,
    entry: {
      id: typeof data.id === 'string' && data.id ? data.id : docId,
      recordId: data.recordId,
      recordType,
      recordLabel: typeof data.recordLabel === 'string' ? data.recordLabel : data.recordId,
      municipality: typeof data.municipality === 'string' ? data.municipality : '',
      community: typeof data.community === 'string' ? data.community : '',
      plotNumber: typeof data.plotNumber === 'string' ? data.plotNumber : '',
      previousLat: data.previousLat,
      previousLng: data.previousLng,
      newLat: data.newLat,
      newLng: data.newLng,
      previousEasting:
        typeof data.previousEasting === 'number' ? data.previousEasting : prevUtm.easting,
      previousNorthing:
        typeof data.previousNorthing === 'number' ? data.previousNorthing : prevUtm.northing,
      newEasting:
        typeof data.newEasting === 'number' ? data.newEasting : newUtm.easting,
      newNorthing:
        typeof data.newNorthing === 'number' ? data.newNorthing : newUtm.northing,
      coordinateSystem: 'WGS84',
      epsg: 4326,
      editedAt:
        typeof data.editedAt === 'string' && data.editedAt
          ? data.editedAt
          : new Date().toISOString(),
      editSource: typeof data.editSource === 'string' ? data.editSource : 'manual_input',
      editedByUid: typeof data.editedByUid === 'string' ? data.editedByUid : null,
      editedByEmail: typeof data.editedByEmail === 'string' ? data.editedByEmail : null,
      editedByLabel: typeof data.editedByLabel === 'string' ? data.editedByLabel : 'User',
      reason: typeof data.reason === 'string' ? data.reason : '',
      reviewStatus,
      actionType,
      revertedFromLogId:
        typeof data.revertedFromLogId === 'string' ? data.revertedFromLogId : null,
      classification:
        data.classification === 'cadastral_plot' ||
        data.classification === 'community_centroid' ||
        data.classification === 'municipality_building_reference'
          ? data.classification
          : 'community_centroid',
      userId: typeof data.userId === 'string' ? data.userId : undefined,
      synced: true,
    },
  };
}

