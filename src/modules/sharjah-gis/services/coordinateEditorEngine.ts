import { wgs84ToUtm40N, utm40NToWgs84 } from '../utils/coordinateConversion';
import { verifySharjahBoundary } from '../utils/sharjahBoundaries';
import { BoundaryVerificationStatus } from '../types';

export interface CoordinatePreviewResult {
  lat: number;
  lng: number;
  easting: number | null;
  northing: number | null;
  shiftMeters: number;
  boundaryStatus: BoundaryVerificationStatus;
  boundaryNoticeAr: string;
  boundaryNoticeEn: string;
}

export function haversineDistanceMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function previewCoordinateUpdate(params: {
  previousLat: number;
  previousLng: number;
  nextLat: number;
  nextLng: number;
  municipality: string;
}): CoordinatePreviewResult {
  const utm = wgs84ToUtm40N(params.nextLat, params.nextLng);
  const boundary = verifySharjahBoundary(params.nextLat, params.nextLng, params.municipality);
  const shiftMeters = haversineDistanceMeters(
    params.previousLat,
    params.previousLng,
    params.nextLat,
    params.nextLng
  );
  return {
    lat: params.nextLat,
    lng: params.nextLng,
    easting: utm?.easting ?? null,
    northing: utm?.northing ?? null,
    shiftMeters,
    boundaryStatus: boundary.status,
    boundaryNoticeAr: boundary.noticeAr,
    boundaryNoticeEn: boundary.noticeEn,
  };
}

export { wgs84ToUtm40N, utm40NToWgs84 };
