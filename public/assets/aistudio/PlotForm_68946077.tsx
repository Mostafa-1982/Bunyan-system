import React, { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { MUNICIPALITIES_DATA } from '../data/sharjahData';
import { translations } from '../i18n/translations';
import { resolvePlotLocation } from '../services/geocoding';
import { isValidPlotInput, normalizePlotNumber } from '../utils/plotSearchNormalizer';
import {
  Building2,
  MapPin,
  Hash,
  Compass,
  AlertCircle,
  Loader2,
  History,
  Sparkles,
  Check,
  ShieldCheck,
  RotateCcw,
  Search,
  ExternalLink,
} from 'lucide-react';

export const PlotForm: React.FC = () => {
  const {
    language,
    selectedMunicipality,
    setSelectedMunicipality,
    selectedCommunity,
    setSelectedCommunity,
    plotNumber,
    setPlotNumber,
    setActiveResult,
    isSearching,
    setIsSearching,
    searchError,
    setSearchError,
    history,
    municipalityOverrides,
    addPlotToHistory,
    loadHistoryRecord,
    setIsHistoryOpen,
    resetPlotSearch,
  } = useAppStore();

  const t = translations[language];
  const isAr = language === 'ar';

  // 9 Canonical Sharjah Municipalities
  const municipalities = useMemo(() => Object.keys(MUNICIPALITIES_DATA), []);

  // Strict cascading: ONLY communities belonging to the selected municipality
  const communities = useMemo(() => {
    if (!selectedMunicipality) return [];
    return MUNICIPALITIES_DATA[selectedMunicipality] || [];
  }, [selectedMunicipality]);

  const isFormValid =
    selectedMunicipality.trim() !== '' &&
    selectedCommunity.trim() !== '' &&
    plotNumber.trim() !== '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isFormValid || isSearching) return;

    setIsSearching(true);
    setSearchError(null);
    setActiveResult(null);

    const cleanPlotNumber = normalizePlotNumber(plotNumber);
    if (!cleanPlotNumber || !isValidPlotInput(cleanPlotNumber)) {
      setIsSearching(false);
      setSearchError(
        isAr
          ? 'يرجى إدخال رقم قطعة أرض صالح يحتوي على أرقام (مثال: 783 أو 1420).'
          : 'Please enter a valid plot number containing digits (e.g. 783 or 1420).'
      );
      return;
    }

    try {
      const result = await resolvePlotLocation(
        selectedMunicipality,
        selectedCommunity,
        cleanPlotNumber,
        municipalityOverrides
      );

      if (result) {
        setActiveResult(result);
        setSearchError(null);
        try {
          await addPlotToHistory(result);
        } catch (historyErr) {
          console.warn('Plot resolved but could not be added to history:', historyErr);
        }

        // Smooth scroll to results console
        setTimeout(() => {
          const resEl = document.getElementById('results-section');
          if (resEl) {
            resEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
        }, 150);
      } else {
        setSearchError(t.notFoundError);
      }
    } catch (err) {
      console.error(err);
      setSearchError(t.notFoundError);
    } finally {
      setIsSearching(false);
    }
  };

  // Quick preset parcels for instant testing
  const quickTestParcels = [
    {
      label: isAr ? 'المعاشي • قطعة 783 (مرجع مقدّم)' : 'Al Ma\'ashi • 783 (Cadastral Ref)',
      mun: 'المدام (Al Madam)',
      comm: 'المعاشي',
      plot: '783',
      badge: 'Plot Ref',
    },
    {
      label: isAr ? 'حي المجاز • قطعة 45' : 'Al Majaz • 45',
      mun: 'الشارقة (Sharjah City)',
      comm: 'حي المجاز',
      plot: '45',
      badge: 'Centroid',
    },
    {
      label: isAr ? 'وشاح • قطعة 500' : 'Wishah • 500',
      mun: 'الذيد (Al Dhaid)',
      comm: 'وشاح',
      plot: '500',
      badge: 'Centroid',
    },
  ];

  const handleApplyPreset = (mun: string, comm: string, plot: string) => {
    setSelectedMunicipality(mun);
    setSelectedCommunity(comm);
    setPlotNumber(plot);
  };

  return (
    <div
      id="search-section"
      className="scroll-mt-20 bg-white dark:bg-[#071124]/90 twin-glass twin-glass-accent-top rounded-2xl shadow-sm border border-slate-200/90 dark:border-cyan-500/25 p-5 sm:p-6 md:p-7 transition-all"
    >
      {/* Console Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-cyan-500/15 pb-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#002B49] dark:bg-cyan-500/15 text-[#0D9488] dark:text-cyan-300 flex items-center justify-center border border-[#0D9488]/30 dark:border-cyan-400/35 shrink-0 dark:shadow-[0_0_18px_rgba(34,211,238,0.18)]">
            <Compass className="w-5 h-5 text-[#0D9488] dark:text-[#22D3EE]" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-black text-[#002B49] dark:text-[#F8FAFC]">
                {isAr ? 'منصة الاستعلام والاستدلال المساحي' : 'Cadastral Query Console'}
              </h2>
              <span className="hidden sm:inline font-mono text-[10px] font-bold text-slate-400 dark:text-cyan-400/80">
                · STRICT-ISOLATION
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'التسلسل الإلزامي المقفل: [البلدية ➔ الضاحية ➔ رقم القطعة]'
                : 'Enforced geodetic sequence: Municipality ➔ Community ➔ Plot #'}
            </p>
          </div>
        </div>

        {/* Console Action Utilities */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          {selectedMunicipality && (
            <button
              type="button"
              onClick={resetPlotSearch}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 dark:text-slate-200 dark:hover:text-cyan-300 flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/25 bg-slate-50 dark:bg-[#0A1730] hover:bg-slate-100 dark:hover:bg-[#0F2042] transition cursor-pointer whitespace-nowrap shrink-0"
              title={isAr ? 'إعادة ضبط الحقول' : 'Reset query'}
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-cyan-400" />
              <span>{isAr ? 'إعادة تعيين' : 'Reset'}</span>
            </button>
          )}

          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-50 dark:bg-emerald-500/10 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30 whitespace-nowrap shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>{isAr ? 'مانع التلوث البلدي' : 'Zero Cross-Contamination'}</span>
          </div>
        </div>
      </div>

      {/* Query Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Responsive 3-Column Cascading Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Step 1: Municipality */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-cyan-500/15 text-slate-700 dark:text-cyan-300 border border-transparent dark:border-cyan-500/30 text-[10px] font-mono font-bold flex items-center justify-center">
                  01
                </span>
                <Building2 className="w-3.5 h-3.5 text-[#002B49] dark:text-[#38BDF8]" />
                <span>{t.municipalityLabel}</span>
                <span className="text-amber-500">*</span>
              </label>

              {selectedMunicipality && (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                  <Check className="w-3 h-3" />
                  <span>{isAr ? 'محدد' : 'Set'}</span>
                </span>
              )}
            </div>

            <div className="relative">
              <select
                value={selectedMunicipality}
                onChange={(e) => {
                  setSelectedMunicipality(e.target.value);
                  setSelectedCommunity('');
                }}
                className="w-full h-12 px-3.5 bg-slate-50 dark:bg-[#050C1B]/95 border border-slate-300 dark:border-cyan-500/25 rounded-xl text-slate-900 dark:text-slate-50 font-bold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70 focus:border-transparent transition shadow-2xs cursor-pointer"
              >
                <option value="" className="py-2 text-slate-400">
                  {t.selectMunicipality}
                </option>
                {municipalities.map((mun) => (
                  <option
                    key={mun}
                    value={mun}
                    className="py-2 font-bold bg-white dark:bg-[#081225] text-slate-900 dark:text-slate-50"
                  >
                    {mun}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
              {t.municipalityHelper}
            </p>
          </div>

          {/* Step 2: Community (Strictly Cascading) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-cyan-500/15 text-slate-700 dark:text-cyan-300 border border-transparent dark:border-cyan-500/30 text-[10px] font-mono font-bold flex items-center justify-center">
                  02
                </span>
                <MapPin className="w-3.5 h-3.5 text-[#002B49] dark:text-[#38BDF8]" />
                <span>{t.communityLabel}</span>
                <span className="text-amber-500">*</span>
              </label>

              {selectedCommunity && (
                <span className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-0.5">
                  <Check className="w-3 h-3" />
                  <span>{isAr ? 'محدد' : 'Set'}</span>
                </span>
              )}
            </div>

            <div className="relative">
              <select
                value={selectedCommunity}
                disabled={!selectedMunicipality}
                onChange={(e) => setSelectedCommunity(e.target.value)}
                className={`w-full h-12 px-3.5 bg-slate-50 dark:bg-[#050C1B]/95 border border-slate-300 dark:border-cyan-500/25 rounded-xl text-slate-900 dark:text-slate-50 font-bold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70 focus:border-transparent transition shadow-2xs cursor-pointer ${
                  !selectedMunicipality
                    ? 'opacity-55 cursor-not-allowed bg-slate-100 dark:bg-[#050C1B]/50'
                    : ''
                }`}
              >
                <option value="" className="py-2 text-slate-400">
                  {selectedMunicipality
                    ? t.selectCommunity
                    : isAr
                    ? 'اختر البلدية أولاً...'
                    : 'Select municipality first...'}
                </option>
                {communities.map((comm) => (
                  <option
                    key={comm}
                    value={comm}
                    className="py-2 font-bold bg-white dark:bg-[#081225] text-slate-900 dark:text-slate-50"
                  >
                    {comm}
                  </option>
                ))}
              </select>
            </div>

            {!selectedMunicipality ? (
              <p className="text-[11px] font-medium text-amber-600 dark:text-amber-400 truncate">
                {t.communityDisabledHelper}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isAr
                  ? `متاح ${communities.length} منطقة مسجلة`
                  : `${communities.length} registered communities`}
              </p>
            )}
          </div>

          {/* Step 3: Plot Number */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                <span className="w-5 h-5 rounded-md bg-slate-100 dark:bg-amber-500/15 text-slate-700 dark:text-amber-300 border border-transparent dark:border-amber-500/30 text-[10px] font-mono font-bold flex items-center justify-center">
                  03
                </span>
                <Hash className="w-3.5 h-3.5 text-[#002B49] dark:text-[#F59E0B]" />
                <span>{t.plotNumberLabel}</span>
                <span className="text-amber-500">*</span>
              </label>

              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(true)}
                  className="text-[11px] font-bold text-[#0D9488] dark:text-[#38BDF8] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <History className="w-3 h-3 text-[#F59E0B]" />
                  <span>
                    {t.historyTitle} ({history.length})
                  </span>
                </button>
              )}
            </div>

            <div className="relative">
              <input
                type="text"
                value={plotNumber}
                disabled={!selectedCommunity}
                onChange={(e) => setPlotNumber(e.target.value)}
                placeholder={t.plotNumberPlaceholder}
                className={`w-full h-12 px-3.5 bg-slate-50 dark:bg-[#050C1B]/95 border border-slate-300 dark:border-cyan-500/25 rounded-xl text-slate-900 dark:text-slate-50 font-bold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-[#002B49] dark:focus:ring-cyan-400/70 focus:border-transparent transition placeholder:text-slate-400 placeholder:font-normal shadow-2xs ${
                  !selectedCommunity
                    ? 'opacity-55 cursor-not-allowed bg-slate-100 dark:bg-[#050C1B]/50'
                    : ''
                }`}
              />
            </div>

            {!selectedCommunity && selectedMunicipality ? (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 font-medium truncate">
                {t.plotDisabledHelper}
              </p>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isAr ? 'يدعم الأرقام العربية والإنجليزية' : 'Supports Arabic & English digits'}
              </p>
            )}
          </div>
        </div>

        {/* Step 4: Submit Query Bar */}
        <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
          <button
            type="submit"
            disabled={!isFormValid || isSearching}
            className={`w-full sm:w-auto sm:min-w-[220px] h-12 px-6 rounded-xl font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all active:scale-[0.99] whitespace-nowrap shrink-0 ${
              isFormValid && !isSearching
                ? 'bg-[#002B49] dark:bg-gradient-to-l dark:from-cyan-400 dark:to-sky-400 hover:bg-[#001D38] dark:hover:brightness-110 text-white dark:text-slate-950 dark:shadow-[0_0_24px_rgba(34,211,238,0.3)] cursor-pointer'
                : 'bg-slate-200 dark:bg-slate-800/80 text-slate-400 dark:text-slate-500 border border-transparent dark:border-slate-700/60 cursor-not-allowed opacity-80'
            }`}
          >
            {isSearching ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-[#D97706] dark:text-slate-950" />
                <span>{t.searchingBtn}</span>
              </>
            ) : (
              <>
                <Search className={`w-4 h-4 ${isFormValid ? 'text-[#D97706] dark:text-slate-950' : ''}`} />
                <span>{t.showLocationBtn}</span>
              </>
            )}
          </button>

          {/* Preset Quick Chips */}
          <div className="w-full flex-1 flex items-center gap-1.5 flex-wrap">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1 shrink-0">
              <Sparkles className="w-3 h-3 text-[#F59E0B]" />
              <span>{isAr ? 'نماذج استدلال سريعة:' : 'Quick Presets:'}</span>
            </span>

            {quickTestParcels.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleApplyPreset(preset.mun, preset.comm, preset.plot)}
                className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#0A1730] hover:bg-slate-200 dark:hover:bg-[#102447] text-[11px] font-semibold text-slate-700 dark:text-cyan-200 border border-slate-200 dark:border-cyan-500/25 transition flex items-center gap-1 active:scale-95 cursor-pointer whitespace-nowrap"
              >
                <span>{preset.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Error Notification Banner */}
        {searchError && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-500/40 flex items-start gap-2.5 transition-all mt-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-xs font-medium text-amber-900 dark:text-amber-200 leading-relaxed">
              {searchError}
            </div>
          </div>
        )}
      </form>
    </div>
  );
};
