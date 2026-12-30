import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { latLngToUTM, toDMS } from '../utils/coordinateConversion';
import { verifySharjahBoundary } from '../utils/sharjahBoundaries';
import {
  X,
  Navigation,
  Loader2,
  ExternalLink,
  Copy,
  Check,
  AlertCircle,
  ShieldAlert,
} from 'lucide-react';

const SHARJAH_MUNICIPALITY_CENTERS: Record<string, { lat: number; lng: number }> = {
  'الشارقة (Sharjah City)': { lat: 25.3460, lng: 55.3940 },
  'الذيد (Al Dhaid)': { lat: 25.2880, lng: 55.8810 },
  'المدام (Al Madam)': { lat: 24.9620, lng: 55.7680 },
  'البطائح (Al Bataeh)': { lat: 25.2280, lng: 55.7420 },
  'مليحة (Mleiha)': { lat: 25.1320, lng: 55.8860 },
  'الحمرية (Al Hamriyah)': { lat: 25.4780, lng: 55.5120 },
  'كلباء (Kalba)': { lat: 25.0450, lng: 56.3480 },
  'خورفكان (Khorfakkan)': { lat: 25.3380, lng: 56.3420 },
  'دبا الحصن (Dibba Al Hisn)': { lat: 25.6140, lng: 56.2750 },
};

interface GPSLocationModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GPSLocationModal: React.FC<GPSLocationModalProps> = ({
  isOpen,
  onClose,
}) => {
  const { language } = useAppStore();
  const isAr = language === 'ar';

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [location, setLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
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

  const handleGetLocation = () => {
    if (!navigator.geolocation) {
      setError(
        isAr
          ? 'المتصفح لا يدعم تحديد الموقع الجغرافي GPS.'
          : 'Geolocation is not supported by your browser.'
      );
      return;
    }

    setIsLoading(true);
    setError(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLoading(false);
        setLocation({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy),
        });
      },
      (err) => {
        setIsLoading(false);
        let msg = isAr ? 'تعذر تحديد الموقع الجغرافي.' : 'Failed to retrieve GPS location.';
        if (err.code === 1) {
          msg = isAr
            ? 'تم رفض إذن الوصول إلى موقع الجهاز. يرجى تفعيل إذن الموقع من إعدادات المتصفح.'
            : 'Location permission denied. Please allow location access in your browser settings.';
        } else if (err.code === 2) {
          msg = isAr ? 'إشارة GPS غير متاحة حالياً.' : 'GPS signal unavailable.';
        } else if (err.code === 3) {
          msg = isAr ? 'انتهت مهلة طلب الموقع.' : 'Location request timed out.';
        }
        setError(msg);
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0,
      }
    );
  };

  // Find closest municipality center if location retrieved
  let closestMunicipality = '';
  let closestDist = Infinity;

  if (location) {
    for (const [munKey, center] of Object.entries(SHARJAH_MUNICIPALITY_CENTERS)) {
      const dLat = (center.lat - location.lat) * 111;
      const dLng = (center.lng - location.lng) * 111 * Math.cos((location.lat * Math.PI) / 180);
      const dist = Math.sqrt(dLat * dLat + dLng * dLng);
      if (dist < closestDist) {
        closestDist = dist;
        closestMunicipality = munKey;
      }
    }
  }

  const utm = location ? latLngToUTM(location.lat, location.lng) : null;
  const boundaryCheck = location ? verifySharjahBoundary(location.lat, location.lng) : null;
  const dmsLat = location ? toDMS(location.lat, true) : '';
  const dmsLng = location ? toDMS(location.lng, false) : '';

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md bg-white dark:bg-[#10192A] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#002B49] text-blue-400 flex items-center justify-center">
              <Navigation className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isAr ? 'تحديد الموقع الميداني GPS' : 'Field GPS Location'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isAr ? 'مستشعر موقع الجهاز المباشر' : 'Live Device On-Site Sensor'}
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
        <div className="p-4 sm:p-6 space-y-4">
          {!location && (
            <div className="text-center py-4 space-y-3">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/40 text-[#002B49] dark:text-blue-400 flex items-center justify-center border border-blue-200 dark:border-blue-900">
                <Navigation className="w-6 h-6 animate-pulse" />
              </div>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 max-w-xs mx-auto leading-relaxed">
                {isAr
                  ? 'يمكنك قراءة إحداثيات موقعك الحالي ميدانياً وحساب إسقاط UTM 40N وتحديد أقرب بلدية.'
                  : 'Retrieve your current GPS position to calculate UTM 40N survey coordinates and identify the nearest municipality.'}
              </p>
              <button
                type="button"
                onClick={handleGetLocation}
                disabled={isLoading}
                className="w-full py-3 px-4 rounded-xl bg-[#002B49] hover:bg-[#001D38] dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-2 shadow-sm transition active:scale-98 cursor-pointer"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-[#D97706]" />
                    <span>{isAr ? 'جارٍ قراءة المستشعر...' : 'Requesting GPS...'}</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-4 h-4 text-[#D97706]" />
                    <span>{isAr ? 'السماح وقراءة الإحداثيات' : 'Get My Coordinates'}</span>
                  </>
                )}
              </button>
            </div>
          )}

          {error && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{error}</span>
            </div>
          )}

          {location && utm && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  <span className="flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isAr ? 'تم تحديد الموقع بنجاح' : 'Location Acquired'}</span>
                  </span>
                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                    ±{location.accuracy} {isAr ? 'متر' : 'm'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Latitude:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {location.lat.toFixed(6)}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Longitude:</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {location.lng.toFixed(6)}
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Easting (UTM 40N):</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {utm.easting} m
                    </span>
                  </div>
                  <div className="p-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                    <span className="text-[10px] text-slate-500 block">Northing (UTM 40N):</span>
                    <span className="font-bold text-slate-900 dark:text-white tabular-nums">
                      {utm.northing} m
                    </span>
                  </div>
                </div>

                {closestMunicipality && (
                  <div className="space-y-1 pt-1.5 border-t border-emerald-200/60 dark:border-emerald-800/60">
                    <div className="text-xs text-slate-700 dark:text-slate-300 flex items-center justify-between">
                      <span className="font-medium">{isAr ? 'أقرب مركز بلدية (تقريبي):' : 'Nearest Municipality Center:'}</span>
                      <span className="font-bold text-[#002B49] dark:text-[#38BDF8]">
                        {closestMunicipality} (~{closestDist.toFixed(1)} {isAr ? 'كم' : 'km'})
                      </span>
                    </div>
                    {boundaryCheck && (
                      <div className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                        {boundaryCheck.withinEmirateTerritory
                          ? isAr
                            ? `نطاق المضلعات: داخل النطاق التقريبي للشارقة (${boundaryCheck.matchedZoneName || 'إمارة الشارقة'})`
                            : `Polygon Screening: Inside approximate Sharjah envelope (${boundaryCheck.matchedZoneName || 'Sharjah'})`
                          : isAr
                          ? 'نطاق المضلعات: الإحداثي يقع خارج مضلعات إمارة الشارقة المسجلة.'
                          : 'Polygon Screening: Coordinate is outside Sharjah screening polygons.'}
                      </div>
                    )}
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                      {isAr
                        ? 'تنبيه: قياس المسافة لأقرب مركز بلدية هو تقدير جغرافي للمسافة الخطية، ولا يمثل دليلاً على الحدود الإدارية الرسمية أو نتيجة مساحية معتمدة.'
                        : 'Note: Distance to nearest municipality center is a straight-line geometric estimate, not proof of administrative boundaries or official cadastral demarcation.'}
                    </p>
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(`${location.lat.toFixed(6)}, ${location.lng.toFixed(6)}`)
                  }
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? (isAr ? 'تم النسخ' : 'Copied') : isAr ? 'نسخ الإحداثيات' : 'Copy'}</span>
                </button>

                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 py-2.5 px-3 rounded-xl bg-[#002B49] dark:bg-blue-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:opacity-90 transition"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Google Maps</span>
                </a>
              </div>

              <button
                type="button"
                onClick={handleGetLocation}
                disabled={isLoading}
                className="w-full py-1.5 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 text-center cursor-pointer"
              >
                {isAr ? 'تحديث الموقع الجغرافي' : 'Refresh GPS location'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
