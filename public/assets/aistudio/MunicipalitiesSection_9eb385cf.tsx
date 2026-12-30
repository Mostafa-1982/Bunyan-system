import React, { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { MUNICIPALITIES_DATA } from '../data/sharjahData';
import { Building2, MapPin, ChevronLeft, ChevronRight, Check } from 'lucide-react';

export const MunicipalitiesSection: React.FC = () => {
  const {
    language,
    selectedMunicipality,
    setSelectedMunicipality,
    setSelectedCommunity,
    setPlotNumber,
  } = useAppStore();
  const isAr = language === 'ar';
  const ChevronIcon = isAr ? ChevronLeft : ChevronRight;

  const municipalities = useMemo(() => {
    return Object.entries(MUNICIPALITIES_DATA).map(([name, communities]) => {
      const match = name.match(/^(.+?)\s*\((.+?)\)$/);
      const nameAr = match ? match[1].trim() : name;
      const nameEn = match ? match[2].trim() : name;
      return {
        key: name,
        displayName: isAr ? nameAr : nameEn,
        fullName: name,
        communityCount: communities.length,
        communities,
      };
    });
  }, [isAr]);

  const handleSelectMunicipality = (munKey: string) => {
    setSelectedMunicipality(munKey);
    setSelectedCommunity('');
    setPlotNumber('');
    const el = document.getElementById('search-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section id="coverage-section" className="py-6 sm:py-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-cyan-500/20 pb-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#002B49] dark:text-[#38BDF8] mb-1">
            <Building2 className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
            <span>{isAr ? 'الدليل الجغرافي المعتمد' : 'Official Cadastral Directory'}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-50">
            {isAr ? 'نطاق التغطية والبلديات (9)' : 'Municipal Scope & Directory (9)'}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
          {isAr
            ? 'البلديات التسع المعتمدة لإمارة الشارقة ومناطقها المسجلة. انقر على أي بلدية لتفعيل البحث المباشر.'
            : 'The 9 official Sharjah municipalities and their registered communities. Click any municipality to activate it in search.'}
        </p>
      </div>

      {/* Grid of 9 Municipalities */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {municipalities.map((mun) => {
          const isSelected = selectedMunicipality === mun.key;
          return (
            <button
              key={mun.key}
              type="button"
              onClick={() => handleSelectMunicipality(mun.key)}
              className={`text-start p-4 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col justify-between group dark:backdrop-blur-xl ${
                isSelected
                  ? 'bg-blue-50/70 dark:bg-amber-500/10 border-[#002B49] dark:border-amber-400/60 shadow-sm dark:shadow-[0_0_24px_rgba(245,158,11,0.12)]'
                  : 'bg-white dark:bg-[#081226]/80 border-slate-200/90 dark:border-cyan-500/18 hover:border-slate-400 dark:hover:border-cyan-400/45 hover:shadow-xs'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold transition-colors border ${
                      isSelected
                        ? 'bg-[#002B49] text-white border-transparent dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/40'
                        : 'bg-slate-100 text-slate-700 border-transparent dark:bg-[#050C1B] dark:text-cyan-300 dark:border-cyan-500/25 group-hover:bg-[#002B49] group-hover:text-white dark:group-hover:bg-cyan-500/20 dark:group-hover:text-cyan-200'
                    }`}
                  >
                    <Building2 className="w-4 h-4" />
                  </div>
                  {isSelected ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 dark:bg-amber-500/15 text-emerald-800 dark:text-amber-300 border border-transparent dark:border-amber-400/35">
                      <Check className="w-3 h-3" />
                      <span>{isAr ? 'محددة' : 'Active'}</span>
                    </span>
                  ) : (
                    <ChevronIcon className="w-4 h-4 text-slate-400 group-hover:text-slate-700 dark:group-hover:text-cyan-300 transition-transform group-hover:translate-x-0.5" />
                  )}
                </div>

                <div className="font-bold text-sm sm:text-base text-slate-900 dark:text-slate-100 group-hover:text-[#002B49] dark:group-hover:text-cyan-300 transition-colors">
                  {mun.displayName}
                </div>
              </div>

              <div className="mt-4 pt-2.5 border-t border-slate-100 dark:border-cyan-500/15 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span className="flex items-center gap-1 font-medium">
                  <MapPin className="w-3 h-3 text-[#D97706] dark:text-[#F59E0B]" />
                  <span>{isAr ? 'المناطق المسجلة' : 'Registered Communities'}</span>
                </span>
                <span className="font-mono font-bold text-slate-800 dark:text-cyan-300 tabular-nums">
                  {mun.communityCount}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
