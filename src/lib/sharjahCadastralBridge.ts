import { GisCoordinateSource, GisReliabilityStatus } from '../types';
import {
  SHARJAH_MUNICIPALITIES_DATA,
  SharjahZoningGuidance,
  getSharjahZoningGuidance,
} from '../modules/sharjah-gis/data/sharjahData';
import { resolveCadastralSearch } from '../modules/sharjah-gis/services/cadastralResolver';
import { wgs84ToUtm40N } from '../modules/sharjah-gis/utils/coordinateConversion';

export { SHARJAH_MUNICIPALITIES_DATA, wgs84ToUtm40N };
export type { SharjahZoningGuidance };

export interface SharjahBridgeLocationResult {
  found: boolean;
  isPlotVerified: boolean;
  municipality: string;
  community: string;
  plotNumber: string;
  classification: 'cadastral_plot' | 'community_centroid' | 'search_failure';
  latitude: number | null;
  longitude: number | null;
  utmEasting: number | null;
  utmNorthing: number | null;
  zoning: string;
  zoningEn: string;
  setbacks: {
    front: number;
    rear: number;
    sideLeft: number;
    sideRight: number;
  };
  zoningGuidance: SharjahZoningGuidance;
  coordinateSource: GisCoordinateSource;
  reliabilityStatus: GisReliabilityStatus;
  errorMessageAr?: string;
}

/**
 * Maps legacy or free-text licensing authority / sector names onto one of
 * the 9 canonical keys in SHARJAH_MUNICIPALITIES_DATA.
 */
export function resolveSharjahMunicipalityKey(
  licensingAuthority?: string,
  sectorName?: string
): string {
  const keys = Object.keys(SHARJAH_MUNICIPALITIES_DATA);
  const rawAuth = (licensingAuthority || '').trim();
  if (rawAuth && SHARJAH_MUNICIPALITIES_DATA[rawAuth]) {
    return rawAuth;
  }

  const combined = `${rawAuth} ${sectorName || ''}`.trim();
  if (combined.includes('المدام') || combined.toLowerCase().includes('madam')) {
    return 'المدام (Al Madam)';
  }
  if (combined.includes('الذيد') || combined.toLowerCase().includes('dhaid')) {
    return 'الذيد (Al Dhaid)';
  }
  if (combined.includes('البطائح') || combined.toLowerCase().includes('bataeh')) {
    return 'البطائح (Al Bataeh)';
  }
  if (combined.includes('مليحة') || combined.toLowerCase().includes('mleiha')) {
    return 'مليحة (Mleiha)';
  }
  if (combined.includes('الحمرية') || combined.toLowerCase().includes('hamriyah')) {
    return 'الحمرية (Al Hamriyah)';
  }
  if (combined.includes('خورفكان') || combined.toLowerCase().includes('khorfakkan')) {
    return 'خورفكان (Khorfakkan)';
  }
  if (combined.includes('كلباء') || combined.toLowerCase().includes('kalba')) {
    return 'كلباء (Kalba)';
  }
  if (combined.includes('دبا الحصن') || combined.toLowerCase().includes('dibba')) {
    return 'دبا الحصن (Dibba Al Hisn)';
  }
  if (combined.includes('الشارقة') || combined.toLowerCase().includes('sharjah')) {
    return 'الشارقة (Sharjah City)';
  }

  return keys[0] || 'الشارقة (Sharjah City)';
}

/**
 * Matches a stored sectorName to a canonical community inside the chosen municipality.
 */
export function resolveSharjahCommunityKey(
  municipalityKey: string,
  sectorName?: string
): string {
  const communities = SHARJAH_MUNICIPALITIES_DATA[municipalityKey] || [];
  const raw = (sectorName || '').trim();
  if (!raw) {
    return communities[0] || '';
  }

  if (communities.includes(raw)) {
    return raw;
  }

  // Handle common reversed/composite sector names like "مويلح التجارية - الشارقة"
  if (raw.includes('مويلح') && raw.includes('تجارية') && communities.includes('تجارية مويلح')) {
    return 'تجارية مويلح';
  }
  if (raw.includes('صجعة') || raw.includes('الصجعة')) {
    const sajja = communities.find((c) => c.includes('الصجعة'));
    if (sajja) return sajja;
  }

  const matched = communities.find((comm) => raw.includes(comm) || comm.includes(raw));
  if (matched) {
    return matched;
  }

  return raw;
}

/**
 * Resolves coordinates (WGS84 + UTM 40N), zoning classification, and setbacks
 * for a Sharjah municipality/community/plot without fabricating missing pairs.
 */
export function resolveSharjahPlotLocation(params: {
  municipality: string;
  community: string;
  plotNumber?: string;
}): SharjahBridgeLocationResult;
export function resolveSharjahPlotLocation(
  municipality: string,
  community: string,
  plotNumber?: string
): SharjahBridgeLocationResult;
export function resolveSharjahPlotLocation(
  paramsOrMunicipality:
    | {
        municipality: string;
        community: string;
        plotNumber?: string;
      }
    | string,
  communityArg?: string,
  plotNumberArg?: string
): SharjahBridgeLocationResult {
  const municipalityInput =
    typeof paramsOrMunicipality === 'string'
      ? paramsOrMunicipality
      : paramsOrMunicipality.municipality;
  const communityInput =
    typeof paramsOrMunicipality === 'string'
      ? communityArg || ''
      : paramsOrMunicipality.community;
  const plotInput =
    typeof paramsOrMunicipality === 'string'
      ? plotNumberArg || ''
      : paramsOrMunicipality.plotNumber || '';

  const canonicalMunicipality = resolveSharjahMunicipalityKey(municipalityInput, communityInput);
  const canonicalCommunity = resolveSharjahCommunityKey(canonicalMunicipality, communityInput);
  const cleanPlot = plotInput.trim();

  const resolved = resolveCadastralSearch({
    municipality: canonicalMunicipality,
    community: canonicalCommunity,
    plotNumber: cleanPlot,
  });

  const zoningGuidance = getSharjahZoningGuidance(canonicalMunicipality, canonicalCommunity);

  if (resolved.classification === 'cadastral_plot' && resolved.lat !== null && resolved.lng !== null) {
    return {
      found: true,
      isPlotVerified: true,
      municipality: canonicalMunicipality,
      community: canonicalCommunity,
      plotNumber: cleanPlot,
      classification: 'cadastral_plot',
      latitude: resolved.lat,
      longitude: resolved.lng,
      utmEasting: resolved.easting,
      utmNorthing: resolved.northing,
      zoning: resolved.zoningLabelAr || zoningGuidance.zoningLabelAr,
      zoningEn: resolved.zoningLabelEn || zoningGuidance.zoningLabelEn,
      setbacks: resolved.setbacks || zoningGuidance.setbacks,
      zoningGuidance,
      coordinateSource: 'municipality_gis',
      reliabilityStatus: 'TITLE DEED COORDS',
    };
  }

  if (resolved.classification === 'community_centroid' && resolved.lat !== null && resolved.lng !== null) {
    return {
      found: true,
      isPlotVerified: false,
      municipality: canonicalMunicipality,
      community: canonicalCommunity,
      plotNumber: cleanPlot,
      classification: 'community_centroid',
      latitude: resolved.lat,
      longitude: resolved.lng,
      utmEasting: resolved.easting,
      utmNorthing: resolved.northing,
      zoning: resolved.zoningLabelAr || zoningGuidance.zoningLabelAr,
      zoningEn: resolved.zoningLabelEn || zoningGuidance.zoningLabelEn,
      setbacks: resolved.setbacks || zoningGuidance.setbacks,
      zoningGuidance,
      coordinateSource: 'municipality_gis',
      reliabilityStatus: 'ESTIMATED / UNVERIFIED',
    };
  }

  return {
    found: false,
    isPlotVerified: false,
    municipality: canonicalMunicipality,
    community: canonicalCommunity,
    plotNumber: cleanPlot,
    classification: 'search_failure',
    latitude: null,
    longitude: null,
    utmEasting: null,
    utmNorthing: null,
    zoning: zoningGuidance.zoningLabelAr,
    zoningEn: zoningGuidance.zoningLabelEn,
    setbacks: zoningGuidance.setbacks,
    zoningGuidance,
    coordinateSource: 'unverified',
    reliabilityStatus: 'MISSING COORDINATES',
    errorMessageAr: resolved.errorMessageAr || resolved.boundaryNoticeAr,
  };
}
