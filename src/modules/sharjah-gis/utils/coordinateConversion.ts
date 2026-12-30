import {
  latLngToUTM,
  utmToLatLng,
  toDMS,
} from '../../../utils/coordinateConversion';
import type { UTMCoordinates, LatLngCoordinates } from '../../../utils/coordinateConversion';
import { isValidWGS84Coordinate } from '../../../utils/sharjahBoundaries';

export { latLngToUTM, utmToLatLng, toDMS };
export type { UTMCoordinates, LatLngCoordinates };

export interface UtmCoordinate {
  zone: number;
  hemisphere: 'N' | 'S';
  easting: number;
  northing: number;
  epsg: string;
}

/**
 * Delegates directly to the user's exact latLngToUTM in /src/utils/coordinateConversion.ts
 */
export function wgs84ToUtm40N(lat: number, lng: number): UtmCoordinate | null {
  if (!isValidWGS84Coordinate(lat, lng)) return null;
  const res = latLngToUTM(lat, lng);
  if (!Number.isFinite(res.easting) || !Number.isFinite(res.northing)) return null;
  const zoneNum = parseInt(res.zone, 10) || 40;
  return {
    zone: zoneNum,
    hemisphere: 'N',
    easting: res.easting,
    northing: res.northing,
    epsg: `EPSG:326${zoneNum}`,
  };
}

/**
 * Delegates directly to the user's exact utmToLatLng in /src/utils/coordinateConversion.ts
 */
export function utm40NToWgs84(
  easting: number,
  northing: number
): { lat: number; lng: number } | null {
  if (!Number.isFinite(easting) || !Number.isFinite(northing)) return null;
  if (easting < 100000 || easting > 900000 || northing < 2000000 || northing > 3500000) {
    return null;
  }
  return utmToLatLng(easting, northing, 40, true);
}

/**
 * Delegates directly to isValidWGS84Coordinate from /src/utils/sharjahBoundaries.ts
 * with Sharjah/UAE bounding guard for Firestore validation.
 */
export function isValidSharjahCoord(lat: number, lng: number): boolean {
  return (
    isValidWGS84Coordinate(lat, lng) &&
    lat >= 22.0 &&
    lat <= 26.5 &&
    lng >= 51.0 &&
    lng <= 57.0
  );
}
