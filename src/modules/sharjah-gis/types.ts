export type SharjahClassification = 'cadastral_plot' | 'community_centroid' | 'search_failure';

export type SavedPlotClassification = 'cadastral_plot' | 'community_centroid';

export type BoundaryVerificationStatus =
  | 'verified'
  | 'incomplete'
  | 'municipality_mismatch'
  | 'outside_bounds';

export type MunicipalityRefId =
  | 'mun_al_madam'
  | 'mun_mleiha'
  | 'mun_al_dhaid'
  | 'mun_al_bataeh'
  | 'mun_al_hamriyah'
  | 'mun_sharjah_city'
  | 'mun_kalba'
  | 'mun_khorfakkan'
  | 'mun_dibba_al_hisn';

export interface SharjahPlotRecord {
  id: string;
  plotNumber: string;
  municipality: string;
  community: string;
  lat: number;
  lng: number;
  easting?: number;
  northing?: number;
  coordinateSystem?: 'WGS84';
  epsg?: 4326;
  source: string;
  classification: SavedPlotClassification;
  sourceKey?: string | null;
  sourceDocument?: string | null;
  provenanceDescription?: string;
  verificationStatus?: string;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  notes?: string;
  boundaryVerificationStatus?: BoundaryVerificationStatus;
  offsetApplied?: boolean;
  ownerName?: string;
  landAreaSqFt?: string;
  landAreaSqM?: string;
  deedNumber?: string;
  contractorNotes?: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export interface MunicipalityReferencePoint {
  id: MunicipalityRefId;
  canonicalMunicipality: string;
  nameAr?: string;
  nameEn?: string;
  latitude: number;
  longitude: number;
  easting?: number;
  northing?: number;
  coordinateSystem?: 'WGS84';
  epsg?: 4326;
  sourceUrl?: string;
  sourceStatus: 'google_maps_link_matched';
  isUserModified?: boolean;
  userId: string;
  updatedAt: string;
  synced?: boolean;
}

export interface CoordinateChangeLog {
  id: string;
  recordId: string;
  recordType: 'plot' | 'municipality_reference';
  recordLabel?: string;
  municipality?: string;
  community?: string;
  plotNumber?: string;
  previousLat: number;
  previousLng: number;
  newLat: number;
  newLng: number;
  previousEasting?: number;
  previousNorthing?: number;
  newEasting?: number;
  newNorthing?: number;
  coordinateSystem?: 'WGS84';
  epsg?: 4326;
  editedAt: string;
  editSource: string;
  editedByUid?: string | null;
  editedByEmail?: string | null;
  editedByLabel?: string;
  reason: string;
  reviewStatus: 'pending_review' | 'reviewed' | 'approved' | 'reverted';
  actionType: 'edit' | 'revert';
  revertedFromLogId?: string | null;
  classification: 'cadastral_plot' | 'community_centroid' | 'municipality_building_reference';
  userId: string;
  synced?: boolean;
}

export interface CadastralResolutionResult {
  plotNumber: string;
  normalizedPlotNumber: string;
  municipality: string;
  community: string;
  classification: SharjahClassification;
  lat: number | null;
  lng: number | null;
  easting: number | null;
  northing: number | null;
  source: string;
  sourceKey: string | null;
  sourceDocument: string | null;
  provenanceDescription: string;
  verificationStatus: string;
  boundaryVerificationStatus: BoundaryVerificationStatus;
  boundaryNoticeAr: string;
  boundaryNoticeEn: string;
  zoningLabelAr: string;
  zoningLabelEn: string;
  setbacks: {
    front: number;
    rear: number;
    sideLeft: number;
    sideRight: number;
  };
  errorCode?: string;
  errorMessageAr?: string;
  errorMessageEn?: string;
}

export interface OfflineSyncOperation {
  opId: string;
  collection: 'plots' | 'municipalityReferencePoints' | 'coordinateChangeLog';
  action: 'upsert' | 'delete';
  docId: string;
  payload?: unknown;
  createdAt: string;
}
