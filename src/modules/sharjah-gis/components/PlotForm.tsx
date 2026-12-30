import React, { useState } from 'react';
import {
  Search,
  Save,
  MapPin,
  AlertTriangle,
  CheckCircle2,
  Bookmark,
  Trash2,
  RefreshCw,
} from 'lucide-react';
import { SHARJAH_MUNICIPALITIES_DATA } from '../data/sharjahData';
import { useSharjahGisStore } from '../store/useAppStore';
import { CadastralResolutionResult, SharjahPlotRecord } from '../types';

interface PlotFormProps {
  isRtl: boolean;
  onSyncToProject?: (res: CadastralResolutionResult) => Promise<void> | void;
  onResolved?: (res: CadastralResolutionResult) => void;
}

export const PlotForm: React.FC<PlotFormProps> = ({
  isRtl,
  onSyncToProject,
  onResolved,
}) => {
  const {
    selectedMunicipality,
    selectedCommunity,
    plotNumberInput,
    activeResolution,
    savedPlots,
    selectedSavedPlotId,
    isSyncing,
    offlineQueueCount,
    lastError,
    setSearchInputs,
    executeSearch,
    saveResolvedPlot,
    selectSavedPlot,
    deleteSavedPlot,
    loadUserState,
  } = useSharjahGisStore();

  const [ownerName, setOwnerName] = useState('');
  const [landAreaSqFt, setLandAreaSqFt] = useState('');
  const [landAreaSqM, setLandAreaSqM] = useState('');
  const [deedNumber, setDeedNumber] = useState('');
  const [contractorNotes, setContractorNotes] = useState('');
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const municipalities = Object.keys(SHARJAH_MUNICIPALITIES_DATA);
  const communities = SHARJAH_MUNICIPALITIES_DATA[selectedMunicipality] || [];

  const handleMunicipalityChange = (nextMun: string) => {
    const nextCommunities = SHARJAH_MUNICIPALITIES_DATA[nextMun] || [];
    const nextComm = nextCommunities[0] || '';
    setSearchInputs(nextMun, nextComm, plotNumberInput);
    const res = executeSearch(nextMun, nextComm, plotNumberInput);
    onResolved?.(res);
  };

  const handleCommunityChange = (nextComm: string) => {
    setSearchInputs(selectedMunicipality, nextComm, plotNumberInput);
    const res = executeSearch(selectedMunicipality, nextComm, plotNumberInput);
    onResolved?.(res);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = executeSearch(selectedMunicipality, selectedCommunity, plotNumberInput);
    onResolved?.(res);
  };

  const handleSqFtChange = (val: string) => {
    setLandAreaSqFt(val);
    const num = Number(val);
    if (val && Number.isFinite(num) && num >= 0) {
      setLandAreaSqM((num * 0.092903).toFixed(2));
    } else if (!val) {
      setLandAreaSqM('');
    }
  };

  const handleSaveRecord = async () => {
    const saved = await saveResolvedPlot({
      ownerName,
      landAreaSqFt,
      landAreaSqM,
      deedNumber,
      contractorNotes,
    });
    if (saved && activeResolution) {
      if (onSyncToProject) {
        await onSyncToProject(activeResolution);
      }
      setSaveMessage(
        isRtl
          ? `تم حفظ القطعة (${saved.plotNumber}) في سجل الشارقة ومزامنتها.`
          : `Plot (${saved.plotNumber}) saved to Sharjah registry.`
      );
      setTimeout(() => setSaveMessage(null), 3500);
    }
  };

  const handleLoadSaved = (plot: SharjahPlotRecord) => {
    selectSavedPlot(plot.id);
    setOwnerName(plot.ownerName || '');
    setLandAreaSqFt(plot.landAreaSqFt || '');
    setLandAreaSqM(plot.landAreaSqM || '');
    setDeedNumber(plot.deedNumber || '');
    setContractorNotes(plot.contractorNotes || '');
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Search & Parcel Input Form */}
      <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-[#1E2B44]">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isRtl ? 'الاستعلام المساحي في بلديات الشارقة' : 'Sharjah Municipal Cadastral Lookup'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {isRtl
                ? '9 بلديات معتمدة · 112 ضاحية ومنطقة · مرجعية WGS84 / UTM 40N'
                : '9 Municipalities · 112 Communities · WGS84 / UTM 40N'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadUserState()}
            disabled={isSyncing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 dark:border-[#243452] bg-slate-50 dark:bg-[#0B1220] text-slate-700 dark:text-slate-200 hover:border-[#E11D48] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>
              {isSyncing
                ? isRtl
                  ? 'جاري المزامنة...'
                  : 'Syncing...'
                : isRtl
                ? `مزامنة السحابة${offlineQueueCount > 0 ? ` (${offlineQueueCount})` : ''}`
                : `Cloud Sync${offlineQueueCount > 0 ? ` (${offlineQueueCount})` : ''}`}
            </span>
          </button>
        </div>

        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isRtl ? 'البلدية (9 بلديات)' : 'Municipality (9)'}
              </label>
              <select
                value={selectedMunicipality}
                onChange={(e) => handleMunicipalityChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#E11D48]"
              >
                {municipalities.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isRtl ? `الضاحية (${communities.length})` : `Community (${communities.length})`}
              </label>
              <select
                value={selectedCommunity}
                onChange={(e) => handleCommunityChange(e.target.value)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs font-medium text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#E11D48]"
              >
                {communities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                {isRtl ? 'رقم القطعة (يدعم ٧٨٣ / 783)' : 'Plot Number'}
              </label>
              <input
                type="text"
                value={plotNumberInput}
                onChange={(e) => setSearchInputs(selectedMunicipality, selectedCommunity, e.target.value)}
                placeholder={isRtl ? 'مثال: 783 أو ٧٨٣' : 'e.g. 783'}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs font-mono font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#E11D48]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-[#18243B]">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isRtl ? 'اسم المالك' : 'Owner Name'}
              </label>
              <input
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder={isRtl ? 'اختياري' : 'Optional'}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isRtl ? 'المساحة (قدم²)' : 'Area (ft²)'}
              </label>
              <input
                type="number"
                value={landAreaSqFt}
                onChange={(e) => handleSqFtChange(e.target.value)}
                placeholder="10000"
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isRtl ? 'المساحة (م²)' : 'Area (m²)'}
              </label>
              <input
                type="number"
                value={landAreaSqM}
                onChange={(e) => setLandAreaSqM(e.target.value)}
                placeholder="929.03"
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                {isRtl ? 'رقم السند / الخارطة' : 'Title Deed #'}
              </label>
              <input
                type="text"
                value={deedNumber}
                onChange={(e) => setDeedNumber(e.target.value)}
                placeholder={isRtl ? 'اختياري' : 'Optional'}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {isRtl ? 'ملاحظات المهندس والموقع' : 'Site & Engineering Notes'}
            </label>
            <input
              type="text"
              value={contractorNotes}
              onChange={(e) => setContractorNotes(e.target.value)}
              placeholder={isRtl ? 'مثال: قطعة زاوية على شارعين، مراجعة منسوب الطريق...' : 'Corner plot notes...'}
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Search className="w-4 h-4" />
              <span>{isRtl ? 'بحث واستعلام مساحي' : 'Resolve Plot Coordinates'}</span>
            </button>

            <button
              type="button"
              disabled={!activeResolution || activeResolution.classification === 'search_failure'}
              onClick={handleSaveRecord}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{isRtl ? 'حفظ ومزامنة مع المشروع' : 'Save & Sync to Project'}</span>
            </button>
          </div>
        </form>

        {/* Active Resolution Honest Diagnostic Box */}
        {activeResolution && (
          <div
            className={`rounded-xl border p-4 space-y-2 text-xs ${
              activeResolution.classification === 'search_failure'
                ? 'border-rose-300 dark:border-rose-700/60 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
                : activeResolution.classification === 'cadastral_plot'
                ? 'border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/25 text-emerald-900 dark:text-emerald-200'
                : 'border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/25 text-amber-900 dark:text-amber-200'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-bold">
                {activeResolution.classification === 'search_failure' ? (
                  <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
                ) : (
                  <MapPin className="w-4 h-4 text-emerald-500 shrink-0" />
                )}
                <span>
                  {activeResolution.classification === 'cadastral_plot'
                    ? isRtl
                      ? `مرجع قطعة أرض مسجل (#${activeResolution.plotNumber})`
                      : `Plot Reference (#${activeResolution.plotNumber})`
                    : activeResolution.classification === 'community_centroid'
                    ? isRtl
                      ? `مركز ضاحية استرشادي — ${activeResolution.community}`
                      : `Indicative Community Centroid — ${activeResolution.community}`
                    : isRtl
                    ? 'تعذر تحديد الإحداثيات (search_failure)'
                    : 'Coordinate Resolution Failed'}
                </span>
              </div>
              <span className="font-mono text-[11px] opacity-85">
                {activeResolution.classification}
              </span>
            </div>

            {activeResolution.lat !== null && activeResolution.lng !== null ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 font-mono tabular-nums text-[11px]">
                <div className="p-2 rounded-lg bg-white/75 dark:bg-[#040914]/80 border border-slate-200/70 dark:border-[#243452]">
                  WGS84: {activeResolution.lat.toFixed(6)}°N, {activeResolution.lng.toFixed(6)}°E
                </div>
                <div className="p-2 rounded-lg bg-white/75 dark:bg-[#040914]/80 border border-slate-200/70 dark:border-[#243452]">
                  UTM 40N: E {activeResolution.easting?.toLocaleString()} · N{' '}
                  {activeResolution.northing?.toLocaleString()}
                </div>
              </div>
            ) : (
              <p className="leading-relaxed">
                {isRtl ? activeResolution.errorMessageAr : activeResolution.errorMessageEn}
              </p>
            )}

            <p className="text-[11px] opacity-90">
              {isRtl ? activeResolution.boundaryNoticeAr : activeResolution.boundaryNoticeEn}
            </p>
          </div>
        )}

        {saveMessage && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{saveMessage}</span>
          </div>
        )}

        {lastError && (
          <div className="flex items-center gap-2 p-3 rounded-lg border border-rose-300 dark:border-rose-700/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200 text-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{lastError}</span>
          </div>
        )}
      </div>

      {/* Saved Sharjah Plots List */}
      <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1E2B44]">
          <div className="flex items-center gap-2">
            <Bookmark className="w-4 h-4 text-[#E11D48]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isRtl ? 'سجل القطع المحفوظة' : 'Saved Sharjah Plots'}
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {savedPlots.length}
          </span>
        </div>

        <div className="mt-3 flex-1 max-h-[430px] overflow-y-auto space-y-2">
          {savedPlots.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
              <p>{isRtl ? 'لا توجد قطع محفوظة في السجل بعد.' : 'No saved Sharjah plots yet.'}</p>
              <p className="text-[11px] opacity-80">
                {isRtl
                  ? 'ابحث عن قطعة أو ضاحية ثم اضغط "حفظ ومزامنة مع المشروع".'
                  : 'Resolve a plot and click Save & Sync.'}
              </p>
            </div>
          ) : (
            savedPlots.map((plot) => {
              const isSelected = selectedSavedPlotId === plot.id;
              return (
                <div
                  key={plot.id}
                  onClick={() => handleLoadSaved(plot)}
                  className={`p-3 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/25'
                      : 'border-slate-200 dark:border-[#1E2B44] hover:border-[#E11D48]/70 bg-slate-50/60 dark:bg-[#0B1220]'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-slate-100">
                      <span className="font-mono">#{plot.plotNumber}</span>
                      <span className="text-slate-400">·</span>
                      <span className="truncate">{plot.community}</span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {plot.municipality} · {plot.classification}
                    </div>
                    <div className="text-[11px] font-mono tabular-nums text-cyan-700 dark:text-cyan-400">
                      {plot.lat.toFixed(5)}, {plot.lng.toFixed(5)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteSavedPlot(plot.id);
                    }}
                    title={isRtl ? 'حذف السجل' : 'Delete plot'}
                    className="p-1.5 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
