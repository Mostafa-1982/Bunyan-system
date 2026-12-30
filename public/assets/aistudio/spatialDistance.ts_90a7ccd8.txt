import {
  MunicipalityReferencePoint,
  MunicipalitySpatialComparison,
} from '../types';
import { resolveMunicipalityReference } from '../data/municipalityReferencePoints';
import { isValidWGS84Coordinate } from './sharjahBoundaries';

export const DEFAULT_SPATIAL_DIVERGENCE_THRESHOLD_KM = 25;

const EARTH_RADIUS_METERS = 6371000;

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes exact geodesic surface distance (Haversine) in meters between two WGS84 coordinates.
 * Returns null if either coordinate pair is invalid.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number | null {
  if (
    !isValidWGS84Coordinate(lat1, lng1) ||
    !isValidWGS84Coordinate(lat2, lng2)
  ) {
    return null;
  }

  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) *
      Math.cos(rLat2) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

/**
 * Computes geodesic distance in kilometers rounded to 2 decimal places.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number | null {
  const meters = calculateHaversineDistanceMeters(lat1, lng1, lat2, lng2);
  if (meters === null) return null;
  return Number((meters / 1000).toFixed(2));
}

/**
 * Evaluates spatial proximity between a search result coordinate and the confirmed
 * municipality main building reference for visual & advisory review ONLY.
 *
 * Governance guarantees:
 * - Never substitutes the municipality building coordinate for parcel/community coordinates.
 * - Never rejects or invalidates a parcel coordinate based on distance alone.
 * - Never selects an arbitrary/unrelated municipality if no confirmed match exists.
 */
export function evaluateMunicipalSpatialComparison(
  municipalityInput: string | null | undefined,
  plotLat: number,
  plotLng: number,
  overrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null,
  thresholdKm: number = DEFAULT_SPATIAL_DIVERGENCE_THRESHOLD_KM
): MunicipalitySpatialComparison {
  const reference = resolveMunicipalityReference(municipalityInput, overrides);

  if (!reference) {
    return {
      hasReference: false,
      reference: null,
      distanceMeters: null,
      distanceKm: null,
      isUnusualDivergence: false,
      divergenceThresholdKm: thresholdKm,
      reviewAlertLevel: 'no_reference',
      advisoryMessageAr:
        'لا يتوفر مرجع مبنى بلدية مؤكد مطابق لهذه النتيجة؛ لا يتم اختيار أي بلدية بديلة عشوائياً.',
      advisoryMessageEn:
        'No confirmed municipality building reference matches this result; no arbitrary fallback municipality is selected.',
    };
  }

  const distanceMeters = calculateHaversineDistanceMeters(
    plotLat,
    plotLng,
    reference.latitude,
    reference.longitude
  );

  if (distanceMeters === null) {
    return {
      hasReference: true,
      reference,
      distanceMeters: null,
      distanceKm: null,
      isUnusualDivergence: false,
      divergenceThresholdKm: thresholdKm,
      reviewAlertLevel: 'no_reference',
      advisoryMessageAr:
        'تم ربط مرجع البلدية بنجاح، لكن تعذر احتساب المسافة لعدم صلاحية الإحداثيات للمقارنة.',
      advisoryMessageEn:
        'Municipality reference linked, but distance could not be computed due to invalid coordinates.',
    };
  }

  const distanceKm = Number((distanceMeters / 1000).toFixed(2));
  const isUnusualDivergence = distanceKm > thresholdKm;

  if (isUnusualDivergence) {
    return {
      hasReference: true,
      reference,
      distanceMeters,
      distanceKm,
      isUnusualDivergence: true,
      divergenceThresholdKm: thresholdKm,
      reviewAlertLevel: 'review_advised',
      advisoryMessageAr: `المسافة الاسترشادية عن مبنى ${reference.nameAr}: ${distanceKm.toFixed(
        2
      )} كم (مرجع مقارن بصري فقط ولا يمثل إحداثي القطعة).`,
      advisoryMessageEn: `Advisory distance from ${reference.nameEn}: ${distanceKm.toFixed(
        2
      )} km (visual comparison reference only; never replaces plot coordinates).`,
      warningMessageAr: `تنبيه مراجعة مكانية: المسافة عن مبنى ${reference.nameAr} تبلغ ${distanceKm.toFixed(
        2
      )} كم (تتجاوز نطاق التنبيه الاسترشادي ${thresholdKm} كم). المسافة وحدها لا تُعد دليلاً على خطأ الإحداثيات — يرجى المراجعة البصرية فقط.`,
      warningMessageEn: `Spatial review notice: Distance to ${reference.nameEn} is ${distanceKm.toFixed(
        2
      )} km (exceeds advisory threshold of ${thresholdKm} km). Distance alone does NOT prove an error — visual verification is advised.`,
    };
  }

  return {
    hasReference: true,
    reference,
    distanceMeters,
    distanceKm,
    isUnusualDivergence: false,
    divergenceThresholdKm: thresholdKm,
    reviewAlertLevel: 'normal',
    advisoryMessageAr: `المسافة الاسترشادية عن مبنى ${reference.nameAr}: ${distanceKm.toFixed(
      2
    )} كم (نطاق تقارب معتاد للمراجعة البصرية).`,
    advisoryMessageEn: `Advisory distance to ${reference.nameEn}: ${distanceKm.toFixed(
      2
    )} km (within normal visual review range).`,
  };
}
