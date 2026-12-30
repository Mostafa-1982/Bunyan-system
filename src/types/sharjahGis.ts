export type MunicipalityName =
  | 'الشارقة (Sharjah City)'
  | 'الذيد (Al Dhaid)'
  | 'المدام (Al Madam)'
  | 'البطائح (Al Bataeh)'
  | 'مليحة (Mleiha)'
  | 'الحمرية (Al Hamriyah)'
  | 'كلباء (Kalba)'
  | 'خورفكان (Khorfakkan)'
  | 'دبا الحصن (Dibba Al Hisn)';

export type MunicipalityReferenceId =
  | 'mun_al_madam'
  | 'mun_mleiha'
  | 'mun_al_dhaid'
  | 'mun_al_bataeh'
  | 'mun_al_hamriyah'
  | 'mun_sharjah_city'
  | 'mun_kalba'
  | 'mun_khorfakkan'
  | 'mun_dibba_al_hisn';

export type CoordinateSourceClassification =
  | 'cadastral_plot'
  | 'community_centroid'
  | 'search_failure';

export type BoundaryVerificationStatus =
  | 'verified'
  | 'incomplete'
  | 'municipality_mismatch'
  | 'outside_bounds';

export interface BoundaryVerificationResult {
  withinEmirateTerritory: boolean;
  withinSelectedMunicipality: boolean | null;
  status: BoundaryVerificationStatus;
  hasAuthoritativeBoundaryFile: boolean;
  matchedZoneName: string | null;
  messageAr: string;
  messageEn: string;
}

export type GeocodeSource =
  | 'مرجع إحداثي مقدّم للقطعة (User-provided Plot Reference)'
  | 'مركز الضاحية الاسترشادي (Community Centroid)'
  | 'OpenStreetMap Nominatim'
  | 'Overpass API'
  | 'Photon GIS'
  | 'Manual User Entry'
  | 'Failed'
  | string;

export interface MunicipalityReferencePoint {
  id: MunicipalityReferenceId;
  canonicalMunicipality: MunicipalityName;
  nameAr: string;
  nameEn: string;
  aliases: readonly string[];
  latitude: number;
  longitude: number;
  easting: number;
  northing: number;
  coordinateSystem: 'WGS84';
  epsg: 4326;
  sourceUrl: string;
  sourceStatus: 'google_maps_link_matched';
  sourceNoteAr: string;
  sourceNoteEn: string;
  isUserModified: boolean;
  userId?: string;
  updatedAt?: string;
  synced?: boolean;
}

export interface MunicipalitySpatialComparison {
  hasReference: boolean;
  reference: MunicipalityReferencePoint | null;
  distanceMeters: number | null;
  distanceKm: number | null;
  isUnusualDivergence: boolean;
  divergenceThresholdKm: number;
  reviewAlertLevel: 'normal' | 'review_advised' | 'no_reference';
  advisoryMessageAr: string;
  advisoryMessageEn: string;
  warningMessageAr?: string;
  warningMessageEn?: string;
}

export interface DocumentedCoordinateRecord {
  municipality: string;
  community: string;
  plotNumber?: string;
  latitude: number | null;
  longitude: number | null;
  easting: number | null;
  northing: number | null;
  coordinateSystem: 'WGS84';
  epsg: 4326;
  utmProjection: string;
  classification: CoordinateSourceClassification;
  source: string;
  sourceDocument: string | null;
  verificationStatus: string;
  verifiedAt: string | null;
  verifiedBy: string | null;
  notes: string;
  sourceKey: string | null;
  boundaryVerificationStatus: BoundaryVerificationStatus;
}

export interface CadastralResolutionResult {
  status: 'SUCCESS' | 'INVALID_INPUT' | 'MISSING_COORDINATE';
  coordinates: { lat: number; lng: number } | null;
  classification: CoordinateSourceClassification;
  sourceKey: string | null;
  municipality: string;
  community: string;
  plotNumber: string;
  easting: number | null;
  northing: number | null;
  coordinateSystem: 'WGS84';
  epsg: 4326;
  utmProjection?: string;
  source: string;
  sourceDocument: string | null;
  verifiedAt: string | null;
  verifiedBy: string | null;
  notes: string;
  uncertaintyRadiusMeters?: number;
  provenanceDescription?: string;
  verificationStatus?: string;
  boundaryVerification?: BoundaryVerificationResult;
  municipalityReference?: MunicipalitySpatialComparison | null;
  message: string;
}

export interface LocationResult {
  municipality: string;
  community: string;
  plotNumber: string;
  lat: number;
  lng: number;
  easting?: number;
  northing?: number;
  coordinateSystem?: 'WGS84';
  epsg?: 4326;
  source: GeocodeSource;
  offsetApplied?: boolean;
  classification: CoordinateSourceClassification;
  resolutionStatus?: 'SUCCESS' | 'INVALID_INPUT' | 'MISSING_COORDINATE';
  sourceKey?: string | null;
  sourceDocument?: string | null;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  notes?: string;
  provenanceDescription?: string;
  verificationStatus?: string;
  boundaryVerificationStatus?: BoundaryVerificationStatus;
  boundaryVerificationMessage?: string;
  municipalityReference?: MunicipalitySpatialComparison | null;
  uncertaintyRadiusMeters?: number;
  ownerName?: string;
  landAreaSqFt?: string;
  landAreaSqM?: string;
  deedNumber?: string;
  contractorNotes?: string;
}

export interface SavedPlotRecord {
  id: string;
  plotNumber: string;
  municipality: string;
  community: string;
  lat: number;
  lng: number;
  easting?: number;
  northing?: number;
  coordinateSystem?: 'WGS84';
  epsg?: number;
  source: GeocodeSource;
  classification: CoordinateSourceClassification;
  sourceKey?: string | null;
  sourceDocument?: string | null;
  provenanceDescription?: string;
  verificationStatus?: string;
  verifiedAt?: string | null;
  verifiedBy?: string | null;
  notes?: string;
  boundaryVerificationStatus?: BoundaryVerificationStatus;
  uncertaintyRadiusMeters?: number;
  offsetApplied?: boolean;
  ownerName?: string;
  landAreaSqFt?: string;
  landAreaSqM?: string;
  deedNumber?: string;
  contractorNotes?: string;
  userId?: string;
  createdAt: string;
  updatedAt: string;
  synced?: boolean;
}

export type EditableCoordinateRecordType = 'plot' | 'municipality_reference';

export type CoordinateEditReviewStatus =
  | 'pending_review'
  | 'reviewed'
  | 'approved'
  | 'reverted';

export type CoordinateChangeActionType = 'edit' | 'revert';

export interface CoordinateChangeLogEntry {
  id: string;
  recordId: string;
  recordType: EditableCoordinateRecordType;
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
  reviewStatus: CoordinateEditReviewStatus;
  actionType: CoordinateChangeActionType;
  revertedFromLogId?: string | null;
  classification: CoordinateSourceClassification | 'municipality_building_reference';
  userId?: string;
  synced?: boolean;
}

export interface AppSettings {
  language: 'ar' | 'en';
  theme: 'light' | 'dark';
  officeName: string;
  defaultMapApp: 'google' | 'apple' | 'waze';
  hasDismissedPWA: boolean;
}
