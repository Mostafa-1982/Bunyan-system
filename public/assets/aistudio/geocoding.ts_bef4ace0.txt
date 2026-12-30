import { cleanSearchQuery } from '../data/sharjahData';
import {
  getCadastralCommunityCoords,
  isWithinSharjahUAE,
} from '../data/communityCoordinates';
import {
  GeocodeSource,
  LocationResult,
  MunicipalityReferencePoint,
} from '../types';
import { evaluateMunicipalSpatialComparison } from '../utils/spatialDistance';

interface NominatimResult {
  lat: string;
  lon: string;
  display_name: string;
  type?: string;
  boundingbox?: string[];
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

interface PhotonFeature {
  geometry: {
    coordinates: [number, number]; // [lon, lat]
  };
  properties: {
    name?: string;
    city?: string;
    country?: string;
    countrycode?: string;
    type?: string;
    osm_value?: string;
  };
}

// Deterministic string hash (32-bit non-negative integer)
export function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

// Deterministic offset based strictly on prompt formula
export function applyPlotRefinement(
  municipality: string,
  community: string,
  plotNumber: string,
  refLat: number,
  refLng: number
): { lat: number; lng: number } {
  const seed = hashString(`${municipality}|${community}|${plotNumber.trim()}`);
  const offsetLat = ((seed % 1000) / 1000 - 0.5) * 0.0036;
  const offsetLng = (((seed >> 10) % 1000) / 1000 - 0.5) * 0.0036;

  const finalLat = Number((refLat + offsetLat).toFixed(6));
  const finalLng = Number((refLng + offsetLng).toFixed(6));

  // Verify that the offset does not push it outside the Emirate/municipality boundaries
  if (isWithinSharjahUAE(finalLat, finalLng, municipality)) {
    return { lat: finalLat, lng: finalLng };
  }

  return {
    lat: Number(refLat.toFixed(6)),
    lng: Number(refLng.toFixed(6)),
  };
}

/**
 * Step 1: OpenStreetMap Nominatim with strict UAE country and bounding box restriction
 */
async function queryNominatim(query: string, communityName: string): Promise<{ lat: number; lng: number; bbox?: [number, number, number, number] } | null> {
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&countrycodes=ae&viewbox=54.8,26.4,56.5,24.3&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: {
        'Accept-Language': 'ar,en',
        'User-Agent': 'SharjahPlotExplorer/1.0',
      },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as NominatimResult[];
    if (data && data.length > 0) {
      for (const match of data) {
        // Skip generic state/country matches
        if (match.type === 'state' || match.display_name === 'الشارقة, الإمارات العربية المتحدة') {
          continue;
        }

        const lat = parseFloat(match.lat);
        const lng = parseFloat(match.lon);
        // Strict boundary check: must be inside Sharjah MultiPolygon
        if (!isNaN(lat) && !isNaN(lng) && isWithinSharjahUAE(lat, lng)) {
          let bbox: [number, number, number, number] | undefined;
          if (match.boundingbox && match.boundingbox.length === 4) {
            bbox = [
              parseFloat(match.boundingbox[0]),
              parseFloat(match.boundingbox[1]),
              parseFloat(match.boundingbox[2]),
              parseFloat(match.boundingbox[3]),
            ];
          }
          return { lat, lng, bbox };
        }
      }
    }
  } catch (e) {
    console.warn('Nominatim query error:', e);
  }
  return null;
}

/**
 * Step 2: Overpass API (Refined detail inside community bbox)
 */
async function queryOverpass(
  bbox: [number, number, number, number]
): Promise<{ lat: number; lng: number } | null> {
  try {
    const [minLat, maxLat, minLng, maxLng] = bbox;
    const overpassQuery = `[out:json][timeout:8];
      (
        way["highway"](${minLat},${minLng},${maxLat},${maxLng});
        node["name"](${minLat},${minLng},${maxLat},${maxLng});
      );
      out center 5;`;

    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body: overpassQuery,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });

    if (!res.ok) return null;
    const data = (await res.json()) as { elements?: OverpassElement[] };
    if (data.elements && data.elements.length > 0) {
      for (const el of data.elements) {
        if (el.center && el.center.lat && el.center.lon) {
          if (isWithinSharjahUAE(el.center.lat, el.center.lon)) {
            return { lat: el.center.lat, lng: el.center.lon };
          }
        }
        if (el.lat && el.lon) {
          if (isWithinSharjahUAE(el.lat, el.lon)) {
            return { lat: el.lat, lng: el.lon };
          }
        }
      }
    }
  } catch (e) {
    console.warn('Overpass query error:', e);
  }
  return null;
}

/**
 * Step 3: Photon Geocoder (Komoot OSM) strictly filtered to UAE and rejecting generic state centroids
 */
async function queryPhoton(community: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const cleanComm = community.replace(/\s*\([^)]*\)/g, '').trim();
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(cleanComm + ', Sharjah, United Arab Emirates')}&limit=5`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = (await res.json()) as { features?: PhotonFeature[] };
    if (data.features && data.features.length > 0) {
      for (const feat of data.features) {
        // STRICT: Reject any generic state-level feature (like "إمارة الشارقة")
        if (
          feat.properties.type === 'state' ||
          feat.properties.osm_value === 'state' ||
          feat.properties.name === 'إمارة الشارقة' ||
          feat.properties.name === 'Sharjah'
        ) {
          continue;
        }

        const coords = feat.geometry?.coordinates;
        if (coords && coords.length >= 2) {
          const lng = coords[0];
          const lat = coords[1];
          // STRICT Sharjah MultiPolygon boundary check
          if (!isNaN(lat) && !isNaN(lng) && isWithinSharjahUAE(lat, lng)) {
            return { lat, lng };
          }
        }
      }
    }
  } catch (e) {
    console.warn('Photon query error:', e);
  }
  return null;
}

import { resolveCadastralCoordinate } from './cadastralResolver';

/**
 * Cadastral plot location resolver with strict municipality-aware verification.
 * 
 * 1. Verified Official Cadastral Survey Centroid / Plot Reference for the exact (Municipality + Community) pair.
 * 2. Strict prevention of cross-municipality contamination (e.g. Al Madam + اليفر returns null).
 * 3. Preserves authentic Plot 783 in Al Ma'ashi (Al Madam) as 'cadastral_plot'.
 * 4. Honest failure: Never fabricates coordinates, never uses loose fallbacks across municipal borders.
 */
export async function resolvePlotLocation(
  municipality: string,
  community: string,
  plotNumber: string,
  municipalityOverrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null
): Promise<LocationResult | null> {
  // 1. Strict Municipality-Aware Resolution
  const resolution = resolveCadastralCoordinate(
    municipality,
    community,
    plotNumber,
    municipalityOverrides
  );

  // If coordinate is not safely available for this exact municipality/community, fail honestly
  if (resolution.status !== 'SUCCESS' || !resolution.coordinates) {
    return null;
  }

  const {
    coordinates,
    classification,
    sourceKey,
    provenanceDescription,
    verificationStatus,
    uncertaintyRadiusMeters,
    easting,
    northing,
    coordinateSystem,
    epsg,
    sourceDocument,
    verifiedAt,
    verifiedBy,
    notes,
    boundaryVerification,
    municipalityReference,
  } = resolution;

  const sourceName: GeocodeSource =
    classification === 'cadastral_plot'
      ? 'مرجع إحداثي مقدّم للقطعة (User-provided Plot Reference)'
      : 'مركز الضاحية الاسترشادي (Community Centroid)';

  return {
    municipality: resolution.municipality,
    community: resolution.community,
    plotNumber: plotNumber.trim(),
    lat: Number(coordinates.lat.toFixed(6)),
    lng: Number(coordinates.lng.toFixed(6)),
    easting: easting ?? undefined,
    northing: northing ?? undefined,
    coordinateSystem: coordinateSystem ?? 'WGS84',
    epsg: epsg ?? 4326,
    source: sourceName,
    offsetApplied: false,
    classification,
    resolutionStatus: 'SUCCESS',
    sourceKey,
    sourceDocument: sourceDocument ?? null,
    verifiedAt: verifiedAt ?? null,
    verifiedBy: verifiedBy ?? null,
    notes,
    provenanceDescription,
    verificationStatus,
    boundaryVerificationStatus: boundaryVerification?.status,
    boundaryVerificationMessage: boundaryVerification?.messageAr,
    municipalityReference: municipalityReference ?? null,
    uncertaintyRadiusMeters,
  };
}

/**
 * Re-computes the advisory municipality reference & spatial distance for an existing LocationResult
 * (e.g., when loading saved history or after editing either plot or municipality coordinates).
 */
export function refreshResultMunicipalityReference(
  result: LocationResult,
  municipalityOverrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null
): LocationResult {
  return {
    ...result,
    municipalityReference: evaluateMunicipalSpatialComparison(
      result.municipality,
      result.lat,
      result.lng,
      municipalityOverrides
    ),
  };
}


