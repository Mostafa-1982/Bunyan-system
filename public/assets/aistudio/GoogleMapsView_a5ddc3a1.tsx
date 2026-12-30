import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  APIProvider,
  APILoadingStatus,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  CoordinateSourceClassification,
  MunicipalitySpatialComparison,
} from '../types';
import { useAppStore } from '../store/useAppStore';
import { latLngToUTM } from '../utils/coordinateConversion';
import {
  AlertTriangle,
  ExternalLink,
  GitCompare,
  Maximize2,
  Minimize2,
  Navigation,
} from 'lucide-react';

type GoogleMapStyleId = 'roadmap' | 'satellite' | 'hybrid' | 'terrain';

interface GoogleMapsViewProps {
  lat: number;
  lng: number;
  plotNumber: string;
  community: string;
  municipality: string;
  classification?: CoordinateSourceClassification;
  municipalityReference?: MunicipalitySpatialComparison | null;
  onFallbackToLeaflet?: () => void;
}

const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

function emitGmpQuotaEvent(reason: string) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('gmp-quota-error', { detail: { reason } }));
  }
}

interface InnerSceneProps {
  lat: number;
  lng: number;
  plotNumber: string;
  community: string;
  municipality: string;
  classification: CoordinateSourceClassification;
  municipalityReference: MunicipalitySpatialComparison | null;
  mapTypeId: GoogleMapStyleId;
  recenterSignal: number;
  fitComparisonSignal: number;
  onFallbackToLeaflet?: () => void;
}

const GoogleMapInnerScene: React.FC<InnerSceneProps> = ({
  lat,
  lng,
  plotNumber,
  community,
  municipality,
  classification,
  municipalityReference,
  mapTypeId,
  recenterSignal,
  fitComparisonSignal,
  onFallbackToLeaflet,
}) => {
  const { language } = useAppStore();
  const isAr = language === 'ar';
  const map = useMap();
  const loadingStatus = useApiLoadingStatus();

  const [plotMarkerRef, plotMarker] = useAdvancedMarkerRef();
  const [munMarkerRef, munMarker] = useAdvancedMarkerRef();
  const [openInfo, setOpenInfo] = useState<'plot' | 'municipality' | null>('plot');
  const polylineRef = useRef<google.maps.Polyline | null>(null);

  const isCadastral = classification === 'cadastral_plot';
  const hasRef = Boolean(municipalityReference?.hasReference && municipalityReference?.reference);
  const refLat = hasRef ? municipalityReference!.reference!.latitude : null;
  const refLng = hasRef ? municipalityReference!.reference!.longitude : null;
  const isDivergent = Boolean(municipalityReference?.isUnusualDivergence);

  useEffect(() => {
    if (
      loadingStatus === APILoadingStatus.AUTH_FAILURE ||
      loadingStatus === APILoadingStatus.FAILED
    ) {
      emitGmpQuotaEvent(loadingStatus);
    }
  }, [loadingStatus]);

  useEffect(() => {
    if (!map) return;
    map.setMapTypeId(mapTypeId);
  }, [map, mapTypeId]);

  useEffect(() => {
    if (!map) return;
    map.panTo({ lat, lng });
    map.setZoom(16);
  }, [map, lat, lng, recenterSignal]);

  useEffect(() => {
    if (!map || fitComparisonSignal === 0 || refLat === null || refLng === null) return;
    const bounds = new google.maps.LatLngBounds();
    bounds.extend({ lat, lng });
    bounds.extend({ lat: refLat, lng: refLng });
    map.fitBounds(bounds, { top: 64, right: 64, bottom: 64, left: 64 });
  }, [map, lat, lng, refLat, refLng, fitComparisonSignal]);

  // Draw advisory comparison polyline imperatively in a ref (never useState)
  useEffect(() => {
    if (!map) return;

    if (polylineRef.current) {
      polylineRef.current.setMap(null);
      polylineRef.current = null;
    }

    if (refLat !== null && refLng !== null) {
      polylineRef.current = new google.maps.Polyline({
        path: [
          { lat, lng },
          { lat: refLat, lng: refLng },
        ],
        geodesic: true,
        strokeColor: isDivergent ? '#F59E0B' : '#22D3EE',
        strokeOpacity: 0.9,
        strokeWeight: 3,
        map,
      });
    }

    return () => {
      if (polylineRef.current) {
        polylineRef.current.setMap(null);
        polylineRef.current = null;
      }
    };
  }, [map, lat, lng, refLat, refLng, isDivergent]);

  if (
    loadingStatus === APILoadingStatus.AUTH_FAILURE ||
    loadingStatus === APILoadingStatus.FAILED
  ) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#061022] text-slate-200 gap-3">
        <AlertTriangle className="w-8 h-8 text-amber-400" />
        <p className="text-sm font-bold text-amber-200">
          {isAr
            ? 'تعذر تحميل طبقة Google Maps حالياً (تحقق من حصة المفتاح التجريبي).'
            : 'Unable to load Google Maps right now (demo key quota or auth error).'}
        </p>
        {onFallbackToLeaflet && (
          <button
            type="button"
            onClick={onFallbackToLeaflet}
            className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs cursor-pointer hover:bg-cyan-400 transition"
          >
            {isAr ? 'التبديل إلى خريطة GIS البديلة (Leaflet)' : 'Switch to Fallback GIS Map (Leaflet)'}
          </button>
        )}
      </div>
    );
  }

  return (
    <>
      {/* Plot / Community Centroid AdvancedMarker */}
      <AdvancedMarker
        ref={plotMarkerRef}
        position={{ lat, lng }}
        onClick={() => setOpenInfo('plot')}
        title={isCadastral ? `Plot ${plotNumber} - ${community}` : `Centroid - ${community}`}
      >
        <Pin
          background={isCadastral ? '#F59E0B' : '#0284C7'}
          borderColor={isCadastral ? '#FEF3C7' : '#E0F2FE'}
          glyphColor="#040914"
          scale={1.15}
        />
      </AdvancedMarker>

      {openInfo === 'plot' && plotMarker && (
        <InfoWindow
          anchor={plotMarker}
          maxWidth={270}
          onCloseClick={() => setOpenInfo(null)}
        >
          <div className="text-slate-900 p-1 space-y-1" dir={isAr ? 'rtl' : 'ltr'}>
            <div className="font-extrabold text-xs text-[#002B49]">
              {isCadastral
                ? isAr
                  ? `مرجع قطعة مقدّم: قطعة ${plotNumber}`
                  : `User-Provided Plot Ref: ${plotNumber}`
                : isAr
                ? `مركز ضاحية استرشادي: ${community}`
                : `Community Centroid: ${community}`}
            </div>
            <div className="text-[11px] text-slate-600">
              {community} · {municipality}
            </div>
            <div className="text-[10px] font-semibold text-amber-700">
              {isCadastral
                ? isAr
                  ? 'مرجع مقدّم من المستخدم (غير متحقق رسمياً)'
                  : 'User-provided reference (not officially verified)'
                : isAr
                ? `مركز المنطقة فقط (لا يمثل موقع القطعة ${plotNumber})`
                : `Community center only (not plot ${plotNumber})`}
            </div>
            <div className="text-[11px] font-mono text-slate-700 pt-1 direction-ltr text-left">
              {lat.toFixed(6)}, {lng.toFixed(6)}
            </div>
          </div>
        </InfoWindow>
      )}

      {/* Municipality Building Reference AdvancedMarker */}
      {hasRef && municipalityReference?.reference && refLat !== null && refLng !== null && (
        <>
          <AdvancedMarker
            ref={munMarkerRef}
            position={{ lat: refLat, lng: refLng }}
            onClick={() => setOpenInfo('municipality')}
            title={municipalityReference.reference.nameEn}
          >
            <Pin
              background="#0F766E"
              borderColor="#5EEAD4"
              glyphColor="#FFFFFF"
              scale={1.0}
            />
          </AdvancedMarker>

          {openInfo === 'municipality' && munMarker && (
            <InfoWindow
              anchor={munMarker}
              maxWidth={280}
              onCloseClick={() => setOpenInfo(null)}
            >
              <div className="text-slate-900 p-1 space-y-1" dir={isAr ? 'rtl' : 'ltr'}>
                <div className="font-extrabold text-xs text-teal-800">
                  {isAr
                    ? municipalityReference.reference.nameAr
                    : municipalityReference.reference.nameEn}
                </div>
                <div className="text-[10px] text-slate-500 font-mono">
                  {municipalityReference.reference.id} · google_maps_link_matched
                </div>
                {municipalityReference.distanceKm !== null && (
                  <div className="text-[11px] font-bold text-slate-800">
                    {isAr ? 'المسافة الاسترشادية: ' : 'Advisory Distance: '}
                    {municipalityReference.distanceKm.toFixed(2)} km (
                    {municipalityReference.distanceMeters?.toLocaleString('en-US')} m)
                  </div>
                )}
                <div className="text-[10px] text-amber-700">
                  {isAr
                    ? 'مرجع استرشادي للمراجعة البصرية فقط — لا يمثل إحداثي القطعة.'
                    : 'Visual reference only — not a substitute for plot coordinates.'}
                </div>
                <a
                  href={municipalityReference.reference.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-sky-700 underline pt-0.5"
                >
                  <span>{isAr ? 'فتح رابط Google Maps المرجعي' : 'Open Source Link'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </InfoWindow>
          )}
        </>
      )}
    </>
  );
};

export const GoogleMapsView: React.FC<GoogleMapsViewProps> = ({
  lat,
  lng,
  plotNumber,
  community,
  municipality,
  classification = 'community_centroid',
  municipalityReference = null,
  onFallbackToLeaflet,
}) => {
  const { language, theme } = useAppStore();
  const isAr = language === 'ar';
  const [mapTypeId, setMapTypeId] = useState<GoogleMapStyleId>('hybrid');
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [fitComparisonSignal, setFitComparisonSignal] = useState(0);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const utm = latLngToUTM(lat, lng);

  const handleToggleFullscreen = useCallback(() => {
    if (!wrapperRef.current) return;
    if (!document.fullscreenElement) {
      wrapperRef.current
        .requestFullscreen()
        .then(() => setIsFullScreen(true))
        .catch(() => {});
    } else {
      document
        .exitFullscreen()
        .then(() => setIsFullScreen(false))
        .catch(() => {});
    }
  }, []);

  if (!GOOGLE_MAPS_API_KEY) {
    return (
      <div className="w-full h-[380px] sm:h-[450px] rounded-xl border border-amber-400/35 bg-[#061022] flex flex-col items-center justify-center p-6 text-center gap-3">
        <AlertTriangle className="w-8 h-8 text-amber-400" />
        <p className="text-sm font-bold text-slate-100">
          {isAr
            ? 'مفتاح خرائط Google غير متوفر في بيئة التشغيل الحالية.'
            : 'Google Maps API key is not configured in this environment.'}
        </p>
        {onFallbackToLeaflet && (
          <button
            type="button"
            onClick={onFallbackToLeaflet}
            className="px-4 py-2 rounded-xl bg-cyan-500 text-slate-950 font-bold text-xs cursor-pointer hover:bg-cyan-400 transition"
          >
            {isAr ? 'استعراض خريطة GIS (Leaflet)' : 'View GIS Map (Leaflet)'}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      className={`relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-cyan-500/25 shadow-md bg-[#040914] ${
        isFullScreen ? 'h-screen w-screen' : 'h-[380px] sm:h-[450px]'
      }`}
    >
      <APIProvider
        apiKey={GOOGLE_MAPS_API_KEY}
        language={isAr ? 'ar' : 'en'}
        region="AE"
        libraries={['marker']}
      >
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat, lng }}
          defaultZoom={16}
          gestureHandling="greedy"
          colorScheme={theme === 'dark' ? 'DARK' : 'LIGHT'}
          mapTypeId={mapTypeId}
          disableDefaultUI={false}
          streetViewControl={true}
          mapTypeControl={false}
          fullscreenControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <GoogleMapInnerScene
            lat={lat}
            lng={lng}
            plotNumber={plotNumber}
            community={community}
            municipality={municipality}
            classification={classification}
            municipalityReference={municipalityReference}
            mapTypeId={mapTypeId}
            recenterSignal={recenterSignal}
            fitComparisonSignal={fitComparisonSignal}
            onFallbackToLeaflet={onFallbackToLeaflet}
          />
        </GoogleMap>
      </APIProvider>

      {/* Top Floating Layer Switcher & Actions */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-1 p-1 rounded-xl bg-white/95 dark:bg-[#050C1B]/90 border border-slate-200 dark:border-cyan-400/25 shadow-lg">
        {(
          [
            { id: 'hybrid', labelAr: 'هجين', labelEn: 'Hybrid' },
            { id: 'satellite', labelAr: 'قمر صناعي', labelEn: 'Satellite' },
            { id: 'roadmap', labelAr: 'خريطة', labelEn: 'Roadmap' },
            { id: 'terrain', labelAr: 'تضاريس', labelEn: 'Terrain' },
          ] as const
        ).map((layer) => (
          <button
            key={layer.id}
            type="button"
            onClick={() => setMapTypeId(layer.id)}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              mapTypeId === layer.id
                ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950 font-bold'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {isAr ? layer.labelAr : layer.labelEn}
          </button>
        ))}

        <div className="w-[1px] h-4 bg-slate-200 dark:bg-cyan-400/20 mx-0.5" />

        <button
          type="button"
          onClick={() => setRecenterSignal((s) => s + 1)}
          title={isAr ? 'إعادة تمركز على القطعة' : 'Recenter on Plot'}
          className="p-1.5 rounded-lg text-slate-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" />
        </button>

        {municipalityReference?.hasReference && municipalityReference.reference && (
          <button
            type="button"
            onClick={() => setFitComparisonSignal((s) => s + 1)}
            title={isAr ? 'عرض القطعة ومرجع البلدية معاً' : 'Fit Plot & Municipality HQ'}
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#0F766E] dark:text-amber-300 hover:bg-teal-50 dark:hover:bg-amber-500/15 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isAr ? 'مقارنة بالبلدية' : 'Compare HQ'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullScreen ? (isAr ? 'إنهاء ملء الشاشة' : 'Exit Fullscreen') : (isAr ? 'ملء الشاشة' : 'Fullscreen')}
          className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Bottom Geodetic Readout Bar */}
      <div className="absolute bottom-2.5 right-14 sm:right-auto sm:left-3 z-20 px-3 py-1.5 rounded-lg bg-[#050C1B]/92 border border-cyan-400/25 text-white font-mono text-[11px] shadow-lg flex items-center gap-3 select-none pointer-events-none">
        <div className="flex items-center gap-1.5">
          <span className="text-cyan-400">WGS84:</span>
          <span className="font-bold text-slate-100 tabular-nums">
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 border-r border-cyan-400/20 pr-3">
          <span className="text-slate-400">UTM 40N:</span>
          <span className="font-bold text-amber-400 tabular-nums">
            E {utm.easting.toFixed(0)} / N {utm.northing.toFixed(0)}
          </span>
        </div>
      </div>
    </div>
  );
};
