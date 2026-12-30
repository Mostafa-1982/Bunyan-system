import { MUNICIPALITIES_DATA } from './sharjahData';
import { SHARJAH_COMMUNITY_COORDINATES } from './communityCoordinates';
import { ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT } from './originalCoordinatesSnapshot';
import { latLngToUTM, utmToLatLng } from '../utils/coordinateConversion';
import { verifySharjahBoundary, isValidWGS84Coordinate } from '../utils/sharjahBoundaries';
import { DocumentedCoordinateRecord } from '../types';

export type DuplicateGroupClassification =
  | 'justified_shared_hub'
  | 'justified_key_alias'
  | 'needs_review'
  | 'conflict';

export interface ClassifiedDuplicateGroup {
  coordinate: string;
  keys: string[];
  classification: DuplicateGroupClassification;
  rationaleAr: string;
  rationaleEn: string;
}

const KNOWN_DUPLICATE_CLASSIFICATIONS: Record<
  string,
  {
    classification: DuplicateGroupClassification;
    rationaleAr: string;
    rationaleEn: string;
  }
> = {
  '25.346000, 55.394000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية الشارقة مشترك مع المركز الإداري الرئيسي لحي القاسمية.',
    rationaleEn: 'Sharjah City municipality hub coordinate shared intentionally with central Al Qasimiyah.',
  },
  '25.288000, 55.881000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية الذيد مشترك مع مركز ضاحية الذيد الرئيسية.',
    rationaleEn: 'Al Dhaid municipality hub coordinate shared intentionally with central Al Dhaid district.',
  },
  '24.962000, 55.768000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية المدام مشترك مع منطقة تجارية المدام المركزية.',
    rationaleEn: 'Al Madam municipality hub coordinate shared intentionally with central Tijariyah Al Madam.',
  },
  '25.270531, 55.692387': {
    classification: 'justified_key_alias',
    rationaleAr: 'تطابق مقصود بين المفتاح الأساسي "المعاشي" والمفتاح النطاقي "المدام (Al Madam)|المعاشي" لنفس المرجع المقدّم.',
    rationaleEn: 'Intentional key alias mapping bare "المعاشي" and scoped "المدام (Al Madam)|المعاشي" to the same reference.',
  },
  '25.142000, 55.879000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية مليحة مشترك مع مليحة المركزية.',
    rationaleEn: 'Mleiha municipality hub coordinate shared intentionally with Central Mleiha.',
  },
  '25.495000, 55.528000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية الحمرية مشترك مع الحمرية المركزية.',
    rationaleEn: 'Al Hamriyah municipality hub coordinate shared intentionally with Central Al Hamriyah.',
  },
  '25.075000, 56.357000': {
    classification: 'justified_shared_hub',
    rationaleAr: 'مرجع مركز بلدية كلباء مشترك مع مركز مدينة كلباء.',
    rationaleEn: 'Kalba municipality hub coordinate shared intentionally with central Kalba City district.',
  },
};

/**
 * Explicit Municipality-Scoped Alias Map for canonical (municipality, community) pairs.
 * A null target means the community has an explicit MISSING_COORDINATE status.
 */
export const MUNICIPALITY_COMMUNITY_KEY_MAP: Readonly<Record<string, string | null>> = Object.freeze({
  'خورفكان (Khorfakkan)|حي الشرق': 'حي الشرق (خورفكان)',
  'خورفكان (Khorfakkan)|حي الغرب': 'حي الغرب (خورفكان)',
  'المدام (Al Madam)|النهدة': 'النهدة (المدام)',
  'المدام (Al Madam)|اليفر': null,
  'المدام (Al Madam)|المعاشي': 'المدام (Al Madam)|المعاشي',
  'الذيد (Al Dhaid)|اليفر': 'اليفر',
  'الشارقة (Sharjah City)|حي الشرق': 'حي الشرق',
  'الشارقة (Sharjah City)|حي الغرب': 'حي الغرب',
  'الشارقة (Sharjah City)|حي النهدة': 'حي النهدة',
});

/**
 * Authoritative Plot 783 Reference Definition (User-Provided, Not Independently Verified)
 */
export const PLOT_783_AL_MAASHI_RECORD: DocumentedCoordinateRecord = (() => {
  const lat = 25.270531;
  const lng = 55.692387;
  const utm = latLngToUTM(lat, lng);
  const boundary = verifySharjahBoundary(lat, lng, 'المدام (Al Madam)');
  return Object.freeze({
    municipality: 'المدام (Al Madam)',
    community: 'المعاشي',
    plotNumber: '783',
    latitude: lat,
    longitude: lng,
    easting: utm.easting,
    northing: utm.northing,
    coordinateSystem: 'WGS84',
    epsg: 4326,
    utmProjection: 'UTM Zone 40N (EPSG:32640)',
    classification: 'cadastral_plot',
    source: 'User-provided Plot Reference',
    sourceDocument: null,
    verificationStatus: 'Not independently verified against an official cadastral document',
    verifiedAt: null,
    verifiedBy: null,
    notes:
      'User-provided coordinate reference for Plot 783 in Al Ma\'ashi (Al Madam). Preserved strictly without claiming SDTPS survey certification.',
    sourceKey: 'المدام (Al Madam)|المعاشي',
    boundaryVerificationStatus: boundary.status,
  });
})();

/**
 * Build unified documented records for all 112 canonical (municipality, community) pairs.
 */
export const DOCUMENTED_COMMUNITY_RECORDS: readonly DocumentedCoordinateRecord[] = (() => {
  const list: DocumentedCoordinateRecord[] = [];

  for (const [municipality, communities] of Object.entries(MUNICIPALITIES_DATA)) {
    for (const community of communities) {
      const compositeKey = `${municipality}|${community}`;
      const mappedKey =
        compositeKey in MUNICIPALITY_COMMUNITY_KEY_MAP
          ? MUNICIPALITY_COMMUNITY_KEY_MAP[compositeKey]
          : community;

      if (mappedKey === null) {
        list.push(
          Object.freeze({
            municipality,
            community,
            latitude: null,
            longitude: null,
            easting: null,
            northing: null,
            coordinateSystem: 'WGS84',
            epsg: 4326,
            utmProjection: 'UTM Zone 40N (EPSG:32640)',
            classification: 'search_failure',
            source: 'Missing coordinate in project dataset',
            sourceDocument: null,
            verificationStatus: 'Missing coordinate — no fabricated fallback allowed',
            verifiedAt: null,
            verifiedBy: null,
            notes:
              'Explicitly unmapped to prevent cross-municipality contamination with Al Dhaid | اليفر. Requires official SDTPS coordinates.',
            sourceKey: null,
            boundaryVerificationStatus: 'outside_bounds',
          })
        );
        continue;
      }

      const coords = ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT[mappedKey];
      if (!coords) {
        list.push(
          Object.freeze({
            municipality,
            community,
            latitude: null,
            longitude: null,
            easting: null,
            northing: null,
            coordinateSystem: 'WGS84',
            epsg: 4326,
            utmProjection: 'UTM Zone 40N (EPSG:32640)',
            classification: 'search_failure',
            source: 'Missing coordinate in project dataset',
            sourceDocument: null,
            verificationStatus: 'Missing coordinate — no record found',
            verifiedAt: null,
            verifiedBy: null,
            notes: 'No coordinate entry exists for this community.',
            sourceKey: null,
            boundaryVerificationStatus: 'outside_bounds',
          })
        );
        continue;
      }

      const utm = latLngToUTM(coords.lat, coords.lng);
      const boundary = verifySharjahBoundary(coords.lat, coords.lng, municipality);
      const isMaashiCentroid = compositeKey === 'المدام (Al Madam)|المعاشي';

      list.push(
        Object.freeze({
          municipality,
          community,
          latitude: coords.lat,
          longitude: coords.lng,
          easting: utm.easting,
          northing: utm.northing,
          coordinateSystem: 'WGS84',
          epsg: 4326,
          utmProjection: 'UTM Zone 40N (EPSG:32640)',
          classification: 'community_centroid',
          source: 'Project Community Centroid Dataset',
          sourceDocument: null,
          verificationStatus:
            'Unverified indicative community centroid in project dataset — requires official SDTPS survey document',
          verifiedAt: null,
          verifiedBy: null,
          notes: isMaashiCentroid
            ? 'Community centroid falls back to the known Al Ma\'ashi coordinate (25.270531, 55.692387); never promoted to cadastral_plot except when plotNumber === 783.'
            : 'Indicative community center coordinate for general navigation only; does not locate individual parcel boundaries.',
          sourceKey: mappedKey,
          boundaryVerificationStatus: boundary.status,
        })
      );
    }
  }

  return Object.freeze(list);
})();

export interface CoordinateDatabaseAudit {
  totalCanonicalPairs: number;
  totalSnapshotKeys: number;
  validCentroidCount: number;
  missingCoordinateCount: number;
  userProvidedPlotRefCount: number;
  officiallyVerifiedCount: number;
  undocumentedRecordCount: number;
  boundaryVerifiedCount: number;
  boundaryIncompleteCount: number;
  boundaryFailedCount: number;
  invalidOrZeroCount: number;
  maxUtmRoundTripErrorDegrees: number;
  duplicateCoordinateGroups: ClassifiedDuplicateGroup[];
  conflictDuplicateCount: number;
  needsReviewDuplicateCount: number;
  missingRecords: { municipality: string; community: string }[];
  snapshotIntegrityMatch: boolean;
}

/**
 * Generates an honest, programmatic audit of the entire coordinate database.
 */
export function auditCoordinateDatabase(): CoordinateDatabaseAudit {
  const validCentroidCount = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) => r.classification === 'community_centroid'
  ).length;
  const missingRecords = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) => r.classification === 'search_failure'
  ).map((r) => ({ municipality: r.municipality, community: r.community }));

  const officiallyVerifiedCount = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) => r.sourceDocument !== null && r.verifiedAt !== null
  ).length;

  const boundaryVerifiedCount = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) => r.boundaryVerificationStatus === 'verified'
  ).length;
  const boundaryIncompleteCount = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) => r.boundaryVerificationStatus === 'incomplete'
  ).length;
  const boundaryFailedCount = DOCUMENTED_COMMUNITY_RECORDS.filter(
    (r) =>
      r.boundaryVerificationStatus === 'outside_bounds' ||
      r.boundaryVerificationStatus === 'municipality_mismatch'
  ).length;

  // Sweep all 111 valid community centroids + Plot 783 for NaN, (0,0), and UTM round-trip accuracy
  let invalidOrZeroCount = 0;
  let maxUtmRoundTripErrorDegrees = 0;
  const recordsToSweep = [
    ...DOCUMENTED_COMMUNITY_RECORDS.filter((r) => r.classification !== 'search_failure'),
    PLOT_783_AL_MAASHI_RECORD,
  ];
  for (const rec of recordsToSweep) {
    if (
      rec.latitude === null ||
      rec.longitude === null ||
      !isValidWGS84Coordinate(rec.latitude, rec.longitude)
    ) {
      invalidOrZeroCount++;
      continue;
    }
    const utm = latLngToUTM(rec.latitude, rec.longitude);
    const back = utmToLatLng(utm.easting, utm.northing, 40, true);
    const err = Math.max(Math.abs(back.lat - rec.latitude), Math.abs(back.lng - rec.longitude));
    if (err > maxUtmRoundTripErrorDegrees) {
      maxUtmRoundTripErrorDegrees = err;
    }
  }

  // Detect & classify duplicate / identical coordinate pairs across SHARJAH_COMMUNITY_COORDINATES
  const byCoord = new Map<string, string[]>();
  for (const [key, val] of Object.entries(SHARJAH_COMMUNITY_COORDINATES)) {
    const coordStr = `${val.lat.toFixed(6)}, ${val.lng.toFixed(6)}`;
    const existing = byCoord.get(coordStr) || [];
    existing.push(key);
    byCoord.set(coordStr, existing);
  }
  const duplicateCoordinateGroups: ClassifiedDuplicateGroup[] = Array.from(byCoord.entries())
    .filter(([, keys]) => keys.length > 1)
    .map(([coordinate, keys]) => {
      const known = KNOWN_DUPLICATE_CLASSIFICATIONS[coordinate];
      if (known) {
        return {
          coordinate,
          keys,
          classification: known.classification,
          rationaleAr: known.rationaleAr,
          rationaleEn: known.rationaleEn,
        };
      }
      return {
        coordinate,
        keys,
        classification: 'needs_review',
        rationaleAr: 'تطابق إحداثي غير مصنف مسبقاً — يتطلب مراجعة مساحية.',
        rationaleEn: 'Unclassified duplicate coordinate group — requires survey review.',
      };
    });

  const conflictDuplicateCount = duplicateCoordinateGroups.filter(
    (g) => g.classification === 'conflict'
  ).length;
  const needsReviewDuplicateCount = duplicateCoordinateGroups.filter(
    (g) => g.classification === 'needs_review'
  ).length;

  // Check untouched snapshot integrity
  const origKeys = Object.keys(ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT);
  const currKeys = Object.keys(SHARJAH_COMMUNITY_COORDINATES);
  const snapshotIntegrityMatch =
    origKeys.length === currKeys.length &&
    origKeys.every(
      (k) =>
        SHARJAH_COMMUNITY_COORDINATES[k] &&
        SHARJAH_COMMUNITY_COORDINATES[k].lat === ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT[k].lat &&
        SHARJAH_COMMUNITY_COORDINATES[k].lng === ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT[k].lng
    );

  return {
    totalCanonicalPairs: DOCUMENTED_COMMUNITY_RECORDS.length,
    totalSnapshotKeys: origKeys.length,
    validCentroidCount,
    missingCoordinateCount: missingRecords.length,
    userProvidedPlotRefCount: 1, // Plot 783 in Al Ma'ashi
    officiallyVerifiedCount,
    undocumentedRecordCount: DOCUMENTED_COMMUNITY_RECORDS.length + 1 - officiallyVerifiedCount,
    boundaryVerifiedCount,
    boundaryIncompleteCount,
    boundaryFailedCount,
    invalidOrZeroCount,
    maxUtmRoundTripErrorDegrees,
    duplicateCoordinateGroups,
    conflictDuplicateCount,
    needsReviewDuplicateCount,
    missingRecords,
    snapshotIntegrityMatch,
  };
}
