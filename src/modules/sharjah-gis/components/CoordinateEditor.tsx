import React, { useEffect, useState } from 'react';
import { Edit3, RotateCcw, History, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useSharjahGisStore } from '../store/useAppStore';
import { MunicipalityRefId } from '../types';
import {
  isValidSharjahCoord,
  utm40NToWgs84,
  wgs84ToUtm40N,
} from '../utils/coordinateConversion';

interface CoordinateEditorProps {
  isRtl: boolean;
}

export const CoordinateEditor: React.FC<CoordinateEditorProps> = ({ isRtl }) => {
  const {
    savedPlots,
    municipalityRefs,
    changeLogs,
    updatePlotCoordinates,
    updateMunicipalityReference,
    revertCoordinateChange,
  } = useSharjahGisStore();

  const [targetType, setTargetType] = useState<'plot' | 'municipality'>(
    savedPlots.length > 0 ? 'plot' : 'municipality'
  );
  const [selectedPlotId, setSelectedPlotId] = useState<string>(savedPlots[0]?.id || '');
  const [selectedMunId, setSelectedMunId] = useState<MunicipalityRefId>('mun_al_madam');

  const [latInput, setLatInput] = useState('24.9715242');
  const [lngInput, setLngInput] = useState('55.7778011');
  const [eastingInput, setEastingInput] = useState('');
  const [northingInput, setNorthingInput] = useState('');
  const [reason, setReason] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  useEffect(() => {
    if (targetType === 'plot') {
      const plot = savedPlots.find((p) => p.id === selectedPlotId) || savedPlots[0];
      if (plot) {
        if (plot.id !== selectedPlotId) setSelectedPlotId(plot.id);
        setLatInput(plot.lat.toFixed(6));
        setLngInput(plot.lng.toFixed(6));
        const utm = wgs84ToUtm40N(plot.lat, plot.lng);
        setEastingInput(utm ? String(utm.easting) : '');
        setNorthingInput(utm ? String(utm.northing) : '');
      }
    } else {
      const mun = municipalityRefs.find((r) => r.id === selectedMunId) || municipalityRefs[0];
      if (mun) {
        setLatInput(mun.latitude.toFixed(6));
        setLngInput(mun.longitude.toFixed(6));
        const utm = wgs84ToUtm40N(mun.latitude, mun.longitude);
        setEastingInput(utm ? String(utm.easting) : '');
        setNorthingInput(utm ? String(utm.northing) : '');
      }
    }
  }, [targetType, selectedPlotId, selectedMunId, savedPlots, municipalityRefs]);

  const handleWgsChange = (nextLatStr: string, nextLngStr: string) => {
    setLatInput(nextLatStr);
    setLngInput(nextLngStr);
    const lat = Number(nextLatStr);
    const lng = Number(nextLngStr);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const utm = wgs84ToUtm40N(lat, lng);
      if (utm) {
        setEastingInput(String(utm.easting));
        setNorthingInput(String(utm.northing));
      }
    }
  };

  const handleUtmChange = (nextEastStr: string, nextNorthStr: string) => {
    setEastingInput(nextEastStr);
    setNorthingInput(nextNorthStr);
    const e = Number(nextEastStr);
    const n = Number(nextNorthStr);
    if (Number.isFinite(e) && Number.isFinite(n)) {
      const wgs = utm40NToWgs84(e, n);
      if (wgs) {
        setLatInput(wgs.lat.toFixed(6));
        setLngInput(wgs.lng.toFixed(6));
      }
    }
  };

  const handleApplyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!isValidSharjahCoord(lat, lng)) {
      setFeedback({
        type: 'err',
        msg: isRtl
          ? 'الإحداثيات مرفوضة: يجب أن تقع ضمن نطاق الشارقة (Lat 22.0..26.5, Lng 51.0..57.0).'
          : 'Coordinates rejected: must lie within Sharjah bounds (Lat 22.0..26.5, Lng 51.0..57.0).',
      });
      return;
    }
    if (!reason.trim()) {
      setFeedback({
        type: 'err',
        msg: isRtl
          ? 'يرجى كتابة سبب التعديل لتسجيله في سجل التدقيق غير القابل للتعديل.'
          : 'Edit reason is required for the immutable audit log.',
      });
      return;
    }

    if (targetType === 'plot') {
      if (!selectedPlotId) {
        setFeedback({
          type: 'err',
          msg: isRtl ? 'لا توجد قطعة محفوظة محددة.' : 'No saved plot selected.',
        });
        return;
      }
      const res = await updatePlotCoordinates({
        plotId: selectedPlotId,
        lat,
        lng,
        reason,
      });
      if (res) {
        setReason('');
        setFeedback({
          type: 'ok',
          msg: isRtl
            ? `تم تحديث إحداثيات القطعة #${res.plotNumber} وتوثيقها في سجل التغييرات.`
            : `Updated plot #${res.plotNumber} coordinates and recorded audit log.`,
        });
      }
    } else {
      const res = await updateMunicipalityReference({
        refId: selectedMunId,
        lat,
        lng,
        reason,
      });
      if (res) {
        setReason('');
        setFeedback({
          type: 'ok',
          msg: isRtl
            ? `تم تحديث مرجع ${res.nameAr || res.canonicalMunicipality} وتوثيقه.`
            : `Updated ${res.nameEn || res.canonicalMunicipality} reference point.`,
        });
      }
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
      {/* Coordinate Editor Form */}
      <div className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1E2B44]">
          <div className="flex items-center gap-2">
            <Edit3 className="w-4 h-4 text-[#E11D48]" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isRtl ? 'محرر الإحداثيات الثنائي (WGS84 ↔ UTM)' : 'Coordinate Editor (WGS84 ↔ UTM 40N)'}
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-[#243452]">
          <button
            type="button"
            onClick={() => setTargetType('plot')}
            className={`flex-1 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              targetType === 'plot'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isRtl ? `قطع الأراضي (${savedPlots.length})` : `Saved Plots (${savedPlots.length})`}
          </button>
          <button
            type="button"
            onClick={() => setTargetType('municipality')}
            className={`flex-1 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
              targetType === 'municipality'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {isRtl ? 'مقار البلديات (9)' : 'Municipalities (9)'}
          </button>
        </div>

        <form onSubmit={handleApplyEdit} className="space-y-4">
          {targetType === 'plot' ? (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isRtl ? 'اختر قطعة أرض محفوظة' : 'Select Saved Plot'}
              </label>
              <select
                value={selectedPlotId}
                onChange={(e) => setSelectedPlotId(e.target.value)}
                disabled={savedPlots.length === 0}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-slate-100"
              >
                {savedPlots.length === 0 ? (
                  <option value="">
                    {isRtl ? 'احفظ قطعة أرض أولاً من تبويب البحث' : 'Save a plot first'}
                  </option>
                ) : (
                  savedPlots.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.plotNumber} · {p.community} ({p.municipality})
                    </option>
                  ))
                )}
              </select>
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isRtl ? 'اختر مبنى بلدية في الشارقة' : 'Select Municipality HQ'}
              </label>
              <select
                value={selectedMunId}
                onChange={(e) => setSelectedMunId(e.target.value as MunicipalityRefId)}
                className="w-full h-10 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-slate-100"
              >
                {municipalityRefs.map((r) => (
                  <option key={r.id} value={r.id}>
                    {isRtl ? r.nameAr : r.nameEn}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                WGS84 Latitude (°N)
              </label>
              <input
                type="number"
                step="0.000001"
                value={latInput}
                onChange={(e) => handleWgsChange(e.target.value, lngInput)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                WGS84 Longitude (°E)
              </label>
              <input
                type="number"
                step="0.000001"
                value={lngInput}
                onChange={(e) => handleWgsChange(latInput, e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                UTM Zone 40N Easting (m)
              </label>
              <input
                type="number"
                step="0.01"
                value={eastingInput}
                onChange={(e) => handleUtmChange(e.target.value, northingInput)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono tabular-nums text-cyan-700 dark:text-cyan-300"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
                UTM Zone 40N Northing (m)
              </label>
              <input
                type="number"
                step="0.01"
                value={northingInput}
                onChange={(e) => handleUtmChange(eastingInput, e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-2.5 text-xs font-mono tabular-nums text-cyan-700 dark:text-cyan-300"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {isRtl ? 'سبب التعديل المساحي (إلزامي للتدقيق)' : 'Audit Reason (Required)'}
            </label>
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={
                isRtl
                  ? 'مثال: مطابقة إحداثيات الكروكي المعتمد من دائرة التخطيط...'
                  : 'e.g. Aligned with official SDTPS survey croquis...'
              }
              className="w-full h-9 rounded-lg border border-slate-300 dark:border-[#263654] bg-white dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={targetType === 'plot' && savedPlots.length === 0}
            className="w-full h-10 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-45 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            {isRtl ? 'اعتماد التعديل وتسجيل الأثر' : 'Commit Coordinate Update'}
          </button>
        </form>

        {feedback && (
          <div
            className={`flex items-center gap-2 p-3 rounded-lg border text-xs ${
              feedback.type === 'ok'
                ? 'border-emerald-300 dark:border-emerald-700/60 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200'
                : 'border-rose-300 dark:border-rose-700/60 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200'
            }`}
          >
            {feedback.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.msg}</span>
          </div>
        )}
      </div>

      {/* Immutable Audit Trail Timeline */}
      <div className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] p-5 flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#1E2B44]">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-emerald-500" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              {isRtl ? 'سجل تدقيق تعديلات الإحداثيات (غير قابل للحذف)' : 'Immutable Coordinate Audit Log'}
            </h3>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {changeLogs.length}
          </span>
        </div>

        <div className="mt-3 flex-1 max-h-[420px] overflow-y-auto divide-y divide-slate-100 dark:divide-[#162033]">
          {changeLogs.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 dark:text-slate-400">
              {isRtl
                ? 'لا توجد تعديلات مسجلة بعد. أي تعديل يُحفظ أوتوماتيكياً مع إمكانية التراجع.'
                : 'No coordinate edits logged yet.'}
            </div>
          ) : (
            changeLogs.map((log) => (
              <div key={log.id} className="py-3 flex flex-wrap items-start justify-between gap-3 text-xs">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                    <span>{log.recordLabel || log.recordId}</span>
                    <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                      · {log.actionType.toUpperCase()} · {log.reviewStatus}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300">
                    ({log.previousLat.toFixed(5)}, {log.previousLng.toFixed(5)}) → (
                    {log.newLat.toFixed(5)}, {log.newLng.toFixed(5)})
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {log.reason} · {new Date(log.editedAt).toLocaleString()}
                  </div>
                </div>
                {log.actionType === 'edit' && (
                  <button
                    type="button"
                    onClick={() => revertCoordinateChange(log.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-[#243452] hover:border-amber-500 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>{isRtl ? 'تراجع' : 'Revert'}</span>
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
