import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { latLngToUTM, utmToLatLng, toDMS } from '../utils/coordinateConversion';
import { X, Calculator, Copy, Check, Sparkles, AlertCircle } from 'lucide-react';

interface CoordinateConverterModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CoordinateConverterModal: React.FC<CoordinateConverterModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { language } = useAppStore();
  const isAr = language === 'ar';

  const [mode, setMode] = useState<'wgs_to_utm' | 'utm_to_wgs'>('wgs_to_utm');

  // WGS to UTM inputs
  const [latInput, setLatInput] = useState<string>('25.270531');
  const [lngInput, setLngInput] = useState<string>('55.692387');

  // UTM to WGS inputs
  const [eastingInput, setEastingInput] = useState<string>('368332.23');
  const [northingInput, setNorthingInput] = useState<string>('2795545.27');

  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  // Conversions with strict bounds validation
  let convertedUTM = null;
  let dmsLat = '';
  let dmsLng = '';
  let convertedWGS = null;
  let validationError: string | null = null;

  if (mode === 'wgs_to_utm') {
    const lat = parseFloat(latInput);
    const lng = parseFloat(lngInput);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      validationError = isAr ? 'يرجى إدخال قيم رقمية صالحة لخط العرض والطول.' : 'Please enter valid numeric Latitude and Longitude values.';
    } else if (lat < -90 || lat > 90 || lng < -180 || lng > 180 || (lat === 0 && lng === 0)) {
      validationError = isAr
        ? 'الإحداثيات خارج النطاق الجغرافي الصالح (Latitude بين 90- و90، Longitude بين 180- و180، وغير 0,0).'
        : 'Coordinates out of valid WGS84 range (Lat [-90, 90], Lng [-180, 180], non-zero).';
    } else {
      convertedUTM = latLngToUTM(lat, lng);
      dmsLat = toDMS(lat, true);
      dmsLng = toDMS(lng, false);
    }
  } else {
    const easting = parseFloat(eastingInput);
    const northing = parseFloat(northingInput);
    if (!Number.isFinite(easting) || !Number.isFinite(northing)) {
      validationError = isAr ? 'يرجى إدخال قيم رقمية صالحة لـ Easting و Northing.' : 'Please enter valid numeric Easting and Northing values.';
    } else if (easting < 100000 || easting > 900000 || northing < 0 || northing > 10000000) {
      validationError = isAr
        ? 'قيم UTM 40N خارج النطاق الهندسي الصالح (Easting بين 100,000 و900,000 م، Northing بين 0 و10,000,000 م).'
        : 'UTM 40N coordinates out of valid engineering range (Easting [100k, 900k], Northing [0, 10M]).';
    } else {
      convertedWGS = utmToLatLng(easting, northing, 40, true);
      dmsLat = toDMS(convertedWGS.lat, true);
      dmsLng = toDMS(convertedWGS.lng, false);
    }
  }

  const handleCopy = async (text: string) => {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      } catch (err) {
        console.warn('Clipboard copy failed:', err);
      }
    }
  };

  const handleLoadPlot783 = () => {
    if (mode === 'wgs_to_utm') {
      setLatInput('25.270531');
      setLngInput('55.692387');
    } else {
      setEastingInput('368332.23');
      setNorthingInput('2795545.27');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg bg-white dark:bg-[#10192A] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#002B49] text-[#0D9488] flex items-center justify-center">
              <Calculator className="w-4 h-4 text-[#0D9488] dark:text-[#38BDF8]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isAr ? 'المحول المساحي والجيوديسي' : 'Geodetic Coordinate Transformer'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                WGS84 (EPSG:4326) ↔ UTM Zone 40N (EPSG:32640)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-750 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {/* Mode Switcher Tabs */}
          <div className="grid grid-cols-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setMode('wgs_to_utm')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'wgs_to_utm'
                  ? 'bg-white dark:bg-[#002B49] text-[#002B49] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              WGS84 ➔ UTM 40N
            </button>
            <button
              type="button"
              onClick={() => setMode('utm_to_wgs')}
              className={`py-2 px-3 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                mode === 'utm_to_wgs'
                  ? 'bg-white dark:bg-[#002B49] text-[#002B49] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              UTM 40N ➔ WGS84
            </button>
          </div>

          {/* Quick preset */}
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              {isAr ? 'نموذج جيوديسي جاهز:' : 'Reference preset:'}
            </span>
            <button
              type="button"
              onClick={handleLoadPlot783}
              className="text-[#0D9488] dark:text-[#38BDF8] font-bold hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#D97706]" />
              <span>{isAr ? 'القطعة 783 (المعاشي)' : 'Plot 783 (Al Ma\'ashi)'}</span>
            </button>
          </div>

          {mode === 'wgs_to_utm' ? (
            /* WGS84 to UTM */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'خط العرض (Latitude)' : 'Latitude'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={latInput}
                    onChange={(e) => setLatInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    {isAr ? 'خط الطول (Longitude)' : 'Longitude'}
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={lngInput}
                    onChange={(e) => setLngInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>
              </div>

              {convertedUTM && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#002B49] dark:text-[#38BDF8]">
                    <span>{isAr ? 'النتيجة المساحية (UTM Zone 40N):' : 'Survey Result:'}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                      Zone 40N
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm font-mono">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Easting (X):</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {convertedUTM.easting} m
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Northing (Y):</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {convertedUTM.northing} m
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 font-mono direction-ltr">
                    DMS: {dmsLat} | {dmsLng}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`UTM Zone 40N: Easting ${convertedUTM.easting}, Northing ${convertedUTM.northing}`)
                    }
                    className="w-full py-2.5 rounded-xl bg-[#002B49] dark:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (isAr ? 'تم النسخ بنجاح!' : 'Copied!') : isAr ? 'نسخ إحداثيات UTM' : 'Copy UTM Coordinates'}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            /* UTM to WGS84 */
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Easting X (متر)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={eastingInput}
                    onChange={(e) => setEastingInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Northing Y (متر)
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={northingInput}
                    onChange={(e) => setNorthingInput(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-sm font-mono"
                  />
                </div>
              </div>

              {convertedWGS && (
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#002B49] dark:text-[#38BDF8]">
                    <span>{isAr ? 'النتيجة الجغرافية (WGS84 GPS):' : 'GPS Coordinates:'}</span>
                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300">
                      WGS84
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm font-mono">
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Latitude:</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {convertedWGS.lat.toFixed(6)}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 block">Longitude:</span>
                      <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                        {convertedWGS.lng.toFixed(6)}
                      </span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-500 font-mono direction-ltr">
                    DMS: {dmsLat} | {dmsLng}
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(`${convertedWGS.lat.toFixed(6)}, ${convertedWGS.lng.toFixed(6)}`)
                    }
                    className="w-full py-2.5 rounded-xl bg-[#002B49] dark:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 transition cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? (isAr ? 'تم النسخ!' : 'Copied!') : isAr ? 'نسخ خط الطول والعرض' : 'Copy GPS Lat/Lng'}</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {validationError && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>{validationError}</span>
            </div>
          )}

          <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
            {isAr
              ? 'ملاحظة: تقع إمارة الشارقة والإمارات الشمالية ضمن النطاق المساحي UTM Zone 40 North بنصف قطر محايد لخط الزوال المركزي 57° شرقاً.'
              : 'Note: The Emirate of Sharjah falls in UTM Zone 40 North with central meridian 57° East.'}
          </div>
        </div>
      </div>
    </div>
  );
};
