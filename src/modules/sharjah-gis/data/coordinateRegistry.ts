import { MunicipalityRefId } from '../types';
import {
  PLOT_783_AL_MAASHI_RECORD,
  DOCUMENTED_COMMUNITY_RECORDS,
  MUNICIPALITY_COMMUNITY_KEY_MAP,
} from '../../../data/coordinateRegistry';
import { ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT } from '../../../data/originalCoordinatesSnapshot';
import { MUNICIPALITY_REFERENCE_POINTS } from '../../../data/municipalityReferencePoints';

export {
  PLOT_783_AL_MAASHI_RECORD,
  DOCUMENTED_COMMUNITY_RECORDS,
  MUNICIPALITY_COMMUNITY_KEY_MAP,
  ORIGINAL_SHARJAH_COORDINATES_SNAPSHOT,
};

export interface CadastralRegistryEntry {
  key: string;
  plotNumber: string;
  municipality: string;
  community: string;
  lat: number;
  lng: number;
  source: string;
  sourceDocument: string | null;
  provenanceDescription: string;
  verificationStatus: string;
  landAreaSqFt?: string;
  landAreaSqM?: string;
}

export const CADASTRAL_PLOT_REGISTRY: Record<string, CadastralRegistryEntry> = {
  'المدام (Al Madam)|المعاشي|783': {
    key: PLOT_783_AL_MAASHI_RECORD.sourceKey || 'المدام (Al Madam)|المعاشي|783',
    plotNumber: PLOT_783_AL_MAASHI_RECORD.plotNumber || '783',
    municipality: PLOT_783_AL_MAASHI_RECORD.municipality,
    community: PLOT_783_AL_MAASHI_RECORD.community,
    lat: PLOT_783_AL_MAASHI_RECORD.latitude as number,
    lng: PLOT_783_AL_MAASHI_RECORD.longitude as number,
    source: PLOT_783_AL_MAASHI_RECORD.source,
    sourceDocument: PLOT_783_AL_MAASHI_RECORD.sourceDocument,
    provenanceDescription: PLOT_783_AL_MAASHI_RECORD.source,
    verificationStatus: PLOT_783_AL_MAASHI_RECORD.verificationStatus,
  },
};

export interface MunicipalityDefaultReference {
  id: MunicipalityRefId;
  canonicalMunicipality: string;
  nameAr: string;
  nameEn: string;
  latitude: number;
  longitude: number;
  easting: number;
  northing: number;
  sourceStatus: 'google_maps_link_matched';
  sourceUrl: string;
  sourceNoteAr?: string;
  sourceNoteEn?: string;
}

export const MUNICIPALITY_REFERENCE_DEFAULTS: MunicipalityDefaultReference[] =
  MUNICIPALITY_REFERENCE_POINTS.map((item) => ({
    id: item.id,
    canonicalMunicipality: item.canonicalMunicipality,
    nameAr: item.nameAr,
    nameEn: item.nameEn,
    latitude: item.latitude,
    longitude: item.longitude,
    easting: item.easting,
    northing: item.northing,
    sourceStatus: item.sourceStatus,
    sourceUrl: item.sourceUrl,
    sourceNoteAr: item.sourceNoteAr,
    sourceNoteEn: item.sourceNoteEn,
  }));
