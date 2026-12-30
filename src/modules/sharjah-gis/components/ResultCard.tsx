import React, { useState } from 'react';
import { FileDown, MapPin, ShieldAlert, CheckCircle2, Compass } from 'lucide-react';
import { useSharjahGisStore } from '../store/useAppStore';
import { exportResultCardToPdf } from '../services/pdfExport';
import { Project } from '../../../types';

interface ResultCardProps {
  isRtl: boolean;
  project: Project | null;
}

export const ResultCard: React.FC<ResultCardProps> = ({ isRtl, project }) => {
  const { activeResolution, savedPlots, selectedSavedPlotId } = useSharjahGisStore();
  const [isExporting, setIsExporting] = useState(false);

  const selectedSaved = savedPlots.find((p) => p.id === selectedSavedPlotId);

  const handleExportPdf = async () => {
    if (!activeResolution) return;
    setIsExporting(true);
    const filename = `Sharjah_Cadastral_Statement_${activeResolution.normalizedPlotNumber || 'Plot'}.pdf`;
    await exportResultCardToPdf('sharjah-cadastral-result-card', filename);
    setIsExporting(false);
  };

  if (!activeResolution) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] p-10 text-center text-xs text-slate-500 dark:text-slate-400">
        {isRtl ? 'نفّذ استعلاماً مساحياً لعرض البيان المساحي المطبوع.' : 'Run a plot search to view the printable statement.'}
      </div>
    );
  }

  const hasCoords = activeResolution.lat !== null && activeResolution.lng !== null;
  const googleMapsHref = hasCoords
    ? `https://www.google.com/maps/search/?api=1&query=${activeResolution.lat},${activeResolution.lng}`
    : undefined;
  const appleMapsHref = hasCoords
    ? `https://maps.apple.com/?ll=${activeResolution.lat},${activeResolution.lng}&q=${encodeURIComponent(
        `Plot ${activeResolution.plotNumber}`
      )}`
    : undefined;

  return (
    <div className="space-y-4">
      {/* Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] px-4 py-3">
        <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
          {isRtl ? 'البيان المساحي المطبوع (معاينة الطباعة و PDF)' : 'Printable Cadastral Statement (A4 PDF)'}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {googleMapsHref && (
            <a
              href={googleMapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243452] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-emerald-500 transition-colors"
            >
              <Compass className="w-3.5 h-3.5 text-emerald-500" />
              <span>Google Maps</span>
            </a>
          )}
          {appleMapsHref && (
            <a
              href={appleMapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#243452] text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-500 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5 text-cyan-500" />
              <span>Apple Maps</span>
            </a>
          )}
          <button
            type="button"
            disabled={!hasCoords || isExporting}
            onClick={handleExportPdf}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-45 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {isExporting
                ? isRtl
                  ? 'جاري إعداد PDF...'
                  : 'Exporting PDF...'
                : isRtl
                ? 'تصدير بيان مساحي PDF'
                : 'Export PDF Statement'}
            </span>
          </button>
        </div>
      </div>

      {/* Printable A4 Card */}
      <div
        id="sharjah-cadastral-result-card"
        dir={isRtl ? 'rtl' : 'ltr'}
        className="bunyan-pdf-export-root rounded-xl border border-slate-300 bg-white text-slate-900 p-6 sm:p-8 space-y-6 shadow-sm"
      >
        {/* Official Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-[#040914]">
          <div>
            <div className="text-xs font-bold text-[#E11D48]">
              {isRtl ? 'منصة البنيان · نظام إحداثيات إمارة الشارقة' : 'AL BUNYAN · SHARJAH GIS STATEMENT'}
            </div>
            <h2 className="text-xl font-extrabold text-[#040914] mt-1">
              {isRtl ? 'بيان استعلام مساحي لقطعة أرض' : 'Land Parcel Cadastral Coordinate Statement'}
            </h2>
          </div>
          <div className="text-end text-xs font-mono tabular-nums text-slate-600">
            <div>{new Date().toLocaleDateString()}</div>
            <div>EPSG:4326 / EPSG:32640 (UTM 40N)</div>
          </div>
        </div>

        {/* Classification Banner */}
        <div
          className={`p-3.5 rounded-lg border text-xs flex items-start gap-2.5 ${
            activeResolution.classification === 'cadastral_plot'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : activeResolution.classification === 'community_centroid'
              ? 'border-amber-300 bg-amber-50 text-amber-900'
              : 'border-rose-300 bg-rose-50 text-rose-900'
          }`}
        >
          {activeResolution.classification === 'cadastral_plot' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="space-y-0.5">
            <div className="font-bold">
              {activeResolution.classification === 'cadastral_plot'
                ? isRtl
                  ? 'التصنيف: مرجع قطعة أرض مسجل (Cadastral Plot Reference)'
                  : 'Classification: Registered Plot Reference'
                : activeResolution.classification === 'community_centroid'
                ? isRtl
                  ? 'التصنيف: مركز ضاحية استرشادي فقط (Community Centroid — لا يمثل حدود قطعة الأرض)'
                  : 'Classification: Indicative Community Centroid Only'
                : isRtl
                ? 'التصنيف: تعذر تحديد الإحداثيات (search_failure)'
                : 'Classification: Search Failure'}
            </div>
            <div>{activeResolution.verificationStatus}</div>
          </div>
        </div>

        {/* Core Metadata Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
            <div className="text-slate-500">{isRtl ? 'البلدية' : 'Municipality'}</div>
            <div className="font-bold mt-1">{activeResolution.municipality}</div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
            <div className="text-slate-500">{isRtl ? 'الضاحية / المنطقة' : 'Community'}</div>
            <div className="font-bold mt-1">{activeResolution.community}</div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
            <div className="text-slate-500">{isRtl ? 'رقم القطعة' : 'Plot Number'}</div>
            <div className="font-bold font-mono tabular-nums mt-1">
              {activeResolution.plotNumber || '—'}
            </div>
          </div>
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50">
            <div className="text-slate-500">{isRtl ? 'المشروع المرتبط' : 'Linked Project'}</div>
            <div className="font-bold mt-1 truncate">{project?.code || '—'}</div>
          </div>
        </div>

        {/* Coordinate Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse border border-slate-300">
            <thead>
              <tr className="bg-[#040914] text-white">
                <th className="p-2.5 text-start border border-slate-300">
                  {isRtl ? 'نظام الإحداثيات' : 'Coordinate System'}
                </th>
                <th className="p-2.5 text-start border border-slate-300">
                  {isRtl ? 'القيمة الأولى' : 'Lat / Easting'}
                </th>
                <th className="p-2.5 text-start border border-slate-300">
                  {isRtl ? 'القيمة الثانية' : 'Lng / Northing'}
                </th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums">
              <tr>
                <td className="p-2.5 border border-slate-300 font-sans font-semibold">
                  WGS 84 (EPSG:4326)
                </td>
                <td className="p-2.5 border border-slate-300">
                  {hasCoords ? `${activeResolution.lat!.toFixed(6)}° N` : '—'}
                </td>
                <td className="p-2.5 border border-slate-300">
                  {hasCoords ? `${activeResolution.lng!.toFixed(6)}° E` : '—'}
                </td>
              </tr>
              <tr>
                <td className="p-2.5 border border-slate-300 font-sans font-semibold">
                  UTM Zone 40N (EPSG:32640)
                </td>
                <td className="p-2.5 border border-slate-300">
                  {activeResolution.easting ? `E ${activeResolution.easting.toLocaleString()} m` : '—'}
                </td>
                <td className="p-2.5 border border-slate-300">
                  {activeResolution.northing ? `N ${activeResolution.northing.toLocaleString()} m` : '—'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* Zoning & Setbacks */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-3.5 rounded-lg border border-slate-200 space-y-1.5">
            <div className="font-bold text-[#040914]">
              {isRtl ? 'الاستعمال التخطيطي والارتدادات الاسترشادية' : 'Indicative Zoning & Setbacks'}
            </div>
            <div>{isRtl ? activeResolution.zoningLabelAr : activeResolution.zoningLabelEn}</div>
            <div className="font-mono tabular-nums text-slate-700 pt-1">
              {isRtl ? 'أمامي' : 'Front'}: {activeResolution.setbacks.front}m ·{' '}
              {isRtl ? 'خلفي' : 'Rear'}: {activeResolution.setbacks.rear}m ·{' '}
              {isRtl ? 'أيسر' : 'Left'}: {activeResolution.setbacks.sideLeft}m ·{' '}
              {isRtl ? 'أيمن' : 'Right'}: {activeResolution.setbacks.sideRight}m
            </div>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 space-y-1.5">
            <div className="font-bold text-[#040914]">
              {isRtl ? 'بيانات المالك والمساحة والسند' : 'Owner & Area Details'}
            </div>
            <div>
              {isRtl ? 'المالك:' : 'Owner:'} {selectedSaved?.ownerName || project?.ownerName || '—'}
            </div>
            <div className="font-mono tabular-nums">
              {isRtl ? 'المساحة:' : 'Area:'}{' '}
              {selectedSaved?.landAreaSqFt || project?.gisData?.plotAreaSqFt || '—'} ft² /{' '}
              {selectedSaved?.landAreaSqM || project?.gisData?.plotAreaSqM || '—'} m²
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500 flex flex-wrap items-center justify-between gap-2">
          <span>{isRtl ? activeResolution.boundaryNoticeAr : activeResolution.boundaryNoticeEn}</span>
          <span>SDTPS / Sharjah Cadastral Verification Pending Official Survey</span>
        </div>
      </div>
    </div>
  );
};
