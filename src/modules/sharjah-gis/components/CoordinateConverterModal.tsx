import React, { useState } from 'react';
import { ArrowLeftRight, Copy, Check, X } from 'lucide-react';
import { latLngToUTM, utmToLatLng, toDMS } from '../../../utils/coordinateConversion';

interface CoordinateConverterModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
  initialLat?: number;
  initialLng?: number;
}

export const CoordinateConverterModal: React.FC<CoordinateConverterModalProps> = ({
  isOpen,
  onClose,
  language,
  initialLat = 25.270531,
  initialLng = 55.692387,
}) => {
  const isAr = language === 'ar';
  const [latInput, setLatInput] = useState(String(initialLat));
  const [lngInput, setLngInput] = useState(String(initialLng));
  const initialUtm = latLngToUTM(initialLat, initialLng);
  const [eastingInput, setEastingInput] = useState(initialUtm.easting.toFixed(2));
  const [northingInput, setNorthingInput] = useState(initialUtm.northing.toFixed(2));
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const parsedLat = Number(latInput);
  const parsedLng = Number(lngInput);
  const dmsLat = Number.isFinite(parsedLat) ? toDMS(parsedLat, true) : '—';
  const dmsLng = Number.isFinite(parsedLng) ? toDMS(parsedLng, false) : '—';

  const handleConvertToUtm = () => {
    setErrorMsg(null);
    const lat = Number(latInput);
    const lng = Number(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 20 || lat > 30 || lng < 50 || lng > 60) {
      setErrorMsg(
        isAr
          ? 'يرجى إدخال إحداثيات WGS84 صالحة ضمن نطاق الإمارات.'
          : 'Enter valid WGS84 coordinates within UAE bounds.'
      );
      return;
    }
    const utm = latLngToUTM(lat, lng);
    setEastingInput(utm.easting.toFixed(2));
    setNorthingInput(utm.northing.toFixed(2));
  };

  const handleConvertToWgs = () => {
    setErrorMsg(null);
    const e = Number(eastingInput);
    const n = Number(northingInput);
    if (!Number.isFinite(e) || !Number.isFinite(n)) {
      setErrorMsg(
        isAr ? 'يرجى إدخال قيم Easting / Northing رقمية صالحة.' : 'Enter valid numeric Easting/Northing values.'
      );
      return;
    }
    const wgs = utmToLatLng(e, n, 40, true);
    setLatInput(wgs.lat.toFixed(6));
    setLngInput(wgs.lng.toFixed(6));
  };

  const copyValue = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914]">
          <div className="flex items-center gap-2 font-bold text-sm">
            <ArrowLeftRight className="w-4 h-4 text-[#22D3EE]" />
            <span>{isAr ? 'محوّل الإحداثيات WGS84 ↔ UTM Zone 40N' : 'Coordinate Converter WGS84 ↔ UTM 40N'}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-8 w-8 rounded-lg border border-slate-200 dark:border-[#1E2E4A] flex items-center justify-center hover:text-[#F43F5E] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {errorMsg && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-[#E11D48] dark:text-[#F43F5E] font-medium">
              {errorMsg}
            </div>
          )}

          {/* WGS84 Block */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#040914] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#0891B2] dark:text-[#22D3EE]">WGS84 (EPSG:4326)</span>
              <button
                type="button"
                onClick={() => void copyValue('wgs', `${latInput}, ${lngInput}`)}
                className="text-[11px] inline-flex items-center gap-1 text-slate-500 hover:text-white cursor-pointer"
              >
                {copiedKey === 'wgs' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">Latitude</span>
                <input
                  type="text"
                  dir="ltr"
                  value={latInput}
                  onChange={(e) => setLatInput(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] font-mono text-xs focus:outline-none focus:border-[#22D3EE]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">Longitude</span>
                <input
                  type="text"
                  dir="ltr"
                  value={lngInput}
                  onChange={(e) => setLngInput(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] font-mono text-xs focus:outline-none focus:border-[#22D3EE]"
                />
              </label>
            </div>
            <div
              dir="ltr"
              className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-white/70 dark:bg-[#0A1324] px-2.5 py-1.5 font-mono text-[10px] text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2"
            >
              <span className="text-slate-400">DMS:</span>
              <span>{dmsLat} · {dmsLng}</span>
            </div>
            <button
              type="button"
              onClick={handleConvertToUtm}
              className="w-full h-8.5 rounded-lg bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white font-bold text-xs hover:opacity-95 transition-opacity cursor-pointer"
            >
              {isAr ? 'تحويل إلى UTM Zone 40N ↓' : 'Convert to UTM Zone 40N ↓'}
            </button>
          </div>

          {/* UTM 40N Block */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#040914] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-[#E11D48] dark:text-[#F43F5E]">UTM Zone 40N (EPSG:32640)</span>
              <button
                type="button"
                onClick={() => void copyValue('utm', `${eastingInput}, ${northingInput}`)}
                className="text-[11px] inline-flex items-center gap-1 text-slate-500 hover:text-white cursor-pointer"
              >
                {copiedKey === 'utm' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{isAr ? 'نسخ' : 'Copy'}</span>
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">Easting (m)</span>
                <input
                  type="text"
                  dir="ltr"
                  value={eastingInput}
                  onChange={(e) => setEastingInput(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] font-mono text-xs focus:outline-none focus:border-[#F43F5E]"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500">Northing (m)</span>
                <input
                  type="text"
                  dir="ltr"
                  value={northingInput}
                  onChange={(e) => setNorthingInput(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] font-mono text-xs focus:outline-none focus:border-[#F43F5E]"
                />
              </label>
            </div>
            <button
              type="button"
              onClick={handleConvertToWgs}
              className="w-full h-8.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] font-bold text-xs hover:bg-cyan-500/20 transition-colors cursor-pointer"
            >
              {isAr ? 'تحويل إلى WGS84 ↑' : 'Convert to WGS84 ↑'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
