import { CadastralResolutionResult } from '../types';
import {
  resolveCadastralCoordinate,
  normalizeMunicipalityName,
  normalizeCommunityName,
  isAlMaashiPlot783,
} from '../../../services/cadastralResolver';
import { getSharjahZoningGuidance } from '../data/sharjahData';
import { normalizePlotNumber } from '../../../utils/plotSearchNormalizer';

export {
  resolveCadastralCoordinate,
  normalizeMunicipalityName,
  normalizeCommunityName,
  isAlMaashiPlot783,
};

/**
 * Adapter delegating directly to the user's exact resolveCadastralCoordinate
 * in /src/services/cadastralResolver.ts (with zero fabricated coordinates).
 */
export function resolveCadastralSearch(params: {
  municipality: string;
  community: string;
  plotNumber: string;
}): CadastralResolutionResult {
  const municipality = String(params.municipality || '').trim();
  const community = String(params.community || '').trim();
  const rawPlotNumber = String(params.plotNumber || '').trim();
  const normalizedPlotNumber = normalizePlotNumber(rawPlotNumber);

  const exact = resolveCadastralCoordinate(municipality, community, rawPlotNumber);
  const zoning = getSharjahZoningGuidance(exact.municipality || municipality, exact.community || community);

  if (exact.status === 'SUCCESS' && exact.coordinates) {
    return {
      plotNumber: rawPlotNumber || exact.plotNumber || normalizedPlotNumber,
      normalizedPlotNumber: exact.plotNumber || normalizedPlotNumber,
      municipality: exact.municipality,
      community: exact.community,
      classification: exact.classification,
      lat: exact.coordinates.lat,
      lng: exact.coordinates.lng,
      easting: exact.easting,
      northing: exact.northing,
      source: exact.source,
      sourceKey: exact.sourceKey,
      sourceDocument: exact.sourceDocument,
      provenanceDescription: exact.provenanceDescription || exact.source,
      verificationStatus: exact.verificationStatus || exact.notes,
      boundaryVerificationStatus: exact.boundaryVerification?.status ?? 'incomplete',
      boundaryNoticeAr: exact.boundaryVerification?.messageAr ?? exact.message,
      boundaryNoticeEn: exact.boundaryVerification?.messageEn ?? exact.notes,
      zoningLabelAr: zoning.zoningLabelAr,
      zoningLabelEn: zoning.zoningLabelEn,
      setbacks: zoning.setbacks,
    };
  }

  return {
    plotNumber: rawPlotNumber,
    normalizedPlotNumber,
    municipality: exact.municipality || municipality,
    community: exact.community || community,
    classification: 'search_failure',
    lat: null,
    lng: null,
    easting: null,
    northing: null,
    source: exact.source,
    sourceKey: exact.sourceKey,
    sourceDocument: exact.sourceDocument,
    provenanceDescription: exact.provenanceDescription || 'search_failure',
    verificationStatus: exact.verificationStatus || 'No coordinate available in project dataset',
    boundaryVerificationStatus: exact.boundaryVerification?.status ?? 'outside_bounds',
    boundaryNoticeAr: exact.boundaryVerification?.messageAr ?? exact.message,
    boundaryNoticeEn: exact.boundaryVerification?.messageEn ?? exact.notes,
    zoningLabelAr: zoning.zoningLabelAr,
    zoningLabelEn: zoning.zoningLabelEn,
    setbacks: zoning.setbacks,
    errorCode: exact.status,
    errorMessageAr: exact.message,
    errorMessageEn: exact.notes,
  };
}
