import React from 'react';
import { Building2, MapPin, ExternalLink, Compass } from 'lucide-react';
import { MUNICIPALITY_REFERENCE_POINTS } from '../../../data/municipalityReferencePoints';
import { MUNICIPALITIES_DATA } from '../../../data/sharjahData';

interface MunicipalitiesSectionProps {
  language: 'ar' | 'en';
  activeMunicipality?: string;
  onSelectMunicipality: (canonicalMunicipality: string) => void;
}

export const MunicipalitiesSection: React.FC<MunicipalitiesSectionProps> = ({
  language,
  activeMunicipality,
  onSelectMunicipality,
}) => {
  const isAr = language === 'ar';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Building2 className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
            <span>
              {isAr
                ? 'دليل بلديات إمارة الشارقة التسع (9 بلديات معتمدة)'
                : 'Sharjah Emirate Municipalities Directory (9 Municipalities)'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isAr
              ? 'اختر أي بلدية للانتقال إلى منطقتها ومناطقها الفرعية على الخريطة التفاعلية مع روابط المباني الرئيسية الأصلية.'
              : 'Select any municipality to browse its communities with exact Google Maps HQ links.'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {MUNICIPALITY_REFERENCE_POINTS.map((mun) => {
          const communities = MUNICIPALITIES_DATA[mun.canonicalMunicipality] || [];
          const isSelected = activeMunicipality === mun.canonicalMunicipality;
          return (
            <div
              key={mun.id}
              className={`rounded-2xl border p-4 transition-all ${
                isSelected
                  ? 'border-[#F43F5E] bg-rose-500/8 dark:bg-[#0A1324] shadow-md shadow-rose-500/10'
                  : 'border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] hover:border-[#22D3EE]/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h4 className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                    {isAr ? mun.nameAr : mun.nameEn}
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {mun.canonicalMunicipality}
                  </p>
                </div>
                <span className="shrink-0 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-[#0891B2] dark:text-[#22D3EE]">
                  {communities.length} {isAr ? 'منطقة' : 'areas'}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] text-slate-600 dark:text-slate-300" dir="ltr">
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2 py-1.5">
                  <span className="text-slate-400 block text-[9px]">WGS84</span>
                  {mun.latitude.toFixed(7)}, {mun.longitude.toFixed(7)}
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2 py-1.5">
                  <span className="text-slate-400 block text-[9px]">UTM 40N</span>
                  {Math.round(mun.easting)}E, {Math.round(mun.northing)}N
                </div>
              </div>

              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSelectMunicipality(mun.canonicalMunicipality)}
                  className="flex-1 h-8 rounded-lg bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1.5 hover:opacity-95 transition-opacity cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>{isAr ? 'تحديد واستعراض' : 'Explore'}</span>
                </button>
                <a
                  href={mun.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-[#1E2E4A] text-[11px] font-semibold inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:border-[#22D3EE] hover:text-[#22D3EE]"
                  title={isAr ? 'رابط مبنى البلدية الرسمي على خرائط Google' : 'Google Maps HQ Link'}
                >
                  <MapPin className="w-3 h-3" />
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
