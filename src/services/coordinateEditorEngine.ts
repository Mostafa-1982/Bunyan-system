import {
  BoundaryVerificationResult,
  CoordinateChangeLogEntry,
  CoordinateEditReviewStatus,
  CoordinateSourceClassification,
  EditableCoordinateRecordType,
  LocationResult,
  MunicipalityReferencePoint,
  SavedPlotRecord,
} from '../types';
import { getAllMunicipalityReferences } from '../data/municipalityReferencePoints';
import { latLngToUTM, utmToLatLng } from '../utils/coordinateConversion';
import {
  isValidWGS84Coordinate,
  verifySharjahBoundary,
} from '../utils/sharjahBoundaries';
import { calculateHaversineDistanceMeters } from '../utils/spatialDistance';

export type CoordinateValidationOutcome =
  | { valid: true; lat: number; lng: number }
  | { valid: false; errorAr: string; errorEn: string };

export interface CoordinatePreviewInput {
  recordType: EditableCoordinateRecordType;
  recordId: string;
  recordLabel: string;
  municipality: string;
  community?: string;
  plotNumber?: string;
  classification:
    | CoordinateSourceClassification
    | 'municipality_building_reference';
  previousLat: number;
  previousLng: number;
  candidateLat: string | number;
  candidateLng: string | number;
  overrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null;
}

export interface CoordinateEditPreview {
  valid: boolean;
  canSave: boolean;
  errorAr?: string;
  errorEn?: string;
  previousLat: number;
  previousLng: number;
  previousEasting: number;
  previousNorthing: number;
  newLat: number | null;
  newLng: number | null;
  newEasting: number | null;
  newNorthing: number | null;
  utmZone: string;
  shiftDistanceMeters: number | null;
  boundaryVerification: BoundaryVerificationResult | null;
  nearestMunicipalityNameAr: string | null;
  nearestMunicipalityDistanceKm: number | null;
  warningsAr: string[];
  warningsEn: string[];
  classificationPreserved:
    | CoordinateSourceClassification
    | 'municipality_building_reference';
}

export interface CoordinateCommitInput {
  preview: CoordinateEditPreview;
  recordType: EditableCoordinateRecordType;
  recordId: string;
  recordLabel: string;
  municipality: string;
  community?: string;
  plotNumber?: string;
  reason: string;
  editSource: string;
  reviewStatus: CoordinateEditReviewStatus;
  editedByUid: string | null;
  editedByEmail: string | null;
  editedByLabel: string;
}

export interface RevertPermissionCheck {
  allowed: boolean;
  reasonAr: string;
  reasonEn: string;
}

/**
 * Validates raw latitude & longitude values and rejects empty strings, NaN,
 * Infinity, (0, 0), and out-of-range WGS84 values.
 */
export function validateCoordinateInput(
  latRaw: string | number,
  lngRaw: string | number
): CoordinateValidationOutcome {
  const latStr = typeof latRaw === 'number' ? String(latRaw) : String(latRaw ?? '').trim();
  const lngStr = typeof lngRaw === 'number' ? String(lngRaw) : String(lngRaw ?? '').trim();

  if (!latStr || !lngStr) {
    return {
      valid: false,
      errorAr: 'يجب إدخال قيمتي خط العرض (Latitude) وخط الطول (Longitude).',
      errorEn: 'Both Latitude and Longitude values are required.',
    };
  }

  const lat = Number(latStr);
  const lng = Number(lngStr);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return {
      valid: false,
      errorAr: 'الإحداثيات المدخلة يجب أن تكون أرقاماً حقيقية صالحة.',
      errorEn: 'Entered coordinates must be valid finite numbers.',
    };
  }

  if (lat === 0 && lng === 0) {
    return {
      valid: false,
      errorAr: 'الإحداثي الصفري (0, 0) مرفوض ولا يمكن حفظه.',
      errorEn: 'Null Island coordinate (0, 0) is strictly rejected.',
    };
  }

  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return {
      valid: false,
      errorAr: 'الإحداثيات خارج النطاق الجغرافي العالمي الصالح WGS84 (-90..90 / -180..180).',
      errorEn: 'Coordinates exceed valid WGS84 bounds (-90..90 lat, -180..180 lng).',
    };
  }

  return {
    valid: true,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

/**
 * Bidirectional geodetic conversion exclusively delegated to the verified app engine (coordinateConversion.ts)
 * with UTM Zone 40N validation for Sharjah territory.
 */
export function convertCoordinateWithEngine(
  direction: 'wgs84_to_utm' | 'utm_to_wgs84',
  params: {
    lat?: string | number;
    lng?: string | number;
    easting?: string | number;
    northing?: string | number;
    zoneNumber?: number;
  }
):
  | {
      ok: true;
      lat: number;
      lng: number;
      easting: number;
      northing: number;
      zone: string;
    }
  | { ok: false; errorAr: string; errorEn: string } {
  if (direction === 'wgs84_to_utm') {
    const check = validateCoordinateInput(params.lat ?? '', params.lng ?? '');
    if (!check.valid) {
      return { ok: false, errorAr: check.errorAr, errorEn: check.errorEn };
    }
    const utm = latLngToUTM(check.lat, check.lng);
    if (utm.zone !== '40N') {
      return {
        ok: false,
        errorAr: `الإحداثي يقع في نطاق ${utm.zone} بدلاً من النطاق المعتمد لإمارة الشارقة UTM Zone 40N.`,
        errorEn: `Coordinate falls in UTM ${utm.zone} instead of required Sharjah UTM Zone 40N.`,
      };
    }
    return {
      ok: true,
      lat: check.lat,
      lng: check.lng,
      easting: utm.easting,
      northing: utm.northing,
      zone: utm.zone,
    };
  }

  // utm_to_wgs84
  const zoneNum = params.zoneNumber ?? 40;
  if (zoneNum !== 40) {
    return {
      ok: false,
      errorAr: 'النطاق المعتمد في إمارة الشارقة هو UTM Zone 40N فقط.',
      errorEn: 'Only UTM Zone 40N is supported for Sharjah cadastral conversion.',
    };
  }

  const easting = Number(String(params.easting ?? '').trim());
  const northing = Number(String(params.northing ?? '').trim());
  if (
    !Number.isFinite(easting) ||
    !Number.isFinite(northing) ||
    easting < 100000 ||
    easting > 900000 ||
    northing < 2000000 ||
    northing > 3500000
  ) {
    return {
      ok: false,
      errorAr:
        'قيم UTM غير صالحة أو خارج نطاق Zone 40N المعتمد في الإمارات (Easting: 100,000-900,000 / Northing: 2,000,000-3,500,000).',
      errorEn:
        'UTM coordinates are invalid or out of UAE Zone 40N valid bounds.',
    };
  }

  const converted = utmToLatLng(easting, northing, 40, true);
  if (!isValidWGS84Coordinate(converted.lat, converted.lng)) {
    return {
      ok: false,
      errorAr: 'تعذر تحويل قيم UTM إلى إحداثيات WGS84 صالحة.',
      errorEn: 'Failed to convert UTM values to valid WGS84 coordinates.',
    };
  }

  const roundTrip = latLngToUTM(converted.lat, converted.lng);
  return {
    ok: true,
    lat: converted.lat,
    lng: converted.lng,
    easting: roundTrip.easting,
    northing: roundTrip.northing,
    zone: roundTrip.zone,
  };
}

/**
 * Generates an engineering before/after preview for a coordinate edit with
 * UTM Zone 40N parity, Sharjah MultiPolygon boundary checks, nearest municipality
 * detection, and explicit advisory warnings.
 */
export function previewCoordinateEdit(
  input: CoordinatePreviewInput
): CoordinateEditPreview {
  const prevUtm = latLngToUTM(input.previousLat, input.previousLng);
  const coordCheck = validateCoordinateInput(input.candidateLat, input.candidateLng);

  // Guard classification so community_centroid is NEVER silently promoted to cadastral_plot
  const classificationPreserved: CoordinateEditPreview['classificationPreserved'] =
    input.recordType === 'municipality_reference'
      ? 'municipality_building_reference'
      : input.classification === 'cadastral_plot'
      ? 'cadastral_plot'
      : 'community_centroid';

  if (!coordCheck.valid) {
    return {
      valid: false,
      canSave: false,
      errorAr: coordCheck.errorAr,
      errorEn: coordCheck.errorEn,
      previousLat: input.previousLat,
      previousLng: input.previousLng,
      previousEasting: prevUtm.easting,
      previousNorthing: prevUtm.northing,
      newLat: null,
      newLng: null,
      newEasting: null,
      newNorthing: null,
      utmZone: prevUtm.zone,
      shiftDistanceMeters: null,
      boundaryVerification: null,
      nearestMunicipalityNameAr: null,
      nearestMunicipalityDistanceKm: null,
      warningsAr: [],
      warningsEn: [],
      classificationPreserved,
    };
  }

  const newLat = coordCheck.lat;
  const newLng = coordCheck.lng;
  const newUtm = latLngToUTM(newLat, newLng);
  const shiftDistanceMeters = calculateHaversineDistanceMeters(
    input.previousLat,
    input.previousLng,
    newLat,
    newLng
  );
  const boundaryVerification = verifySharjahBoundary(
    newLat,
    newLng,
    input.municipality
  );

  // Detect closest municipality HQ for operator situational awareness
  let nearestMunicipalityNameAr: string | null = null;
  let nearestMunicipalityDistanceKm: number | null = null;
  for (const ref of getAllMunicipalityReferences(input.overrides)) {
    const meters = calculateHaversineDistanceMeters(
      newLat,
      newLng,
      ref.latitude,
      ref.longitude
    );
    if (meters !== null) {
      const km = Number((meters / 1000).toFixed(2));
      if (
        nearestMunicipalityDistanceKm === null ||
        km < nearestMunicipalityDistanceKm
      ) {
        nearestMunicipalityDistanceKm = km;
        nearestMunicipalityNameAr = ref.nameAr;
      }
    }
  }

  const warningsAr: string[] = [];
  const warningsEn: string[] = [];

  if (shiftDistanceMeters !== null && shiftDistanceMeters < 1) {
    warningsAr.push('لم يطرأ تغيير فعلي على الإحداثيات الحالية.');
    warningsEn.push('Candidate coordinates match current coordinates with no shift.');
  }

  if (newUtm.zone !== '40N') {
    warningsAr.push(
      `تحذير نطاق الإسقاط: الإحداثي الجديد يقع في ${newUtm.zone} وليس في النطاق الرسمي للشارقة (40N).`
    );
    warningsEn.push(
      `Projection warning: candidate coordinate lies in UTM ${newUtm.zone} rather than Sharjah Zone 40N.`
    );
  }

  if (!boundaryVerification.withinEmirateTerritory) {
    warningsAr.push(
      'تنبيه حدودي: الإحداثيات الجديدة تقع خارج المضلعات الجغرافية المعتمدة لإمارة الشارقة ولا يمكن حفظها.'
    );
    warningsEn.push(
      'Boundary error: new coordinates fall outside Sharjah territorial polygons and cannot be saved.'
    );
  } else if (boundaryVerification.withinSelectedMunicipality === false) {
    warningsAr.push(
      `تنبيه تعارض بلدي: الإحداثيات الجديدة تقع خارج مضلع "${input.municipality}" (أقرب بلدية مرصودة: ${
        boundaryVerification.matchedZoneName || nearestMunicipalityNameAr || 'غير محددة'
      }).`
    );
    warningsEn.push(
      `Municipality mismatch: new coordinates fall outside "${input.municipality}" polygon.`
    );
  }

  if (
    shiftDistanceMeters !== null &&
    shiftDistanceMeters > 10000 &&
    boundaryVerification.withinEmirateTerritory
  ) {
    warningsAr.push(
      `إزاحة كبيرة (${(shiftDistanceMeters / 1000).toFixed(
        2
      )} كم): يرجى التأكد البصري على الخريطة قبل الاعتماد.`
    );
    warningsEn.push(
      `Large shift (${(shiftDistanceMeters / 1000).toFixed(
        2
      )} km): please visually confirm on map before saving.`
    );
  }

  if (
    input.recordType === 'plot' &&
    classificationPreserved === 'community_centroid'
  ) {
    warningsAr.push(
      'ملاحظة تصنيف: سيظل السجل مصنفاً كـ community_centroid ما لم يُوثق بمستند مساحي رسمي.'
    );
    warningsEn.push(
      'Classification note: record remains community_centroid unless backed by an official cadastral survey.'
    );
  }

  const canSave =
    newUtm.zone === '40N' &&
    boundaryVerification.withinEmirateTerritory &&
    boundaryVerification.withinSelectedMunicipality !== false &&
    shiftDistanceMeters !== null &&
    shiftDistanceMeters >= 0.01;

  return {
    valid: true,
    canSave,
    errorAr: !canSave
      ? warningsAr[0] || 'الإحداثيات غير جاهزة للحفظ'
      : undefined,
    errorEn: !canSave
      ? warningsEn[0] || 'Coordinates are not eligible to save'
      : undefined,
    previousLat: input.previousLat,
    previousLng: input.previousLng,
    previousEasting: prevUtm.easting,
    previousNorthing: prevUtm.northing,
    newLat,
    newLng,
    newEasting: newUtm.easting,
    newNorthing: newUtm.northing,
    utmZone: newUtm.zone,
    shiftDistanceMeters,
    boundaryVerification,
    nearestMunicipalityNameAr,
    nearestMunicipalityDistanceKm,
    warningsAr,
    warningsEn,
    classificationPreserved,
  };
}

/**
 * Validates and constructs an immutable CoordinateChangeLogEntry for a manual coordinate update.
 */
export function createCoordinateEditCommit(
  commit: CoordinateCommitInput
): CoordinateChangeLogEntry {
  const { preview } = commit;
  if (
    !preview.valid ||
    !preview.canSave ||
    preview.newLat === null ||
    preview.newLng === null ||
    preview.newEasting === null ||
    preview.newNorthing === null
  ) {
    throw new Error(
      preview.errorAr || 'INVALID_EDIT_PREVIEW: Coordinate edit did not pass validation.'
    );
  }

  const reason = commit.reason.trim();
  const editSource = commit.editSource.trim();
  if (!reason || reason.length < 3) {
    throw new Error('MISSING_EDIT_REASON: يجب توثيق سبب التعديل (3 أحرف على الأقل).');
  }
  if (!editSource) {
    throw new Error('MISSING_EDIT_SOURCE: يجب تحديد مصدر التعديل.');
  }

  const now = new Date().toISOString();
  const logId = `chg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    id: logId,
    recordId: commit.recordId,
    recordType: commit.recordType,
    recordLabel: commit.recordLabel,
    municipality: commit.municipality,
    community: commit.community,
    plotNumber: commit.plotNumber,
    previousLat: preview.previousLat,
    previousLng: preview.previousLng,
    newLat: preview.newLat,
    newLng: preview.newLng,
    previousEasting: preview.previousEasting,
    previousNorthing: preview.previousNorthing,
    newEasting: preview.newEasting,
    newNorthing: preview.newNorthing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    editedAt: now,
    editSource,
    editedByUid: commit.editedByUid,
    editedByEmail: commit.editedByEmail,
    editedByLabel: commit.editedByLabel || 'مستخدم النظام',
    reason,
    reviewStatus: commit.reviewStatus,
    actionType: 'edit',
    revertedFromLogId: null,
    classification: preview.classificationPreserved,
    userId: commit.editedByUid || undefined,
    synced: !commit.editedByUid,
  };
}

/**
 * Enforces ownership & authorization checks before allowing a revert action.
 */
export function canUserRevertChangeLog(
  entry: CoordinateChangeLogEntry,
  currentUserUid: string | null | undefined
): RevertPermissionCheck {
  if (!entry || entry.actionType === 'revert') {
    return {
      allowed: false,
      reasonAr: 'لا يمكن التراجع عن سجل تراجع سابق أو سجل غير صالح.',
      reasonEn: 'Cannot revert an already-reverted or invalid log entry.',
    };
  }

  if (entry.editedByUid) {
    if (!currentUserUid || currentUserUid !== entry.editedByUid) {
      return {
        allowed: false,
        reasonAr:
          'غير مصرح: التراجع عن هذا التعديل مقصور على المستخدم المصادق عليه صاحب التعديل.',
        reasonEn:
          'Unauthorized: reverting this change is restricted to the authenticated owner who created it.',
      };
    }
  } else if (currentUserUid && entry.userId && entry.userId !== currentUserUid) {
    return {
      allowed: false,
      reasonAr: 'غير مصرح: هذا السجل يخص مستخدماً آخر.',
      reasonEn: 'Unauthorized: this log entry belongs to another user.',
    };
  }

  return {
    allowed: true,
    reasonAr: 'مصرح له بتنفيذ التراجع وإضافة سجل تدقيق جديد.',
    reasonEn: 'Authorized to perform revert with append-only audit logging.',
  };
}

/**
 * Creates an append-only revert log entry restoring the coordinates from a target edit entry,
 * never deleting or mutating historical logs.
 */
export function createCoordinateRevertCommit(params: {
  targetLog: CoordinateChangeLogEntry;
  currentLat: number;
  currentLng: number;
  currentUserUid: string | null;
  currentUserEmail: string | null;
  currentUserLabel: string;
  revertReason?: string;
}): CoordinateChangeLogEntry {
  const perm = canUserRevertChangeLog(params.targetLog, params.currentUserUid);
  if (!perm.allowed) {
    throw new Error(`UNAUTHORIZED_REVERT: ${perm.reasonAr}`);
  }

  const restoreLat = params.targetLog.previousLat;
  const restoreLng = params.targetLog.previousLng;
  const check = validateCoordinateInput(restoreLat, restoreLng);
  if (!check.valid) {
    throw new Error(`INVALID_REVERT_COORDINATE: ${check.errorAr}`);
  }

  const curUtm = latLngToUTM(params.currentLat, params.currentLng);
  const restoreUtm = latLngToUTM(restoreLat, restoreLng);
  const now = new Date().toISOString();

  return {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    recordId: params.targetLog.recordId,
    recordType: params.targetLog.recordType,
    recordLabel: params.targetLog.recordLabel,
    municipality: params.targetLog.municipality,
    community: params.targetLog.community,
    plotNumber: params.targetLog.plotNumber,
    previousLat: Number(params.currentLat.toFixed(6)),
    previousLng: Number(params.currentLng.toFixed(6)),
    newLat: check.lat,
    newLng: check.lng,
    previousEasting: curUtm.easting,
    previousNorthing: curUtm.northing,
    newEasting: restoreUtm.easting,
    newNorthing: restoreUtm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    editedAt: now,
    editSource: 'revert_to_previous',
    editedByUid: params.currentUserUid,
    editedByEmail: params.currentUserEmail,
    editedByLabel: params.currentUserLabel || 'مستخدم النظام',
    reason:
      (params.revertReason && params.revertReason.trim()) ||
      `تراجع عن التعديل (${params.targetLog.id}) واستعادة الإحداثي السابق`,
    reviewStatus: 'reverted',
    actionType: 'revert',
    revertedFromLogId: params.targetLog.id,
    classification: params.targetLog.classification,
    userId: params.currentUserUid || undefined,
    synced: !params.currentUserUid,
  };
}

/**
 * Concurrency guard against stale offline updates overwriting newer remote Firestore records.
 */
export function resolveStaleEditConflict(
  localUpdatedAt: string | null | undefined,
  remoteUpdatedAt: string | null | undefined
): { isStale: boolean; winner: 'local' | 'remote' } {
  const localMs = localUpdatedAt ? Date.parse(localUpdatedAt) : NaN;
  const remoteMs = remoteUpdatedAt ? Date.parse(remoteUpdatedAt) : NaN;

  if (Number.isFinite(remoteMs) && (!Number.isFinite(localMs) || remoteMs > localMs)) {
    return { isStale: true, winner: 'remote' };
  }
  return { isStale: false, winner: 'local' };
}

/**
 * Builds an updated SavedPlotRecord after a coordinate edit/revert WITHOUT promoting
 * community_centroid to cadastral_plot unless Plot 783 or backed by an official sourceDocument.
 */
export function applyCoordinatesToPlotRecord(
  record: SavedPlotRecord,
  newLat: number,
  newLng: number,
  noteAppend?: string
): SavedPlotRecord {
  const utm = latLngToUTM(newLat, newLng);
  const boundary = verifySharjahBoundary(newLat, newLng, record.municipality);
  const updatedAt = new Date().toISOString();

  return {
    ...record,
    lat: Number(newLat.toFixed(6)),
    lng: Number(newLng.toFixed(6)),
    easting: utm.easting,
    northing: utm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    boundaryVerificationStatus: boundary.status,
    notes: noteAppend
      ? `${record.notes ? `${record.notes} | ` : ''}${noteAppend}`.slice(0, 500)
      : record.notes,
    updatedAt,
  };
}

/**
 * Builds an updated LocationResult after a coordinate edit/revert.
 */
export function applyCoordinatesToLocationResult(
  result: LocationResult,
  newLat: number,
  newLng: number,
  noteAppend?: string
): LocationResult {
  const utm = latLngToUTM(newLat, newLng);
  const boundary = verifySharjahBoundary(newLat, newLng, result.municipality);

  return {
    ...result,
    lat: Number(newLat.toFixed(6)),
    lng: Number(newLng.toFixed(6)),
    easting: utm.easting,
    northing: utm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    boundaryVerificationStatus: boundary.status,
    boundaryVerificationMessage: boundary.messageAr,
    notes: noteAppend
      ? `${result.notes ? `${result.notes} | ` : ''}${noteAppend}`.slice(0, 500)
      : result.notes,
  };
}
