import {
  verifySharjahBoundary as exactVerifySharjahBoundary,
  isWithinSharjahPolygons,
  isValidWGS84Coordinate,
  MUNICIPALITY_BOUNDARY_DEFINITIONS,
  SHARJAH_TERRITORY_MULTIPOLYGON,
} from '../../../utils/sharjahBoundaries';
import type { BoundaryVerificationStatus } from '../types';

export {
  isWithinSharjahPolygons,
  isValidWGS84Coordinate,
  MUNICIPALITY_BOUNDARY_DEFINITIONS,
  SHARJAH_TERRITORY_MULTIPOLYGON,
};

export interface BoundaryScreenResult {
  status: BoundaryVerificationStatus;
  noticeAr: string;
  noticeEn: string;
  withinEmirateTerritory: boolean;
  withinSelectedMunicipality: boolean | null;
  hasAuthoritativeBoundaryFile: boolean;
  matchedZoneName: string | null;
}

/**
 * Delegates directly to the user's exact MultiPolygon verifySharjahBoundary
 * in /src/utils/sharjahBoundaries.ts.
 */
export function verifySharjahBoundary(
  lat: number,
  lng: number,
  municipality?: string | null
): BoundaryScreenResult {
  const res = exactVerifySharjahBoundary(lat, lng, municipality || undefined);
  return {
    status: res.status,
    noticeAr: res.messageAr,
    noticeEn: res.messageEn,
    withinEmirateTerritory: res.withinEmirateTerritory,
    withinSelectedMunicipality: res.withinSelectedMunicipality,
    hasAuthoritativeBoundaryFile: res.hasAuthoritativeBoundaryFile,
    matchedZoneName: res.matchedZoneName,
  };
}
