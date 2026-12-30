import {
  MunicipalityName,
  MunicipalityReferenceId,
  MunicipalityReferencePoint,
} from '../types';
import { latLngToUTM } from '../utils/coordinateConversion';
import { isValidWGS84Coordinate } from '../utils/sharjahBoundaries';

const SOURCE_NOTE_AR =
  'إحداثيات مبنى البلدية مستخرجة من وجهة رابط خرائط Google المقدم (google_maps_link_matched)، وهي مرجع مبنى إداري استرشادي فقط وليست إحداثيات مساحية رسمية أو بديلاً عن إحداثيات قطع الأراضي.';

const SOURCE_NOTE_EN =
  'Municipality main building coordinates matched from the provided Google Maps link destination (google_maps_link_matched). For spatial reference only; NOT official cadastral coordinates and never a substitute for land plot coordinates.';

interface SeedMunicipalityInput {
  id: MunicipalityReferenceId;
  canonicalMunicipality: MunicipalityName;
  nameAr: string;
  nameEn: string;
  aliases: readonly string[];
  latitude: number;
  longitude: number;
  sourceUrl: string;
}

const RAW_MUNICIPALITY_SEEDS: readonly SeedMunicipalityInput[] = [
  {
    id: 'mun_al_madam',
    canonicalMunicipality: 'المدام (Al Madam)',
    nameAr: 'بلدية مدينة المدام',
    nameEn: 'Al Madam Municipality',
    aliases: [
      'بلدية مدينة المدام',
      'بلدية المدام',
      'المدام',
      'منطقة المدام',
      'المدام (Al Madam)',
      'al madam',
      'madam',
      'al madam municipality',
      'al-madam',
      'mun_al_madam',
    ],
    latitude: 24.9715242,
    longitude: 55.7778011,
    sourceUrl: 'https://maps.app.goo.gl/fxrxws8Vg8MhHbVa9',
  },
  {
    id: 'mun_mleiha',
    canonicalMunicipality: 'مليحة (Mleiha)',
    nameAr: 'بلدية مدينة مليحة',
    nameEn: 'Mleiha Municipality',
    aliases: [
      'بلدية مدينة مليحة',
      'بلدية مليحة',
      'مليحة',
      'منطقة مليحة',
      'مليحة (Mleiha)',
      'mleiha',
      'al mleiha',
      'mleiha municipality',
      'mun_mleiha',
    ],
    latitude: 25.1365085,
    longitude: 55.8836469,
    sourceUrl: 'https://maps.app.goo.gl/zhX4CRub3gbMHTy99',
  },
  {
    id: 'mun_al_dhaid',
    canonicalMunicipality: 'الذيد (Al Dhaid)',
    nameAr: 'بلدية مدينة الذيد',
    nameEn: 'Al Dhaid Municipality',
    aliases: [
      'بلدية مدينة الذيد',
      'بلدية الذيد',
      'الذيد',
      'مدينة الذيد',
      'الذيد (Al Dhaid)',
      'al dhaid',
      'dhaid',
      'al-dhaid',
      'al dhaid municipality',
      'mun_al_dhaid',
    ],
    latitude: 25.2555980,
    longitude: 55.8975120,
    sourceUrl: 'https://maps.app.goo.gl/KFxoiATGiCZnj4ya7',
  },
  {
    id: 'mun_al_bataeh',
    canonicalMunicipality: 'البطائح (Al Bataeh)',
    nameAr: 'بلدية البطائح',
    nameEn: 'Al Bataeh Municipality',
    aliases: [
      'بلدية البطائح',
      'بلدية مدينة البطائح',
      'البطائح',
      'منطقة البطائح',
      'البطائح (Al Bataeh)',
      'al bataeh',
      'bataeh',
      'al-bataeh',
      'al bataeh municipality',
      'mun_al_bataeh',
    ],
    latitude: 25.2710072,
    longitude: 55.7371402,
    sourceUrl: 'https://maps.app.goo.gl/uRaYX7NEyXxACdP69',
  },
  {
    id: 'mun_al_hamriyah',
    canonicalMunicipality: 'الحمرية (Al Hamriyah)',
    nameAr: 'بلدية الحمرية',
    nameEn: 'Al Hamriyah Municipality',
    aliases: [
      'بلدية الحمرية',
      'بلدية مدينة الحمرية',
      'الحمرية',
      'منطقة الحمرية',
      'الحمرية (Al Hamriyah)',
      'al hamriyah',
      'hamriyah',
      'al-hamriyah',
      'al hamriyah municipality',
      'mun_al_hamriyah',
    ],
    latitude: 25.4763009,
    longitude: 55.5229261,
    sourceUrl: 'https://maps.app.goo.gl/Hbao7fCLa9BFBvDR6',
  },
  {
    id: 'mun_sharjah_city',
    canonicalMunicipality: 'الشارقة (Sharjah City)',
    nameAr: 'بلدية مدينة الشارقة – المصلى',
    nameEn: 'Sharjah City Municipality – Al Musalla',
    aliases: [
      'بلدية مدينة الشارقة – المصلى',
      'بلدية مدينة الشارقة - المصلى',
      'بلدية مدينة الشارقة',
      'بلدية الشارقة',
      'الشارقة – المصلى',
      'الشارقة - المصلى',
      'المصلى',
      'الشارقة',
      'مدينة الشارقة',
      'الشارقة (Sharjah City)',
      'sharjah',
      'sharjah city',
      'sharjah municipality',
      'al musalla',
      'mun_sharjah_city',
    ],
    latitude: 25.3568622,
    longitude: 55.4006413,
    sourceUrl: 'https://maps.app.goo.gl/2Fgy2KUo2UqHGPDw9',
  },
  {
    id: 'mun_kalba',
    canonicalMunicipality: 'كلباء (Kalba)',
    nameAr: 'بلدية مدينة كلباء',
    nameEn: 'Kalba Municipality',
    aliases: [
      'بلدية مدينة كلباء',
      'بلدية كلباء',
      'كلباء',
      'مدينة كلباء',
      'كلباء (Kalba)',
      'kalba',
      'kalba municipality',
      'kalba city',
      'mun_kalba',
    ],
    latitude: 25.0162442,
    longitude: 56.3481637,
    sourceUrl: 'https://maps.app.goo.gl/DpWJKs91fByqk31i8',
  },
  {
    id: 'mun_khorfakkan',
    canonicalMunicipality: 'خورفكان (Khorfakkan)',
    nameAr: 'بلدية مدينة خورفكان',
    nameEn: 'Khorfakkan Municipality',
    aliases: [
      'بلدية مدينة خورفكان',
      'بلدية خورفكان',
      'خورفكان',
      'مدينة خورفكان',
      'خور فكان',
      'خورفكان (Khorfakkan)',
      'khorfakkan',
      'khor fakkan',
      'khor-fakkan',
      'khorfakkan municipality',
      'mun_khorfakkan',
    ],
    latitude: 25.3728603,
    longitude: 56.3452729,
    sourceUrl: 'https://maps.app.goo.gl/yJbAbfeqsyvWmuua6',
  },
  {
    id: 'mun_dibba_al_hisn',
    canonicalMunicipality: 'دبا الحصن (Dibba Al Hisn)',
    nameAr: 'بلدية مدينة دبا الحصن',
    nameEn: 'Dibba Al Hisn Municipality',
    aliases: [
      'بلدية مدينة دبا الحصن',
      'بلدية دبا الحصن',
      'دبا الحصن',
      'مدينة دبا الحصن',
      'دبا',
      'دبا الحصن (Dibba Al Hisn)',
      'dibba al hisn',
      'dibba al-hisn',
      'dibba',
      'dibba al hisn municipality',
      'mun_dibba_al_hisn',
    ],
    latitude: 25.6094886,
    longitude: 56.2691719,
    sourceUrl: 'https://maps.app.goo.gl/MAE99sToQQZLienx7',
  },
];

function normalizeAliasText(raw: string): string {
  return raw
    .replace(/[\u0000-\u001F\u007F-\u009F\u200B-\u200D\uFEFF]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[–—]/g, '-')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export const MUNICIPALITY_REFERENCE_POINTS: readonly MunicipalityReferencePoint[] = Object.freeze(
  RAW_MUNICIPALITY_SEEDS.map((seed) => {
    const utm = latLngToUTM(seed.latitude, seed.longitude);
    return Object.freeze({
      id: seed.id,
      canonicalMunicipality: seed.canonicalMunicipality,
      nameAr: seed.nameAr,
      nameEn: seed.nameEn,
      aliases: Object.freeze([...seed.aliases]),
      latitude: seed.latitude,
      longitude: seed.longitude,
      easting: utm.easting,
      northing: utm.northing,
      coordinateSystem: 'WGS84' as const,
      epsg: 4326 as const,
      sourceUrl: seed.sourceUrl,
      sourceStatus: 'google_maps_link_matched' as const,
      sourceNoteAr: SOURCE_NOTE_AR,
      sourceNoteEn: SOURCE_NOTE_EN,
      isUserModified: false,
    });
  })
);

const ALIAS_LOOKUP_MAP: ReadonlyMap<string, MunicipalityReferencePoint> = (() => {
  const map = new Map<string, MunicipalityReferencePoint>();
  for (const ref of MUNICIPALITY_REFERENCE_POINTS) {
    const candidates = [
      ref.id,
      ref.canonicalMunicipality,
      ref.canonicalMunicipality.split('(')[0],
      ref.nameAr,
      ref.nameEn,
      ...ref.aliases,
    ];
    for (const candidate of candidates) {
      const normalized = normalizeAliasText(candidate);
      if (normalized) {
        map.set(normalized, ref);
      }
    }
  }
  return map;
})();

/**
 * Resolves a municipality reference strictly from canonical IDs, Arabic/English names, or documented aliases.
 * Returns null if no confirmed municipality matches — NEVER falls back to an arbitrary municipality.
 */
export function resolveMunicipalityReference(
  input: string | null | undefined,
  overrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null
): MunicipalityReferencePoint | null {
  if (!input || typeof input !== 'string') return null;
  const cleaned = normalizeAliasText(input);
  if (!cleaned) return null;

  let baseMatch = ALIAS_LOOKUP_MAP.get(cleaned) || null;
  if (!baseMatch && cleaned.includes('(')) {
    const beforeParen = normalizeAliasText(cleaned.split('(')[0]);
    baseMatch = ALIAS_LOOKUP_MAP.get(beforeParen) || null;
  }
  if (!baseMatch) return null;

  const override = overrides?.[baseMatch.id];
  if (
    override &&
    isValidWGS84Coordinate(override.latitude, override.longitude)
  ) {
    return {
      ...baseMatch,
      latitude: override.latitude,
      longitude: override.longitude,
      easting: override.easting ?? latLngToUTM(override.latitude, override.longitude).easting,
      northing: override.northing ?? latLngToUTM(override.latitude, override.longitude).northing,
      isUserModified: override.isUserModified ?? true,
      updatedAt: override.updatedAt,
      userId: override.userId,
      synced: override.synced,
    };
  }

  return baseMatch;
}

export function getAllMunicipalityReferences(
  overrides?: Readonly<Record<string, MunicipalityReferencePoint>> | null
): MunicipalityReferencePoint[] {
  return MUNICIPALITY_REFERENCE_POINTS.map((baseRef) => {
    const resolved = resolveMunicipalityReference(baseRef.id, overrides);
    return resolved || baseRef;
  });
}

export function auditMunicipalityReferencePoints(): {
  totalCount: number;
  uniqueIdsCount: number;
  uniqueCanonicalCount: number;
  allHaveValidCoords: boolean;
  allHaveSourceUrl: boolean;
  allHaveMatchedStatus: boolean;
} {
  const uniqueIds = new Set(MUNICIPALITY_REFERENCE_POINTS.map((r) => r.id));
  const uniqueCanon = new Set(MUNICIPALITY_REFERENCE_POINTS.map((r) => r.canonicalMunicipality));
  const allHaveValidCoords = MUNICIPALITY_REFERENCE_POINTS.every((r) =>
    isValidWGS84Coordinate(r.latitude, r.longitude)
  );
  const allHaveSourceUrl = MUNICIPALITY_REFERENCE_POINTS.every(
    (r) => typeof r.sourceUrl === 'string' && r.sourceUrl.startsWith('https://maps.app.goo.gl/')
  );
  const allHaveMatchedStatus = MUNICIPALITY_REFERENCE_POINTS.every(
    (r) => r.sourceStatus === 'google_maps_link_matched'
  );

  return {
    totalCount: MUNICIPALITY_REFERENCE_POINTS.length,
    uniqueIdsCount: uniqueIds.size,
    uniqueCanonicalCount: uniqueCanon.size,
    allHaveValidCoords,
    allHaveSourceUrl,
    allHaveMatchedStatus,
  };
}
