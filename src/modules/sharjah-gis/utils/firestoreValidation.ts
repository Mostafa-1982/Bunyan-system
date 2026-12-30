import {
  SharjahPlotRecord,
  MunicipalityReferencePoint,
  CoordinateChangeLog,
  SavedPlotClassification,
  BoundaryVerificationStatus,
} from '../types';
import { isValidSharjahCoord, wgs84ToUtm40N } from './coordinateConversion';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_\-]+$/;

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = String(raw || '')
    .replace(/[^a-zA-Z0-9_\-]/g, '_')
    .slice(0, 120);
  return cleaned && SAFE_ID_REGEX.test(cleaned) ? cleaned : `${fallbackPrefix}_${Date.now()}`;
}

export function buildValidatedPlotPayload(
  input: Partial<SharjahPlotRecord> & {
    plotNumber: string;
    municipality: string;
    community: string;
    lat: number;
    lng: number;
    userId: string;
  }
): SharjahPlotRecord {
  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!isValidSharjahCoord(lat, lng)) {
    throw new Error('Invalid Sharjah WGS84 coordinate range (lat 22..26.5, lng 51..57).');
  }

  const utm = wgs84ToUtm40N(lat, lng);
  const nowIso = new Date().toISOString();
  const classification: SavedPlotClassification =
    input.classification === 'cadastral_plot' ? 'cadastral_plot' : 'community_centroid';

  const validBoundary: BoundaryVerificationStatus | undefined =
    input.boundaryVerificationStatus &&
    ['verified', 'incomplete', 'municipality_mismatch', 'outside_bounds'].includes(
      input.boundaryVerificationStatus
    )
      ? input.boundaryVerificationStatus
      : undefined;

  const payload: SharjahPlotRecord = {
    id: sanitizeId(input.id || `plot_${Date.now()}`, 'plot'),
    plotNumber: String(input.plotNumber).trim().slice(0, 64),
    municipality: String(input.municipality).trim().slice(0, 100),
    community: String(input.community).trim().slice(0, 100),
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    easting: utm?.easting ?? input.easting,
    northing: utm?.northing ?? input.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    source: String(input.source || 'Al-Bunyan Sharjah GIS Explorer').slice(0, 100),
    classification,
    sourceKey: input.sourceKey ? String(input.sourceKey).slice(0, 100) : null,
    sourceDocument: input.sourceDocument ? String(input.sourceDocument).slice(0, 200) : null,
    provenanceDescription: (input.provenanceDescription || '').slice(0, 250),
    verificationStatus: (input.verificationStatus || '').slice(0, 250),
    verifiedAt: input.verifiedAt ? String(input.verifiedAt).slice(0, 50) : null,
    verifiedBy: input.verifiedBy ? String(input.verifiedBy).slice(0, 120) : null,
    notes: (input.notes || '').slice(0, 500),
    ...(validBoundary ? { boundaryVerificationStatus: validBoundary } : {}),
    offsetApplied: Boolean(input.offsetApplied),
    ownerName: (input.ownerName || '').slice(0, 120),
    landAreaSqFt: (input.landAreaSqFt || '').slice(0, 50),
    landAreaSqM: (input.landAreaSqM || '').slice(0, 50),
    deedNumber: (input.deedNumber || '').slice(0, 60),
    contractorNotes: (input.contractorNotes || '').slice(0, 1000),
    userId: String(input.userId).slice(0, 128),
    createdAt: (input.createdAt || nowIso).slice(0, 50),
    updatedAt: nowIso.slice(0, 50),
    synced: Boolean(input.synced),
  };

  return payload;
}

export function buildValidatedMunicipalityRefPayload(
  input: MunicipalityReferencePoint
): MunicipalityReferencePoint {
  const lat = Number(input.latitude);
  const lng = Number(input.longitude);
  if (!isValidSharjahCoord(lat, lng)) {
    throw new Error('Invalid municipality coordinate bounds.');
  }
  const utm = wgs84ToUtm40N(lat, lng);
  return {
    id: input.id,
    canonicalMunicipality: String(input.canonicalMunicipality).slice(0, 100),
    nameAr: (input.nameAr || '').slice(0, 120),
    nameEn: (input.nameEn || '').slice(0, 120),
    latitude: Number(lat.toFixed(6)),
    longitude: Number(lng.toFixed(6)),
    easting: utm?.easting ?? input.easting,
    northing: utm?.northing ?? input.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    sourceUrl: (input.sourceUrl || '').slice(0, 200),
    sourceStatus: 'google_maps_link_matched',
    isUserModified: Boolean(input.isUserModified),
    userId: String(input.userId).slice(0, 128),
    updatedAt: new Date().toISOString().slice(0, 50),
    synced: Boolean(input.synced),
  };
}

export function buildValidatedChangeLogPayload(input: CoordinateChangeLog): CoordinateChangeLog {
  if (!isValidSharjahCoord(input.previousLat, input.previousLng)) {
    throw new Error('Invalid previous coordinates for change log.');
  }
  if (!isValidSharjahCoord(input.newLat, input.newLng)) {
    throw new Error('Invalid new coordinates for change log.');
  }
  return {
    ...input,
    id: sanitizeId(input.id, 'log'),
    recordId: String(input.recordId).slice(0, 128),
    recordLabel: (input.recordLabel || '').slice(0, 160),
    municipality: (input.municipality || '').slice(0, 100),
    community: (input.community || '').slice(0, 100),
    plotNumber: (input.plotNumber || '').slice(0, 64),
    editedAt: String(input.editedAt || new Date().toISOString()).slice(0, 50),
    editSource: String(input.editSource || 'manual_coordinate_editor').slice(0, 120),
    editedByUid: input.editedByUid ? String(input.editedByUid).slice(0, 128) : null,
    editedByEmail: input.editedByEmail ? String(input.editedByEmail).slice(0, 150) : null,
    editedByLabel: (input.editedByLabel || '').slice(0, 120),
    reason: String(input.reason || 'Engineering coordinate adjustment').trim().slice(0, 500),
    revertedFromLogId: input.revertedFromLogId ? String(input.revertedFromLogId).slice(0, 128) : null,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    userId: String(input.userId).slice(0, 128),
  };
}

export function parsePlotFromFirestore(raw: Record<string, unknown>, docId: string): SharjahPlotRecord | null {
  try {
    const lat = Number(raw.lat);
    const lng = Number(raw.lng);
    if (!isValidSharjahCoord(lat, lng)) return null;

    const classification = raw.classification;
    if (classification !== 'cadastral_plot' && classification !== 'community_centroid') {
      return null;
    }

    if (!raw.plotNumber || !raw.municipality || !raw.community || !raw.userId) {
      return null;
    }

    return {
      ...(raw as unknown as SharjahPlotRecord),
      id: String(raw.id || docId),
      lat,
      lng,
      classification,
      synced: true,
    };
  } catch {
    return null;
  }
}
