/**
 * Coordinate Conversion Utilities for Sharjah & UAE
 * Sharjah lies in UTM Zone 40 North (WGS 84).
 * This module converts standard GPS (WGS84 Lat/Lon) to official survey UTM (Easting/Northing)
 * and Degrees Minutes Seconds (DMS).
 */

export interface UTMCoordinates {
  zone: string;
  easting: number;
  northing: number;
}

export interface LatLngCoordinates {
  lat: number;
  lng: number;
}

export function latLngToUTM(lat: number, lon: number): UTMCoordinates {
  // WGS84 ellipsoid constants
  const a = 6378137.0; // semi-major axis
  const f = 1 / 298.257223563; // flattening
  const e2 = 2 * f - f * f; // first eccentricity squared
  const ePrime2 = e2 / (1 - e2);

  const k0 = 0.9996; // scale factor
  const zoneNumber = Math.floor((lon + 180) / 6) + 1; // 40 for Sharjah
  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3; // central meridian for zone 40 is 57°
  const lonOriginRad = (lonOrigin * Math.PI) / 180;

  const latRad = (lat * Math.PI) / 180;
  const lonRad = (lon * Math.PI) / 180;

  const N = a / Math.sqrt(1 - e2 * Math.sin(latRad) * Math.sin(latRad));
  const T = Math.tan(latRad) * Math.tan(latRad);
  const C = ePrime2 * Math.cos(latRad) * Math.cos(latRad);
  const A = Math.cos(latRad) * (lonRad - lonOriginRad);

  const M =
    a *
    ((1 - e2 / 4 - (3 * e2 * e2) / 64 - (5 * e2 * e2 * e2) / 256) * latRad -
      ((3 * e2) / 8 + (3 * e2 * e2) / 32 + (45 * e2 * e2 * e2) / 1024) *
        Math.sin(2 * latRad) +
      ((15 * e2 * e2) / 256 + (45 * e2 * e2 * e2) / 1024) *
        Math.sin(4 * latRad) -
      ((35 * e2 * e2 * e2) / 3072) * Math.sin(6 * latRad));

  const easting =
    k0 *
      N *
      (A +
        ((1 - T + C) * A * A * A) / 6 +
        ((5 - 18 * T + T * T + 72 * C - 58 * ePrime2) * A * A * A * A * A) /
          120) +
    500000.0;

  let northing =
    k0 *
    (M +
      N *
        Math.tan(latRad) *
        ((A * A) / 2 +
          ((5 - T + 9 * C + 4 * C * C) * A * A * A * A) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * ePrime2) *
            A *
            A *
            A *
            A *
            A *
            A) /
            720));

  if (lat < 0) {
    northing += 10000000.0;
  }

  return {
    zone: `${zoneNumber}N`,
    easting: Math.round(easting * 100) / 100,
    northing: Math.round(northing * 100) / 100,
  };
}

export function toDMS(coordinate: number, isLatitude: boolean): string {
  const absolute = Math.abs(coordinate);
  const degrees = Math.floor(absolute);
  const minutesNotTruncated = (absolute - degrees) * 60;
  const minutes = Math.floor(minutesNotTruncated);
  const seconds = Math.floor((minutesNotTruncated - minutes) * 60);

  const direction = isLatitude
    ? coordinate >= 0
      ? 'N'
      : 'S'
    : coordinate >= 0
    ? 'E'
    : 'W';

  return `${degrees}° ${minutes}' ${seconds}" ${direction}`;
}

export function utmToLatLng(
  easting: number,
  northing: number,
  zoneNumber: number = 40,
  isNorthernHemisphere: boolean = true
): LatLngCoordinates {
  // WGS84 ellipsoid constants
  const a = 6378137.0; // semi-major axis
  const f = 1 / 298.257223563; // flattening
  const e2 = 2 * f - f * f; // first eccentricity squared
  const ePrime2 = e2 / (1 - e2);
  const k0 = 0.9996;

  const x = easting - 500000.0;
  const y = isNorthernHemisphere ? northing : northing - 10000000.0;

  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3; // central meridian (57° for zone 40)
  const lonOriginRad = (lonOrigin * Math.PI) / 180;

  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const M = y / k0;
  const mu =
    M /
    (a *
      (1 -
        e2 / 4 -
        (3 * e2 * e2) / 64 -
        (5 * e2 * e2 * e2) / 256));

  const phi1Rad =
    mu +
    ((3 * e1) / 2 - (27 * e1 * e1 * e1) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 * e1 * e1 * e1) / 32) * Math.sin(4 * mu) +
    ((151 * e1 * e1 * e1) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 * e1 * e1 * e1) / 512) * Math.sin(8 * mu);

  const N1 = a / Math.sqrt(1 - e2 * Math.sin(phi1Rad) * Math.sin(phi1Rad));
  const T1 = Math.tan(phi1Rad) * Math.tan(phi1Rad);
  const C1 = ePrime2 * Math.cos(phi1Rad) * Math.cos(phi1Rad);
  const R1 =
    (a * (1 - e2)) /
    Math.pow(1 - e2 * Math.sin(phi1Rad) * Math.sin(phi1Rad), 1.5);
  const D = x / (N1 * k0);

  const latRad =
    phi1Rad -
    ((N1 * Math.tan(phi1Rad)) / R1) *
      ((D * D) / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ePrime2) * D * D * D * D) /
          24 +
        ((61 +
          90 * T1 +
          298 * C1 +
          45 * T1 * T1 -
          252 * ePrime2 -
          3 * C1 * C1) *
          D *
          D *
          D *
          D *
          D *
          D) /
          720);

  const lonRad =
    lonOriginRad +
    (D -
      ((1 + 2 * T1 + C1) * D * D * D) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ePrime2 + 24 * T1 * T1) *
        D *
        D *
        D *
        D *
        D) /
        120) /
      Math.cos(phi1Rad);

  const lat = (latRad * 180) / Math.PI;
  const lng = (lonRad * 180) / Math.PI;

  return {
    lat: Math.round(lat * 1000000) / 1000000,
    lng: Math.round(lng * 1000000) / 1000000,
  };
}
