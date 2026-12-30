/**
 * Re-exports the user's exact original Sharjah municipality & community datasets
 * from /src/data/ without any modification, rounding, or duplicated coordinates.
 */
export { MUNICIPALITIES_DATA, cleanSearchQuery } from '../../../data/sharjahData';
export { MUNICIPALITIES_DATA as SHARJAH_MUNICIPALITIES_DATA } from '../../../data/sharjahData';
export {
  SHARJAH_COMMUNITY_COORDINATES,
  getCadastralCommunityCoords,
  isWithinSharjahUAE,
} from '../../../data/communityCoordinates';
export {
  MUNICIPALITY_COMMUNITY_KEY_MAP,
  MUNICIPALITY_COMMUNITY_KEY_MAP as MUNICIPALITY_SCOPED_ALIAS_MAP,
} from '../../../data/coordinateRegistry';

import { getZoningInfo, ZoningInfo } from '../../../data/zoningData';

export type { ZoningInfo };
export { getZoningInfo };

export interface SharjahZoningGuidance {
  zoningLabelAr: string;
  zoningLabelEn: string;
  setbacks: { front: number; rear: number; sideLeft: number; sideRight: number };
  noticeAr: string;
  noticeEn: string;
  zoningInfo: ZoningInfo;
}

export function getSharjahZoningGuidance(
  municipality: string,
  community: string
): SharjahZoningGuidance {
  const info = getZoningInfo(municipality, community);
  const isIndustrial =
    community.includes('الصناعيات') ||
    community.includes('الصجعة') ||
    community.includes('صناعي');
  const isMixed =
    community.includes('المجاز') ||
    community.includes('القاسمية') ||
    community.includes('النهدة') ||
    community.includes('مويلح') ||
    community.includes('تجارية');
  const isCoastal =
    municipality.includes('الحمرية') ||
    municipality.includes('دبا') ||
    municipality.includes('خورفكان') ||
    municipality.includes('كلباء') ||
    community.includes('الحمرية') ||
    community.includes('دبا') ||
    community.includes('خورفكان') ||
    community.includes('كلباء');

  const setbacks = isIndustrial
    ? { front: 6.0, rear: 3.0, sideLeft: 3.0, sideRight: 3.0 }
    : isMixed
    ? { front: 4.0, rear: 3.0, sideLeft: 0.0, sideRight: 0.0 }
    : isCoastal
    ? { front: 4.0, rear: 3.0, sideLeft: 2.5, sideRight: 2.5 }
    : { front: 4.5, rear: 3.0, sideLeft: 3.0, sideRight: 3.0 };

  return {
    zoningLabelAr: info.categoryAr,
    zoningLabelEn: info.categoryEn,
    setbacks,
    noticeAr: info.notesAr,
    noticeEn: info.notesEn,
    zoningInfo: info,
  };
}
