import React, { useRef, useState } from 'react';
import {
  Upload,
  Plus,
  Trash2,
  Download,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Layers,
  RotateCcw,
  RefreshCw,
} from 'lucide-react';
import {
  CornerInputFormat,
  ParsedParcelPolygon,
  buildParcelPolygonFromWgs84,
  exportCornersToCsv,
  exportCornersToGeoJson,
  parseParcelCornersText,
} from '../utils/parcelCornerParser';
import { latLngToUTM } from '../../../utils/coordinateConversion';

interface ParcelCornerImporterProps {
  isRtl: boolean;
  municipality?: string;
  community?: string;
  plotNumber?: string;
  activePolygon: ParsedParcelPolygon | null;
  onApplyPolygon: (polygon: ParsedParcelPolygon | null) => void;
  onSyncPolygonToProject?: (polygon: ParsedParcelPolygon) => Promise<void> | void;
  hasActiveProject?: boolean;
  readOnly?: boolean;
}

function downloadTextFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const ParcelCornerImporter: React.FC<ParcelCornerImporterProps> = ({
  isRtl,
  municipality,
  community,
  plotNumber,
  activePolygon,
  onApplyPolygon,
  onSyncPolygonToProject,
  hasActiveProject = false,
  readOnly = false,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawText, setRawText] = useState('');
  const [formatMode, setFormatMode] = useState<CornerInputFormat>('auto');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleParseText = (textOverride?: string) => {
    setErrorMsg(null);
    setFeedback(null);
    const input = textOverride ?? rawText;
    const res = parseParcelCornersText(input, formatMode, municipality);
    if (!res.ok || !res.polygon) {
      setErrorMsg(isRtl ? res.errorAr || 'تعذر قراءة الإحداثيات.' : res.errorEn || 'Failed to parse coordinates.');
      setWarnings([]);
      return;
    }
    setWarnings(isRtl ? res.warningsAr : res.warningsEn);
    onApplyPolygon(res.polygon);
    setFeedback(
      isRtl
        ? `تم تحليل ${res.polygon.corners.length} زوايا بنجاح (${res.polygon.areaSqM.toLocaleString()} م² / ${res.polygon.perimeterM.toLocaleString()} م محيط).`
        : `Parsed ${res.polygon.corners.length} corners (${res.polygon.areaSqM.toLocaleString()} m² / ${res.polygon.perimeterM.toLocaleString()} m perimeter).`
    );
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      setRawText(text);
      handleParseText(text);
    } catch {
      setErrorMsg(isRtl ? 'تعذر قراءة الملف المحدد.' : 'Could not read selected file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCornerEdit = (idx: number, field: 'label' | 'lat' | 'lng', value: string) => {
    if (!activePolygon) return;
    const nextPoints = activePolygon.corners.map((c, i) => {
      if (i !== idx) return { label: c.label, lat: c.lat, lng: c.lng };
      if (field === 'label') return { label: value, lat: c.lat, lng: c.lng };
      const num = Number(value);
      return {
        label: c.label,
        lat: field === 'lat' && Number.isFinite(num) ? num : c.lat,
        lng: field === 'lng' && Number.isFinite(num) ? num : c.lng,
      };
    });
    const rebuilt = buildParcelPolygonFromWgs84(nextPoints, 'manual', municipality);
    if (rebuilt.ok && rebuilt.polygon) {
      setWarnings(isRtl ? rebuilt.warningsAr : rebuilt.warningsEn);
      onApplyPolygon(rebuilt.polygon);
    }
  };

  const handleAddCorner = () => {
    if (readOnly) return;
    const baseCorners = activePolygon?.corners || [];
    const last = baseCorners[baseCorners.length - 1];
    const seedLat = last ? last.lat + 0.00018 : 25.270531;
    const seedLng = last ? last.lng + 0.00018 : 55.692387;
    const nextPoints = [
      ...baseCorners.map((c) => ({ label: c.label, lat: c.lat, lng: c.lng })),
      { label: `P${baseCorners.length + 1}`, lat: Number(seedLat.toFixed(7)), lng: Number(seedLng.toFixed(7)) },
    ];
    if (nextPoints.length < 3) {
      const utm = latLngToUTM(seedLat, seedLng);
      setRawText((prev) => `${prev ? prev + '\n' : ''}P${baseCorners.length + 1},${utm.easting.toFixed(2)},${utm.northing.toFixed(2)}`);
      return;
    }
    const rebuilt = buildParcelPolygonFromWgs84(nextPoints, 'manual', municipality);
    if (rebuilt.ok && rebuilt.polygon) {
      onApplyPolygon(rebuilt.polygon);
    }
  };

  const handleRemoveCorner = (idx: number) => {
    if (!activePolygon || readOnly) return;
    const nextPoints = activePolygon.corners
      .filter((_, i) => i !== idx)
      .map((c) => ({ label: c.label, lat: c.lat, lng: c.lng }));
    if (nextPoints.length < 3) {
      onApplyPolygon(null);
      setFeedback(isRtl ? 'تم مسح المضلع لوجود أقل من 3 نقاط.' : 'Cleared polygon (< 3 corners).');
      return;
    }
    const rebuilt = buildParcelPolygonFromWgs84(nextPoints, 'manual', municipality);
    if (rebuilt.ok && rebuilt.polygon) {
      onApplyPolygon(rebuilt.polygon);
    }
  };

  const handleSyncProject = async () => {
    if (!activePolygon || !onSyncPolygonToProject || readOnly) return;
    setIsSyncing(true);
    try {
      await onSyncPolygonToProject(activePolygon);
      setFeedback(
        isRtl
          ? 'تم حفظ حدود القطعة الحقيقية (WGS84 + UTM 40N + المساحة) داخل المشروع بنجاح.'
          : 'Synced real parcel corners & area to active project.'
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const safePlot = (plotNumber || 'parcel').replace(/[^\w\-]/g, '_');

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] p-4 sm:p-5 space-y-4 text-xs shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-0.5">
          <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
            <span>
              {isRtl
                ? 'استيراد ولصق إحداثيات زوايا القطعة (CSV / GeoJSON / KML)'
                : 'Import / Paste Real Parcel Corners (CSV / GeoJSON / KML)'}
            </span>
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {isRtl
              ? 'ارفع ملف كروكي رقمي أو الصق زوايا الأرض بنظام WGS84 أو UTM Zone 40N لرسم الحدود الحقيقية على الخريطة والتوأم 3D وحساب المساحة الدقيقة.'
              : 'Upload a survey file or paste WGS84 / UTM 40N corners to render the exact parcel on the map & 3D Twin.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.txt,.geojson,.json,.kml"
            onChange={(e) => void handleFileUpload(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={readOnly}
            onClick={() => fileRef.current?.click()}
            className="h-8.5 px-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] hover:bg-cyan-500/20 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isRtl ? 'رفع ملف (CSV / GeoJSON / KML)' : 'Upload File'}</span>
          </button>

          {activePolygon && (
            <>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `Sharjah_Plot_${safePlot}.geojson`,
                    exportCornersToGeoJson(activePolygon, { plotNumber, municipality, community }),
                    'application/geo+json'
                  )
                }
                className="h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] text-slate-700 dark:text-slate-200 hover:border-[#22D3EE] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>GeoJSON</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    `Sharjah_Plot_${safePlot}_corners.csv`,
                    exportCornersToCsv(activePolygon),
                    'text/csv'
                  )
                }
                className="h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] text-slate-700 dark:text-slate-200 hover:border-[#22D3EE] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>CSV</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Paste Box */}
      {!readOnly && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'auto', labelAr: 'كشف تلقائي', labelEn: 'Auto' },
                  { id: 'utm40n', labelAr: 'UTM 40N (E, N)', labelEn: 'UTM 40N (E, N)' },
                  { id: 'wgs84_lat_lng', labelAr: 'WGS84 (Lat, Lng)', labelEn: 'WGS84 (Lat, Lng)' },
                  { id: 'wgs84_lng_lat', labelAr: 'WGS84 (Lng, Lat)', labelEn: 'WGS84 (Lng, Lat)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFormatMode(opt.id)}
                  className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                    formatMode === opt.id
                      ? 'border-[#F43F5E] bg-rose-500/15 text-[#E11D48] dark:text-[#F43F5E]'
                      : 'border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {isRtl ? opt.labelAr : opt.labelEn}
                </button>
              ))}
            </div>

            {activePolygon && (
              <button
                type="button"
                onClick={() => {
                  onApplyPolygon(null);
                  setRawText('');
                  setWarnings([]);
                  setFeedback(null);
                }}
                className="text-[11px] text-slate-500 hover:text-[#F43F5E] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{isRtl ? 'مسح المضلع' : 'Clear'}</span>
              </button>
            )}
          </div>

          <textarea
            dir="ltr"
            rows={4}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={
              'P1, 368315.00, 2795560.00\nP2, 368348.00, 2795560.00\nP3, 368348.00, 2795530.00\nP4, 368315.00, 2795530.00\n-- or paste GeoJSON / KML / WGS84 Lat,Lng --'
            }
            className="w-full rounded-xl border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-3 font-mono text-[11px] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#22D3EE]"
          />

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleParseText()}
              className="h-9 px-4 rounded-xl bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 text-white font-bold inline-flex items-center gap-1.5 shadow-sm shadow-rose-500/25 cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>{isRtl ? 'رسم على الخريطة والتوأم 3D' : 'Plot on Map & 3D Twin'}</span>
            </button>

            {activePolygon && onSyncPolygonToProject && (
              <button
                type="button"
                disabled={isSyncing || !hasActiveProject}
                onClick={() => void handleSyncProject()}
                className="h-9 px-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] hover:bg-cyan-500/20 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isRtl
                    ? hasActiveProject
                      ? 'اعتماد ومزامنة الحدود مع المشروع'
                      : 'اختر مشروعاً لمزامنة الحدود'
                    : hasActiveProject
                    ? 'Sync Parcel to Project'
                    : 'Select Project to Sync'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-[#E11D48] dark:text-[#F43F5E] flex items-center gap-2 font-medium">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {warnings.map((w, i) => (
        <div
          key={i}
          className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-amber-800 dark:text-amber-300 flex items-center gap-2 text-[11px]"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{w}</span>
        </div>
      ))}

      {feedback && (
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-emerald-800 dark:text-emerald-300 flex items-center gap-2 text-[11px] font-semibold">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Parsed Parcel Summary + Editable Corner Table */}
      {activePolygon && (
        <div className="space-y-3 pt-1">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-[11px]">
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-2.5">
              <span className="text-slate-500 block text-[10px]">{isRtl ? 'عدد الزوايا' : 'Corners'}</span>
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                {activePolygon.corners.length}
              </span>
            </div>
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2.5">
              <span className="text-[#E11D48] dark:text-[#F43F5E] block text-[10px]">
                {isRtl ? 'المساحة الحقيقية (م²)' : 'Area (m²)'}
              </span>
              <span className="font-mono font-extrabold text-sm text-[#E11D48] dark:text-[#F43F5E]">
                {activePolygon.areaSqM.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-2.5">
              <span className="text-[#0891B2] dark:text-[#22D3EE] block text-[10px]">
                {isRtl ? 'المساحة (قدم²)' : 'Area (ft²)'}
              </span>
              <span className="font-mono font-extrabold text-sm text-[#0891B2] dark:text-[#22D3EE]">
                {activePolygon.areaSqFt.toLocaleString('en-US', { maximumFractionDigits: 1 })}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-2.5">
              <span className="text-slate-500 block text-[10px]">{isRtl ? 'المحيط (م)' : 'Perimeter (m)'}</span>
              <span className="font-mono font-extrabold text-sm text-slate-900 dark:text-white">
                {activePolygon.perimeterM.toLocaleString('en-US', { maximumFractionDigits: 2 })}
              </span>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-2.5">
              <span className="text-slate-500 block text-[10px]">{isRtl ? 'الأبعاد (طول×عرض)' : 'Bounds (L×W)'}</span>
              <span className="font-mono font-bold text-slate-900 dark:text-white">
                {activePolygon.boundingLengthM.toFixed(1)}×{activePolygon.boundingWidthM.toFixed(1)}m
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] overflow-x-auto">
            <table className="w-full text-[11px] font-mono">
              <thead className="bg-slate-100 dark:bg-[#040914] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E2E4A]">
                <tr>
                  <th className="py-2 px-2.5 text-start font-sans">{isRtl ? 'الزاوية' : 'Pt'}</th>
                  <th className="py-2 px-2.5 text-start">Lat (WGS84)</th>
                  <th className="py-2 px-2.5 text-start">Lng (WGS84)</th>
                  <th className="py-2 px-2.5 text-start">Easting (40N)</th>
                  <th className="py-2 px-2.5 text-start">Northing (40N)</th>
                  <th className="py-2 px-2.5 text-start font-sans">{isRtl ? 'الضلع التالي' : 'Edge'}</th>
                  {!readOnly && <th className="py-2 px-2 text-center w-9" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E4A]">
                {activePolygon.corners.map((c, idx) => (
                  <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-[#040914]/50">
                    <td className="py-1.5 px-2.5 font-bold text-[#0891B2] dark:text-[#22D3EE]">
                      {c.label}
                    </td>
                    <td className="py-1.5 px-2.5">
                      {readOnly ? (
                        c.lat.toFixed(6)
                      ) : (
                        <input
                          type="number"
                          step="0.000001"
                          value={c.lat}
                          onChange={(e) => handleCornerEdit(idx, 'lat', e.target.value)}
                          className="w-24 bg-transparent border border-slate-200 dark:border-[#1E2E4A] rounded px-1.5 py-0.5 focus:outline-none focus:border-[#22D3EE]"
                        />
                      )}
                    </td>
                    <td className="py-1.5 px-2.5">
                      {readOnly ? (
                        c.lng.toFixed(6)
                      ) : (
                        <input
                          type="number"
                          step="0.000001"
                          value={c.lng}
                          onChange={(e) => handleCornerEdit(idx, 'lng', e.target.value)}
                          className="w-24 bg-transparent border border-slate-200 dark:border-[#1E2E4A] rounded px-1.5 py-0.5 focus:outline-none focus:border-[#22D3EE]"
                        />
                      )}
                    </td>
                    <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-300">{c.easting.toFixed(2)}</td>
                    <td className="py-1.5 px-2.5 text-slate-600 dark:text-slate-300">{c.northing.toFixed(2)}</td>
                    <td className="py-1.5 px-2.5 text-[#E11D48] dark:text-[#F43F5E] font-bold">
                      {c.edgeLengthToNextM.toFixed(2)}m
                    </td>
                    {!readOnly && (
                      <td className="py-1.5 px-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleRemoveCorner(idx)}
                          className="text-slate-400 hover:text-[#F43F5E] cursor-pointer"
                          title={isRtl ? 'حذف الزاوية' : 'Remove corner'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {!readOnly && (
            <button
              type="button"
              onClick={handleAddCorner}
              className="h-8 px-3 rounded-lg border border-dashed border-slate-300 dark:border-[#1E2E4A] text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:border-[#22D3EE] hover:text-[#22D3EE] inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isRtl ? 'إضافة زاوية جديدة' : 'Add Corner Point'}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};
