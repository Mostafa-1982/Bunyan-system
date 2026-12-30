import { BoundaryVerificationResult, MunicipalityName } from '../types';

/**
 * GeoJSON-compatible coordinate pair: [longitude, latitude]
 */
export type LngLatTuple = readonly [number, number];

/**
 * Linear ring of [lng, lat] vertices
 */
export type LinearRing = readonly LngLatTuple[];

/**
 * GeoJSON-compatible Polygon:
 * - coordinates[0]: exterior boundary ring
 * - coordinates[1..n]: optional interior exclusion holes (e.g., non-Sharjah enclaves)
 */
export interface GeoPolygon {
  type: 'Polygon';
  coordinates: readonly LinearRing[];
}

/**
 * GeoJSON-compatible MultiPolygon covering disconnected enclaves & islands
 */
export interface GeoMultiPolygon {
  type: 'MultiPolygon';
  coordinates: readonly (readonly LinearRing[])[];
}

export interface MunicipalityBoundaryConfig {
  municipality: MunicipalityName;
  nameEn: string;
  /**
   * Honest provenance flag: set to true ONLY if authoritative official GIS shapefiles
   * from SDTPS (دائرة التخطيط والمساحة) are loaded. Screening polygons alone are NOT official proof.
   */
  hasAuthoritativeBoundaryFile: boolean;
  sourceNote: string;
  geometry: GeoMultiPolygon;
}

/**
 * Checks if a coordinate pair is finite and valid on Earth (WGS84), rejecting (0, 0).
 */
export function isValidWGS84Coordinate(lat: number, lng: number): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return false;
  if (lat === 0 && lng === 0) return false;
  return true;
}

/**
 * Checks whether a point sits directly on segment [a, b] within small floating-point epsilon.
 */
function isPointOnSegment(
  lng: number,
  lat: number,
  a: LngLatTuple,
  b: LngLatTuple,
  epsilon = 1e-9
): boolean {
  const squaredLen = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  if (squaredLen < 1e-18) {
    return Math.abs(lng - a[0]) <= epsilon && Math.abs(lat - a[1]) <= epsilon;
  }

  const cross = (lat - a[1]) * (b[0] - a[0]) - (lng - a[0]) * (b[1] - a[1]);
  if (Math.abs(cross) > epsilon * Math.sqrt(squaredLen)) return false;

  const dot = (lng - a[0]) * (b[0] - a[0]) + (lat - a[1]) * (b[1] - a[1]);
  if (dot < -epsilon) return false;

  if (dot - squaredLen > epsilon) return false;

  return true;
}

/**
 * Ray-casting point-in-ring test for closed or unclosed linear rings.
 */
export function isPointInRing(lat: number, lng: number, ring: LinearRing): boolean {
  if (ring.length < 3) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i];
    const b = ring[j];

    if (isPointOnSegment(lng, lat, a, b)) {
      return true;
    }

    const xi = a[0];
    const yi = a[1];
    const xj = b[0];
    const yj = b[1];

    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;

    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

/**
 * Point-in-Polygon check with full support for interior exclusion holes.
 */
export function isPointInPolygon(
  lat: number,
  lng: number,
  polygon: GeoPolygon | readonly LinearRing[]
): boolean {
  if (!isValidWGS84Coordinate(lat, lng)) return false;

  const rings = Array.isArray(polygon) ? polygon : (polygon as GeoPolygon).coordinates;
  if (!rings || rings.length === 0) return false;

  // Must be inside exterior ring
  if (!isPointInRing(lat, lng, rings[0])) {
    return false;
  }

  // Must NOT be inside any interior hole (strictly inside; boundary of hole is excluded)
  for (let h = 1; h < rings.length; h++) {
    if (isPointInRing(lat, lng, rings[h])) {
      return false;
    }
  }

  return true;
}

/**
 * Point-in-MultiPolygon check across multiple disconnected territorial polygons.
 */
export function isPointInMultiPolygon(
  lat: number,
  lng: number,
  multiPolygon: GeoMultiPolygon
): boolean {
  if (!isValidWGS84Coordinate(lat, lng)) return false;
  for (const polyRings of multiPolygon.coordinates) {
    if (isPointInPolygon(lat, lng, polyRings)) {
      return true;
    }
  }
  return false;
}

/**
 * Screening polygons for each of Sharjah's 9 municipalities.
 *
 * IMPORTANT DATA GOVERNANCE NOTICE:
 * Official SDTPS GIS shapefiles / cadastral municipal boundary polygons are NOT bundled
 * in this application (`hasAuthoritativeBoundaryFile: false`).
 * These polygons provide spatial screening against disconnected territory zones and
 * cross-municipality contamination, and MUST report status as 'incomplete' rather than
 * claiming official administrative boundary certification.
 */
export const MUNICIPALITY_BOUNDARY_DEFINITIONS: Record<
  MunicipalityName,
  MunicipalityBoundaryConfig
> = {
  'الشارقة (Sharjah City)': {
    municipality: 'الشارقة (Sharjah City)',
    nameEn: 'Sharjah City',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate multi-polygon territorial screening envelope (Mainland + Abu Musa + Sir Bu Nair); official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        // 1. Sharjah City Mainland (excludes Dubai to SW and Ajman City to NW)
        [
          [
            [55.355, 25.290],
            [55.440, 25.278],
            [55.585, 25.248],
            [55.665, 25.285],
            [55.640, 25.435],
            [55.630, 25.482],
            [55.595, 25.480],
            [55.552, 25.428],
            [55.548, 25.385],
            [55.505, 25.385],
            [55.425, 25.400],
            [55.390, 25.396],
            [55.355, 25.375],
            [55.355, 25.290],
          ],
        ],
        // 2. Abu Musa Island (جزيرة ابو موسى)
        [
          [
            [55.005, 25.862],
            [55.030, 25.850],
            [55.058, 25.862],
            [55.058, 25.890],
            [55.030, 25.902],
            [55.005, 25.890],
            [55.005, 25.862],
          ],
        ],
        // 3. Sir Bu Nair Island (جزيرة صير بو نعير)
        [
          [
            [54.198, 25.215],
            [54.225, 25.202],
            [54.252, 25.215],
            [54.252, 25.242],
            [54.225, 25.255],
            [54.198, 25.242],
            [54.198, 25.215],
          ],
        ],
      ],
    },
  },
  'الحمرية (Al Hamriyah)': {
    municipality: 'الحمرية (Al Hamriyah)',
    nameEn: 'Al Hamriyah',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate coastal screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [55.495, 25.475],
            [55.525, 25.455],
            [55.560, 25.468],
            [55.555, 25.505],
            [55.525, 25.515],
            [55.495, 25.498],
            [55.495, 25.475],
          ],
        ],
      ],
    },
  },
  'البطائح (Al Bataeh)': {
    municipality: 'البطائح (Al Bataeh)',
    nameEn: 'Al Bataeh',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate central desert screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [55.672, 25.175],
            [55.700, 25.148],
            [55.775, 25.165],
            [55.815, 25.225],
            [55.810, 25.288],
            [55.745, 25.288],
            [55.680, 25.265],
            [55.672, 25.175],
          ],
        ],
      ],
    },
  },
  'الذيد (Al Dhaid)': {
    municipality: 'الذيد (Al Dhaid)',
    nameEn: 'Al Dhaid',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate oasis screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [55.830, 25.245],
            [55.860, 25.210],
            [55.925, 25.212],
            [55.938, 25.285],
            [55.922, 25.340],
            [55.855, 25.335],
            [55.832, 25.290],
            [55.830, 25.245],
          ],
        ],
      ],
    },
  },
  'مليحة (Mleiha)': {
    municipality: 'مليحة (Mleiha)',
    nameEn: 'Mleiha',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate archaeological & desert zone screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [55.845, 25.125],
            [55.865, 25.105],
            [55.908, 25.118],
            [55.915, 25.165],
            [55.885, 25.175],
            [55.848, 25.158],
            [55.845, 25.125],
          ],
        ],
      ],
    },
  },
  'المدام (Al Madam)': {
    municipality: 'المدام (Al Madam)',
    nameEn: 'Al Madam',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate southern screening polygons (Al Madam main corridor + Al Ma\'ashi parcel reference zone); official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        // 1. Main Al Madam territory
        [
          [
            [55.645, 24.940],
            [55.720, 24.895],
            [55.845, 24.915],
            [55.940, 24.975],
            [55.935, 25.025],
            [55.835, 25.062],
            [55.740, 25.055],
            [55.645, 25.012],
            [55.645, 24.940],
          ],
        ],
        // 2. Al Ma'ashi parcel reference zone (25.270531, 55.692387)
        [
          [
            [55.672, 25.260],
            [55.692, 25.252],
            [55.712, 25.262],
            [55.710, 25.285],
            [55.688, 25.288],
            [55.672, 25.278],
            [55.672, 25.260],
          ],
        ],
      ],
    },
  },
  'كلباء (Kalba)': {
    municipality: 'كلباء (Kalba)',
    nameEn: 'Kalba',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate East Coast south enclave screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [56.245, 25.005],
            [56.345, 24.998],
            [56.375, 25.022],
            [56.372, 25.095],
            [56.335, 25.106],
            [56.290, 25.085],
            [56.248, 25.035],
            [56.245, 25.005],
          ],
        ],
      ],
    },
  },
  'خورفكان (Khorfakkan)': {
    municipality: 'خورفكان (Khorfakkan)',
    nameEn: 'Khorfakkan',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate East Coast + mountain enclave (Nahwa & Shis) screening multi-polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        // 1. Khorfakkan main coast & wadi
        [
          [
            [56.295, 25.310],
            [56.345, 25.302],
            [56.374, 25.325],
            [56.372, 25.365],
            [56.335, 25.378],
            [56.302, 25.355],
            [56.295, 25.310],
          ],
        ],
        // 2. Al Nahwa (النحوة) & Shis (شيص) enclaves
        [
          [
            [56.225, 25.275],
            [56.265, 25.256],
            [56.298, 25.265],
            [56.296, 25.298],
            [56.250, 25.310],
            [56.225, 25.298],
            [56.225, 25.275],
          ],
        ],
      ],
    },
  },
  'دبا الحصن (Dibba Al Hisn)': {
    municipality: 'دبا الحصن (Dibba Al Hisn)',
    nameEn: 'Dibba Al Hisn',
    hasAuthoritativeBoundaryFile: false,
    sourceNote:
      'Approximate coastal town & Al Hisn Island screening polygon; official SDTPS administrative GIS boundary file not loaded.',
    geometry: {
      type: 'MultiPolygon',
      coordinates: [
        [
          [
            [56.250, 25.605],
            [56.275, 25.598],
            [56.298, 25.612],
            [56.296, 25.635],
            [56.270, 25.644],
            [56.252, 25.628],
            [56.250, 25.605],
          ],
        ],
      ],
    },
  },
};

/**
 * Combined MultiPolygon covering all Sharjah territorial enclaves and islands.
 * Replaces the legacy UAE/Oman bounding-box rectangle check.
 */
export const SHARJAH_TERRITORY_MULTIPOLYGON: GeoMultiPolygon = {
  type: 'MultiPolygon',
  coordinates: Object.values(MUNICIPALITY_BOUNDARY_DEFINITIONS).flatMap(
    (def) => def.geometry.coordinates
  ),
};

/**
 * Verifies coordinates against Sharjah MultiPolygon territory and, when provided,
 * the selected municipality's MultiPolygon screening boundary.
 *
 * Never equates approximate screening containment with official administrative boundary proof.
 */
export function verifySharjahBoundary(
  lat: number,
  lng: number,
  municipality?: string | null
): BoundaryVerificationResult {
  if (!isValidWGS84Coordinate(lat, lng)) {
    return {
      withinEmirateTerritory: false,
      withinSelectedMunicipality: municipality ? false : null,
      status: 'outside_bounds',
      hasAuthoritativeBoundaryFile: false,
      matchedZoneName: null,
      messageAr: 'الإحداثيات غير صالحة أو خارج النطاق الجغرافي لإمارة الشارقة.',
      messageEn: 'Coordinates are invalid or outside Sharjah territorial polygons.',
    };
  }

  // Find which municipality screening polygons match
  const matchedMunicipalities: MunicipalityName[] = [];
  for (const [munKey, config] of Object.entries(MUNICIPALITY_BOUNDARY_DEFINITIONS)) {
    if (isPointInMultiPolygon(lat, lng, config.geometry)) {
      matchedMunicipalities.push(munKey as MunicipalityName);
    }
  }

  const withinEmirateTerritory =
    matchedMunicipalities.length > 0 ||
    isPointInMultiPolygon(lat, lng, SHARJAH_TERRITORY_MULTIPOLYGON);

  if (!withinEmirateTerritory) {
    return {
      withinEmirateTerritory: false,
      withinSelectedMunicipality: municipality ? false : null,
      status: 'outside_bounds',
      hasAuthoritativeBoundaryFile: false,
      matchedZoneName: null,
      messageAr:
        'الإحداثيات تقع خارج النطاق الجغرافي لمضلعات مناطق إمارة الشارقة (فحص MultiPolygon).',
      messageEn:
        'Coordinates fall outside Sharjah territorial MultiPolygon boundaries.',
    };
  }

  if (municipality && municipality in MUNICIPALITY_BOUNDARY_DEFINITIONS) {
    const targetConfig =
      MUNICIPALITY_BOUNDARY_DEFINITIONS[municipality as MunicipalityName];
    const withinSelectedMunicipality = isPointInMultiPolygon(
      lat,
      lng,
      targetConfig.geometry
    );

    if (!withinSelectedMunicipality) {
      return {
        withinEmirateTerritory: true,
        withinSelectedMunicipality: false,
        status: 'municipality_mismatch',
        hasAuthoritativeBoundaryFile: targetConfig.hasAuthoritativeBoundaryFile,
        matchedZoneName: matchedMunicipalities[0] || null,
        messageAr: `الإحداثيات تقع ضمن نطاق الشارقة العام لكنها لا تنتمي إلى نطاق بلدية "${municipality}".`,
        messageEn: `Coordinates lie within Sharjah territory but do not match the selected municipality "${municipality}".`,
      };
    }

    // Because official SDTPS administrative boundary shapefiles are not bundled,
    // report boundary verification honestly as 'incomplete' rather than claiming official certification.
    if (!targetConfig.hasAuthoritativeBoundaryFile) {
      return {
        withinEmirateTerritory: true,
        withinSelectedMunicipality: true,
        status: 'incomplete',
        hasAuthoritativeBoundaryFile: false,
        matchedZoneName: targetConfig.municipality,
        messageAr:
          'التحقق الإداري للحدود غير مكتمل: تقع النقطة ضمن النطاق التقريبي للبلدية، دون توفر ملف حدود رسمي معتمد من دائرة التخطيط والمساحة.',
        messageEn:
          'Municipality boundary verification incomplete: point lies within approximate screening polygon, but authoritative SDTPS administrative GIS boundaries are not available.',
      };
    }

    return {
      withinEmirateTerritory: true,
      withinSelectedMunicipality: true,
      status: 'verified',
      hasAuthoritativeBoundaryFile: true,
      matchedZoneName: targetConfig.municipality,
      messageAr: 'تم التحقق من انتماء الإحداثي لحدود البلدية المحددة.',
      messageEn: 'Coordinate verified within authoritative municipality boundary.',
    };
  }

  // Emirate-level check without municipality specified
  return {
    withinEmirateTerritory: true,
    withinSelectedMunicipality: null,
    status: 'incomplete',
    hasAuthoritativeBoundaryFile: false,
    matchedZoneName: matchedMunicipalities[0] || null,
    messageAr:
      'التحقق من الحدود غير مكتمل: تقع النقطة ضمن مضلعات نطاق الشارقة التقريبية، دون ملف حدود إداري رسمي معتمد.',
    messageEn:
      'Boundary verification incomplete: point is inside Sharjah screening MultiPolygon without an authoritative SDTPS boundary shapefile.',
  };
}

/**
 * Polygon-based territory check replacing the legacy bounding-box rectangle check.
 */
export function isWithinSharjahPolygons(
  lat: number,
  lng: number,
  municipality?: string | null
): boolean {
  const res = verifySharjahBoundary(lat, lng, municipality);
  if (!res.withinEmirateTerritory) return false;
  if (municipality && res.withinSelectedMunicipality === false) return false;
  return true;
}

export interface GeoJSONValidationResult {
  valid: boolean;
  geometryType: string;
  polygonCount: number;
  ringCount: number;
  errors: string[];
  warnings: string[];
}

/**
 * Signed planar shoelace area for a ring of [lng, lat] vertices.
 * Positive => counter-clockwise (RFC 7946 exterior ring).
 * Negative => clockwise (RFC 7946 interior hole ring).
 */
export function computeRingSignedArea(ring: LinearRing): number {
  if (!Array.isArray(ring) || ring.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[i + 1];
    sum += x1 * y2 - x2 * y1;
  }
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (Math.abs(first[0] - last[0]) > 1e-12 || Math.abs(first[1] - last[1]) > 1e-12) {
    sum += last[0] * first[1] - first[0] * last[1];
  }
  return sum / 2;
}

/**
 * Validates GeoJSON Polygon or MultiPolygon structure, vertex finiteness,
 * ring closure, minimum vertex count (>= 4), non-zero area, and RFC 7946 winding order.
 */
export function validateGeoJSONGeometry(
  geometry: GeoPolygon | GeoMultiPolygon | unknown
): GeoJSONValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!geometry || typeof geometry !== 'object') {
    return {
      valid: false,
      geometryType: 'unknown',
      polygonCount: 0,
      ringCount: 0,
      errors: ['Geometry must be a non-null GeoJSON object.'],
      warnings,
    };
  }

  const g = geometry as { type?: unknown; coordinates?: unknown };
  if (g.type !== 'Polygon' && g.type !== 'MultiPolygon') {
    return {
      valid: false,
      geometryType: String(g.type || 'unknown'),
      polygonCount: 0,
      ringCount: 0,
      errors: [`Unsupported geometry type "${String(g.type)}". Expected Polygon or MultiPolygon.`],
      warnings,
    };
  }

  const polygons: unknown[] =
    g.type === 'Polygon'
      ? [g.coordinates]
      : Array.isArray(g.coordinates)
      ? g.coordinates
      : [];

  if (!Array.isArray(g.coordinates) || polygons.length === 0) {
    errors.push(`${g.type} must contain at least one polygon coordinate array.`);
    return {
      valid: false,
      geometryType: g.type,
      polygonCount: 0,
      ringCount: 0,
      errors,
      warnings,
    };
  }

  let totalRings = 0;

  polygons.forEach((polyRaw, polyIdx) => {
    if (!Array.isArray(polyRaw) || polyRaw.length === 0) {
      errors.push(`Polygon[${polyIdx}] must contain at least an exterior linear ring.`);
      return;
    }

    polyRaw.forEach((ringRaw, ringIdx) => {
      totalRings++;
      if (!Array.isArray(ringRaw) || ringRaw.length < 4) {
        errors.push(
          `Polygon[${polyIdx}].ring[${ringIdx}] must have at least 4 vertices (closed LinearRing).`
        );
        return;
      }

      for (let vIdx = 0; vIdx < ringRaw.length; vIdx++) {
        const pt = ringRaw[vIdx];
        if (
          !Array.isArray(pt) ||
          pt.length < 2 ||
          typeof pt[0] !== 'number' ||
          typeof pt[1] !== 'number' ||
          !isValidWGS84Coordinate(pt[1], pt[0])
        ) {
          errors.push(
            `Polygon[${polyIdx}].ring[${ringIdx}][${vIdx}] has invalid WGS84 [lng, lat] coordinates.`
          );
          return;
        }
      }

      const ring = ringRaw as LinearRing;
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (Math.abs(first[0] - last[0]) > 1e-9 || Math.abs(first[1] - last[1]) > 1e-9) {
        errors.push(
          `Polygon[${polyIdx}].ring[${ringIdx}] is not closed (first vertex !== last vertex).`
        );
      }

      const signedArea = computeRingSignedArea(ring);
      if (Math.abs(signedArea) <= 1e-12) {
        errors.push(
          `Polygon[${polyIdx}].ring[${ringIdx}] has zero area (collinear or degenerate ring).`
        );
      } else if (ringIdx === 0 && signedArea < 0) {
        warnings.push(
          `Polygon[${polyIdx}] exterior ring uses clockwise orientation (RFC 7946 recommends CCW).`
        );
      } else if (ringIdx > 0 && signedArea > 0) {
        warnings.push(
          `Polygon[${polyIdx}] interior hole ring[${ringIdx}] uses CCW orientation (RFC 7946 recommends CW).`
        );
      }
    });
  });

  return {
    valid: errors.length === 0,
    geometryType: g.type,
    polygonCount: polygons.length,
    ringCount: totalRings,
    errors,
    warnings,
  };
}

/**
 * Audits all 9 municipality boundary definitions for GeoJSON ring & coordinate validity.
 */
export function auditAllMunicipalityBoundaries(): {
  totalMunicipalities: number;
  validGeometryCount: number;
  authoritativeCount: number;
  results: Record<string, GeoJSONValidationResult & { hasAuthoritativeBoundaryFile: boolean }>;
} {
  const results: Record<string, GeoJSONValidationResult & { hasAuthoritativeBoundaryFile: boolean }> = {};
  let validGeometryCount = 0;
  let authoritativeCount = 0;

  for (const [mun, config] of Object.entries(MUNICIPALITY_BOUNDARY_DEFINITIONS)) {
    const validation = validateGeoJSONGeometry(config.geometry);
    if (validation.valid) validGeometryCount++;
    if (config.hasAuthoritativeBoundaryFile) authoritativeCount++;
    results[mun] = {
      ...validation,
      hasAuthoritativeBoundaryFile: config.hasAuthoritativeBoundaryFile,
    };
  }

  return {
    totalMunicipalities: Object.keys(MUNICIPALITY_BOUNDARY_DEFINITIONS).length,
    validGeometryCount,
    authoritativeCount,
    results,
  };
}

export interface StagedBoundaryImportReport {
  valid: boolean;
  appliedToRuntime: false;
  stagedMunicipalities: {
    municipality: string;
    geometryType: string;
    polygonCount: number;
    warnings: string[];
  }[];
  errors: string[];
  notes: string;
}

/**
 * Non-destructive staging importer for future official SDTPS Shapefile->GeoJSON FeatureCollections.
 * Validates all geometries and municipality keys strictly WITHOUT mutating runtime screening polygons.
 */
export function validateAndStageOfficialBoundaryPackage(
  rawPackage: unknown
): StagedBoundaryImportReport {
  const errors: string[] = [];
  const stagedMunicipalities: StagedBoundaryImportReport['stagedMunicipalities'] = [];

  if (!rawPackage || typeof rawPackage !== 'object') {
    return {
      valid: false,
      appliedToRuntime: false,
      stagedMunicipalities,
      errors: ['Boundary package must be a GeoJSON FeatureCollection object.'],
      notes: 'Non-destructive staging validation only; runtime screening polygons untouched.',
    };
  }

  const pkg = rawPackage as { type?: unknown; features?: unknown };
  if (pkg.type !== 'FeatureCollection' || !Array.isArray(pkg.features) || pkg.features.length === 0) {
    return {
      valid: false,
      appliedToRuntime: false,
      stagedMunicipalities,
      errors: ['Expected GeoJSON FeatureCollection with a non-empty features array.'],
      notes: 'Non-destructive staging validation only; runtime screening polygons untouched.',
    };
  }

  const validMunKeys = new Set(Object.keys(MUNICIPALITY_BOUNDARY_DEFINITIONS));

  pkg.features.forEach((featRaw, idx) => {
    if (!featRaw || typeof featRaw !== 'object') {
      errors.push(`Feature[${idx}] is not a valid object.`);
      return;
    }
    const feat = featRaw as {
      type?: unknown;
      properties?: { municipality?: unknown; sourceDocument?: unknown };
      geometry?: unknown;
    };
    if (feat.type !== 'Feature') {
      errors.push(`Feature[${idx}] must have type "Feature".`);
      return;
    }
    const mun = typeof feat.properties?.municipality === 'string' ? feat.properties.municipality.trim() : '';
    if (!mun || !validMunKeys.has(mun)) {
      errors.push(`Feature[${idx}] has unrecognized municipality key "${mun}".`);
      return;
    }
    const sourceDoc =
      typeof feat.properties?.sourceDocument === 'string' ? feat.properties.sourceDocument.trim() : '';
    if (!sourceDoc) {
      errors.push(`Feature[${idx}] ("${mun}") must declare properties.sourceDocument for official provenance.`);
      return;
    }

    const geomValidation = validateGeoJSONGeometry(feat.geometry);
    if (!geomValidation.valid) {
      errors.push(`Feature[${idx}] ("${mun}") invalid geometry: ${geomValidation.errors.join('; ')}`);
      return;
    }

    stagedMunicipalities.push({
      municipality: mun,
      geometryType: geomValidation.geometryType,
      polygonCount: geomValidation.polygonCount,
      warnings: geomValidation.warnings,
    });
  });

  return {
    valid: errors.length === 0 && stagedMunicipalities.length > 0,
    appliedToRuntime: false,
    stagedMunicipalities,
    errors,
    notes:
      errors.length === 0
        ? 'All official boundary features passed GeoJSON structural & provenance validation. Ready for reviewed static integration (non-destructive staging).'
        : 'Staging validation rejected one or more features; existing runtime screening boundaries remain safely unchanged.',
  };
}

