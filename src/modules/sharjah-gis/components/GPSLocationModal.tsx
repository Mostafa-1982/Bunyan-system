import React, { useState } from 'react';
import { Navigation, MapPin, Loader2, X, AlertCircle, ExternalLink } from 'lucide-react';
import { latLngToUTM } from '../../../utils/coordinateConversion';
import { verifySharjahBoundary } from '../../../utils/sharjahBoundaries';

interface GPSLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: 'ar' | 'en';
  onApplyLocation?: (lat: number, lng: number) => void;
}

export const GPSLocationModal: React.FC<GPSLocationModalProps> = ({
  isOpen,
  onClose,
  language,
  onApplyLocation,
}) => {
  const isAr = language === 'ar';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [coords, setCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
    easting: number;
    northing: number;
    boundaryNotice: string;
  } | null>(null);

  if (!isOpen) return null;

  const handleFetchGps = () => {
    setError(null);
    if (!navigator.geolocation) {
      setError(
        isAr
          ? 'المتصفح الحالي لا يدعم خدمة تحديد الموقع الجغرافي (GPS).'
          : 'Geolocation is not supported by this browser.'
      );
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const utm = latLngToUTM(lat, lng);
        const boundary = verifySharjahBoundary(lat, lng);
        setCoords({
          lat,
          lng,
          accuracy: Math.round(pos.coords.accuracy || 0),
          easting: utm.easting,
          northing: utm.northing,
          boundaryNotice: isAr ? boundary.messageAr : boundary.messageEn,
        });
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError(
          err.code === err.PERMISSION_DENIED
            ? isAr
              ? 'تم رفض إذن الوصول إلى الموقع. يرجى تفعيله من إعدادات المتصفح.'
              : 'Location permission denied. Please enable it in your browser settings.'
            : isAr
            ? 'تعذر قراءة الموقع الجغرافي حالياً.'
            : 'Unable to determine your current location.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914]">
          <div className="flex items-center gap-2 font-bold text-sm">
            <Navigation className="w-4 h-4 text-[#F43F5E]" />
            <span>{isAr ? 'تحديد الموقع الميداني (GPS)' : 'Field GPS Location'}</span>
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
          <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
            {isAr
              ? 'اقرأ إحداثيات جهازك الحالية وحوّلها فورياً إلى نظام UTM Zone 40N للتحقق من موقع القطعة.'
              : 'Capture your current device coordinates and project them directly to UTM Zone 40N.'}
          </p>

          <button
            type="button"
            onClick={handleFetchGps}
            disabled={loading}
            className="w-full h-10 rounded-xl bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 text-white font-bold inline-flex items-center justify-center gap-2 transition-opacity cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Navigation className="w-4 h-4" />}
            <span>{loading ? (isAr ? 'جارٍ تحديد الموقع...' : 'Locating...') : isAr ? 'التقاط موقعي الحالي (GPS)' : 'Capture Current GPS'}</span>
          </button>

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 flex items-start gap-2 text-[#E11D48] dark:text-[#F43F5E]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {coords && (
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-[#0891B2] dark:text-[#22D3EE]">
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  {isAr ? 'تم التقاط الإحداثيات بنجاح' : 'Coordinates Captured'}
                </span>
                <span className="font-mono">±{coords.accuracy}m</span>
              </div>

              <div className="grid grid-cols-2 gap-2 font-mono text-[11px]" dir="ltr">
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] p-2">
                  <div className="text-slate-500 text-[10px]">Lat / Lng</div>
                  <div className="font-bold">{coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}</div>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] p-2">
                  <div className="text-slate-500 text-[10px]">UTM 40N (E / N)</div>
                  <div className="font-bold">
                    {coords.easting.toFixed(2)} / {coords.northing.toFixed(2)}
                  </div>
                </div>
              </div>

              <div className="text-[11px] text-slate-600 dark:text-slate-300">{coords.boundaryNotice}</div>

              <div className="flex items-center gap-2 pt-1">
                {onApplyLocation && (
                  <button
                    type="button"
                    onClick={() => {
                      onApplyLocation(coords.lat, coords.lng);
                      onClose();
                    }}
                    className="flex-1 h-8.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] font-bold cursor-pointer"
                  >
                    {isAr ? 'الانتقال للنقطة على الخريطة' : 'Center Map Here'}
                  </button>
                )}
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${coords.lat},${coords.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-8.5 px-3 rounded-lg border border-slate-300 dark:border-[#1E2E4A] inline-flex items-center gap-1 text-[11px] font-semibold hover:border-[#F43F5E]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Google Maps</span>
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
