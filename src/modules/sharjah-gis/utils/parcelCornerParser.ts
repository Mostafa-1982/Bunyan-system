import { latLngToUTM, utmToLatLng } from '../../../utils/coordinateConversion';
import { verifySharjahBoundary, isValidWGS84Coordinate } from '../../../utils/sharjahBoundaries';
import { calculateHaversineDistanceMeters } from '../../../utils/spatialDistance';
import type { BoundaryVerificationResult } from '../../../types';

export type CornerInputFormat = 'auto' | 'wgs84_lat_lng' | 'wgs84_lng_lat' | 'utm40n';

export interface ParcelCorner {
  id: string;
  label: string;
  lat: number;
  lng: number;
  easting: number;
  northing: number;
  edgeLengthToNextM: number;
  localX: number; // meters East relative to centroid
  localY: number; // meters North relative to centroid
}

export interface ParsedParcelPolygon {
  corners: ParcelCorner[];
  sourceFormat: 'geojson' | 'kml' | 'csv' | 'manual';
  areaSqM: number;
  areaSqFt: number;
  perimeterM: number;
  boundingLengthM: number;
  boundingWidthM: number;
  centroidLat: number;
  centroidLng: number;
  centroidEasting: number;
  centroidNorthing: number;
  boundaryVerification: BoundaryVerificationResult;
  outOfBoundsCorners: string[];
}

export interface ParseResult {
  ok: boolean;
  polygon: ParsedParcelPolygon | null;
  errorAr?: string;
  errorEn?: string;
  warningsAr: string[];
  warningsEn: string[];
}

const ARABIC_DIGITS: Record<string, string> = {
  '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4',
  '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9',
  '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4',
  '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9',
};

function normalizeDigits(text: string): string {
  return String(text || '').replace(/[٠-٩۰-۹]/g, (c) => ARABIC_DIGITS[c] ?? c);
}

function isUtm40NPair(a: number, b: number): boolean {
  return a >= 100000 && a <= 900000 && b >= 2000000 && b <= 3500000;
}

function isWgsLatLngPair(a: number, b: number): boolean {
  return a >= 20 && a <= 28 && b >= 50 && b <= 58;
}

function isWgsLngLatPair(a: number, b: number): boolean {
  return a >= 50 && a <= 58 && b >= 20 && b <= 28;
}

function closePointsEqual(p1: { lat: number; lng: number }, p2: { lat: number; lng: number }): boolean {
  const dist = calculateHaversineDistanceMeters(p1.lat, p1.lng, p2.lat, p2.lng);
  return dist !== null && dist < 0.05;
}

function pairToWgs84(
  a: number,
  b: number,
  mode: CornerInputFormat
): { lat: number; lng: number } | null {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;

  if (mode === 'utm40n') {
    if (isUtm40NPair(a, b)) return utmToLatLng(a, b, 40, true);
    if (isUtm40NPair(b, a)) return utmToLatLng(b, a, 40, true);
    return null;
  }

  if (mode === 'wgs84_lat_lng') {
    return isValidWGS84Coordinate(a, b) ? { lat: a, lng: b } : null;
  }

  if (mode === 'wgs84_lng_lat') {
    return isValidWGS84Coordinate(b, a) ? { lat: b, lng: a } : null;
  }

  // Auto-detect
  if (isUtm40NPair(a, b)) return utmToLatLng(a, b, 40, true);
  if (isUtm40NPair(b, a)) return utmToLatLng(b, a, 40, true);
  if (isWgsLatLngPair(a, b)) return { lat: a, lng: b };
  if (isWgsLngLatPair(a, b)) return { lat: b, lng: a };
  if (isValidWGS84Coordinate(a, b)) return { lat: a, lng: b };
  return null;
}

export function buildParcelPolygonFromWgs84(
  rawPoints: Array<{ lat: number; lng: number; label?: string }>,
  sourceFormat: ParsedParcelPolygon['sourceFormat'],
  municipality?: string | null
): ParseResult {
  const warningsAr: string[] = [];
  const warningsEn: string[] = [];

  const cleaned = rawPoints.filter((p) => isValidWGS84Coordinate(p.lat, p.lng));
  // Drop closing duplicate vertex if present
  while (cleaned.length >= 2 && closePointsEqual(cleaned[0], cleaned[cleaned.length - 1])) {
    cleaned.pop();
  }

  if (cleaned.length < 3) {
    return {
      ok: false,
      polygon: null,
      errorAr: 'يجب توفير 3 زوايا (أركان) صالحة على الأقل لتكوين مضلع قطعة الأرض.',
      errorEn: 'At least 3 valid corner coordinates are required to form a parcel polygon.',
      warningsAr,
      warningsEn,
    };
  }

  const utmPoints = cleaned.map((pt, i) => {
    const utm = latLngToUTM(pt.lat, pt.lng);
    return {
      id: `corner-${i + 1}`,
      label: pt.label?.trim() || `P${i + 1}`,
      lat: Number(pt.lat.toFixed(7)),
      lng: Number(pt.lng.toFixed(7)),
      easting: Number(utm.easting.toFixed(2)),
      northing: Number(utm.northing.toFixed(2)),
    };
  });

  // Compute centroid in WGS84 and UTM
  const n = utmPoints.length;
  const centroidLat = Number((utmPoints.reduce((s, p) => s + p.lat, 0) / n).toFixed(7));
  const centroidLng = Number((utmPoints.reduce((s, p) => s + p.lng, 0) / n).toFixed(7));
  const centroidEasting = Number((utmPoints.reduce((s, p) => s + p.easting, 0) / n).toFixed(2));
  const centroidNorthing = Number((utmPoints.reduce((s, p) => s + p.northing, 0) / n).toFixed(2));

  // Local metric coordinates relative to centroid
  const localXs = utmPoints.map((p) => Number((p.easting - centroidEasting).toFixed(2)));
  const localYs = utmPoints.map((p) => Number((p.northing - centroidNorthing).toFixed(2)));

  // Shoelace area in m² (exact UTM planar approximation for parcel scale)
  let doubleArea = 0;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    doubleArea += localXs[i] * localYs[j] - localXs[j] * localYs[i];
  }
  const areaSqM = Number((Math.abs(doubleArea) / 2).toFixed(2));
  const areaSqFt = Number((areaSqM * 10.7639104167).toFixed(2));

  // Bounding box dimensions in meters
  const minX = Math.min(...localXs);
  const maxX = Math.max(...localXs);
  const minY = Math.min(...localYs);
  const maxY = Math.max(...localYs);
  const boundingWidthM = Number((maxX - minX).toFixed(2));
  const boundingLengthM = Number((maxY - minY).toFixed(2));

  // Edge segment lengths (using exact Haversine meters)
  let perimeterM = 0;
  const corners: ParcelCorner[] = utmPoints.map((p, i) => {
    const next = utmPoints[(i + 1) % n];
    const dist = calculateHaversineDistanceMeters(p.lat, p.lng, next.lat, next.lng) ?? 0;
    perimeterM += dist;
    return {
      ...p,
      edgeLengthToNextM: Number(dist.toFixed(2)),
      localX: localXs[i],
      localY: localYs[i],
    };
  });
  perimeterM = Number(perimeterM.toFixed(2));

  // Boundary verification on centroid and each corner
  const boundaryVerification = verifySharjahBoundary(centroidLat, centroidLng, municipality || undefined);
  const outOfBoundsCorners: string[] = [];
  for (const c of corners) {
    const check = verifySharjahBoundary(c.lat, c.lng, municipality || undefined);
    if (!check.withinEmirateTerritory) {
      outOfBoundsCorners.push(c.label);
    }
  }
  if (outOfBoundsCorners.length > 0) {
    warningsAr.push(
      `الزوايا (${outOfBoundsCorners.join(', ')}) تقع خارج النطاق الجغرافي لإمارة الشارقة.`
    );
    warningsEn.push(
      `Corners (${outOfBoundsCorners.join(', ')}) fall outside Sharjah territorial bounds.`
    );
  }
  if (boundaryVerification.status === 'municipality_mismatch') {
    warningsAr.push(boundaryVerification.messageAr);
    warningsEn.push(boundaryVerification.messageEn);
  }

  return {
    ok: true,
    polygon: {
      corners,
      sourceFormat,
      areaSqM,
      areaSqFt,
      perimeterM,
      boundingLengthM,
      boundingWidthM,
      centroidLat,
      centroidLng,
      centroidEasting,
      centroidNorthing,
      boundaryVerification,
      outOfBoundsCorners,
    },
    warningsAr,
    warningsEn,
  };
}

function tryParseGeoJson(raw: string, municipality?: string | null): ParseResult | null {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return {
      ok: false,
      polygon: null,
      errorAr: 'صيغة JSON / GeoJSON غير صالحة. يرجى التحقق من الأقواس والفواصل.',
      errorEn: 'Invalid JSON / GeoJSON syntax.',
      warningsAr: [],
      warningsEn: [],
    };
  }

  const extractCoords = (obj: any): number[][] | null => {
    if (!obj) return null;
    if (obj.type === 'FeatureCollection' && Array.isArray(obj.features)) {
      for (const feat of obj.features) {
        const res = extractCoords(feat);
        if (res) return res;
      }
      return null;
    }
    if (obj.type === 'Feature' && obj.geometry) {
      return extractCoords(obj.geometry);
    }
    if (obj.type === 'Polygon' && Array.isArray(obj.coordinates) && Array.isArray(obj.coordinates[0])) {
      return obj.coordinates[0] as number[][];
    }
    if (
      obj.type === 'MultiPolygon' &&
      Array.isArray(obj.coordinates) &&
      Array.isArray(obj.coordinates[0]?.[0])
    ) {
      return obj.coordinates[0][0] as number[][];
    }
    if (Array.isArray(obj) && obj.length >= 3 && Array.isArray(obj[0])) {
      return obj as number[][];
    }
    return null;
  };

  const ring = extractCoords(parsed);
  if (!ring || ring.length < 3) {
    return {
      ok: false,
      polygon: null,
      errorAr: 'لم يتم العثور على مضلع (Polygon) يحتوي على 3 نقاط على الأقل داخل ملف GeoJSON.',
      errorEn: 'No Polygon ring with at least 3 vertices found in GeoJSON.',
      warningsAr: [],
      warningsEn: [],
    };
  }

  const points: Array<{ lat: number; lng: number }> = [];
  for (const tuple of ring) {
    if (Array.isArray(tuple) && tuple.length >= 2) {
      const lng = Number(tuple[0]);
      const lat = Number(tuple[1]);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        // GeoJSON standard is [lng, lat], but auto-swap if clearly UTM
        const wgs = pairToWgs84(lng, lat, isUtm40NPair(lng, lat) ? 'utm40n' : 'wgs84_lng_lat');
        if (wgs) points.push(wgs);
      }
    }
  }

  return buildParcelPolygonFromWgs84(points, 'geojson', municipality);
}

function tryParseKml(raw: string, municipality?: string | null): ParseResult | null {
  if (!raw.includes('<coordinates') && !raw.toLowerCase().includes('<kml')) return null;
  const match = raw.match(/<coordinates[^>]*>([\s\S]*?)<\/coordinates>/i);
  if (!match) {
    return {
      ok: false,
      polygon: null,
      errorAr: 'لم يتم العثور على وسم <coordinates> داخل ملف KML.',
      errorEn: 'No <coordinates> tag found inside KML content.',
      warningsAr: [],
      warningsEn: [],
    };
  }

  const tokens = normalizeDigits(match[1])
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const points: Array<{ lat: number; lng: number }> = [];
  for (const token of tokens) {
    const parts = token.split(',').map((s) => Number(s.trim()));
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) {
      // KML standard is lng,lat[,alt]
      const wgs = pairToWgs84(parts[0], parts[1], 'wgs84_lng_lat');
      if (wgs) points.push(wgs);
    }
  }
  return buildParcelPolygonFromWgs84(points, 'kml', municipality);
}

function parseCsvOrLines(
  raw: string,
  mode: CornerInputFormat,
  municipality?: string | null
): ParseResult {
  const normalized = normalizeDigits(raw);
  const lines = normalized
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const points: Array<{ lat: number; lng: number; label?: string }> = [];

  for (let idx = 0; idx < lines.length; idx++) {
    const line = lines[idx];
    const parts = line
      .split(/[,\t;]+|\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length < 2) continue;

    // Extract numeric values while keeping optional leading label (like P1, C1, 1)
    const numericIndices: number[] = [];
    parts.forEach((p, i) => {
      if (/^-?\d+(?:\.\d+)?$/.test(p)) numericIndices.push(i);
    });

    if (numericIndices.length < 2) {
      // Likely header row
      continue;
    }

    let label: string | undefined;
    let aStr: string;
    let bStr: string;

    if (numericIndices.length >= 3 && parts[0].length <= 6 && !parts[0].includes('.')) {
      label = parts[0];
      aStr = parts[numericIndices[1]];
      bStr = parts[numericIndices[2]];
    } else if (numericIndices[0] > 0) {
      label = parts[0];
      aStr = parts[numericIndices[0]];
      bStr = parts[numericIndices[1]];
    } else {
      aStr = parts[numericIndices[0]];
      bStr = parts[numericIndices[1]];
    }

    const a = Number(aStr);
    const b = Number(bStr);
    const wgs = pairToWgs84(a, b, mode);
    if (wgs) {
      points.push({ lat: wgs.lat, lng: wgs.lng, label });
    }
  }

  if (points.length === 0) {
    return {
      ok: false,
      polygon: null,
      errorAr: 'لم يتم التعرف على إحداثيات صالحة. استخدم صيغة CSV مثل (lat, lng) أو (Easting, Northing) أو GeoJSON أو KML.',
      errorEn: 'No valid coordinates detected. Use CSV (lat, lng or Easting, Northing), GeoJSON, or KML.',
      warningsAr: [],
      warningsEn: [],
    };
  }

  return buildParcelPolygonFromWgs84(points, 'csv', municipality);
}

export function parseParcelCornersText(
  rawText: string,
  mode: CornerInputFormat = 'auto',
  municipality?: string | null
): ParseResult {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) {
    return {
      ok: false,
      polygon: null,
      errorAr: 'يرجى لصق إحداثيات الزوايا أو رفع ملف CSV / GeoJSON / KML.',
      errorEn: 'Please paste corner coordinates or upload a CSV / GeoJSON / KML file.',
      warningsAr: [],
      warningsEn: [],
    };
  }

  const geoRes = tryParseGeoJson(trimmed, municipality);
  if (geoRes) return geoRes;

  const kmlRes = tryParseKml(trimmed, municipality);
  if (kmlRes) return kmlRes;

  return parseCsvOrLines(trimmed, mode, municipality);
}

export function exportCornersToGeoJson(
  polygon: ParsedParcelPolygon,
  meta?: { plotNumber?: string; municipality?: string; community?: string }
): string {
  const ring = polygon.corners.map((c) => [c.lng, c.lat]);
  if (ring.length > 0) {
    ring.push([ring[0][0], ring[0][1]]);
  }
  const geojson = {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          plotNumber: meta?.plotNumber || '',
          municipality: meta?.municipality || '',
          community: meta?.community || '',
          areaSqM: polygon.areaSqM,
          areaSqFt: polygon.areaSqFt,
          perimeterM: polygon.perimeterM,
          sourceFormat: polygon.sourceFormat,
        },
        geometry: {
          type: 'Polygon',
          coordinates: [ring],
        },
      },
    ],
  };
  return JSON.stringify(geojson, null, 2);
}

export function exportCornersToCsv(polygon: ParsedParcelPolygon): string {
  const header = 'Point,Latitude_WGS84,Longitude_WGS84,Easting_UTM40N,Northing_UTM40N,Edge_Length_m';
  const rows = polygon.corners.map(
    (c) => `${c.label},${c.lat},${c.lng},${c.easting},${c.northing},${c.edgeLengthToNextM}`
  );
  return [header, ...rows].join('\n');
}
