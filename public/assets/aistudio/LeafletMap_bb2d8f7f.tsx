import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CoordinateSourceClassification,
  MunicipalitySpatialComparison,
} from '../types';
import { useAppStore } from '../store/useAppStore';
import { latLngToUTM } from '../utils/coordinateConversion';
import { GitCompare, Maximize2, Minimize2, Navigation } from 'lucide-react';

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

type MapLayerType = 'dark' | 'streets' | 'satellite' | 'topo';

interface LeafletMapProps {
  lat: number;
  lng: number;
  plotNumber: string;
  community: string;
  municipality: string;
  classification?: CoordinateSourceClassification;
  municipalityReference?: MunicipalitySpatialComparison | null;
  containerId?: string;
}

export const LeafletMap: React.FC<LeafletMapProps> = ({
  lat,
  lng,
  plotNumber,
  community,
  municipality,
  classification = 'community_centroid',
  municipalityReference = null,
  containerId = 'leaflet-plot-map',
}) => {
  const { theme } = useAppStore();
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const baseLayersRef = useRef<{ [key in MapLayerType]?: L.TileLayer }>({});

  const [activeLayer, setActiveLayer] = useState<MapLayerType>(
    theme === 'dark' ? 'dark' : 'streets'
  );
  const [mouseCoords, setMouseCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const containerWrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = document.getElementById(containerId) as (HTMLElement & { _leaflet_id?: number | null }) | null;
    if (!container) return;

    if (mapInstanceRef.current) {
      try {
        mapInstanceRef.current.remove();
      } catch (e) {
        console.warn('Leaflet cleanup notice:', e);
      }
      mapInstanceRef.current = null;
    }
    if (container._leaflet_id) {
      container._leaflet_id = null;
    }

    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) {
      return;
    }

    const map = L.map(container, {
      center: [lat, lng],
      zoom: 16,
      zoomControl: false,
      attributionControl: true,
    });

    // Layer 1: Native Dark Twin Matter (High-contrast Obsidian Navy map)
    const darkLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
      {
        maxZoom: 19,
        attribution: '&copy; CARTO & OpenStreetMap',
      }
    );

    // Layer 2: Standard OpenStreetMap
    const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors',
    });

    // Layer 3: Esri Satellite World Imagery
    const satelliteLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 19,
        attribution: '&copy; Esri & Maxar',
      }
    );

    // Layer 4: Topographic Carto
    const topoLayer = L.tileLayer(
      'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      {
        maxZoom: 19,
        attribution: '&copy; CARTO',
      }
    );

    baseLayersRef.current = {
      dark: darkLayer,
      streets: osmLayer,
      satellite: satelliteLayer,
      topo: topoLayer,
    };

    const initialLayer = baseLayersRef.current[activeLayer] || darkLayer;
    initialLayer.addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      setMouseCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
    });

    const isCadastral = classification === 'cadastral_plot';
    const safePlot = escapeHtml(plotNumber);
    const safeCommunity = escapeHtml(community);
    const safeMunicipality = escapeHtml(municipality);
    const pinBadgeText = isCadastral ? `قطعة ${safePlot} (مرجع مقدّم)` : `مركز ${safeCommunity}`;
    const pinBorderColor = isCadastral ? '#F59E0B' : '#38BDF8';
    const pinDotColor = isCadastral ? '#FBBF24' : '#22D3EE';

    const customIcon = L.divIcon({
      className: 'custom-plot-pin',
      html: `
        <div style="position: relative; display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%);">
          <div style="position: absolute; bottom: 8px; width: 48px; height: 48px; border-radius: 50%; background: ${isCadastral ? 'rgba(245, 158, 11, 0.25)' : 'rgba(34, 211, 238, 0.25)'}; animation: radar-pulse 2s infinite;"></div>
          <div style="background: rgba(5, 11, 24, 0.94); color: #F8FAFC; border: 1.5px solid ${pinBorderColor}; padding: 5px 11px; border-radius: 8px; font-weight: 700; font-size: 12px; box-shadow: 0 6px 20px rgba(0,0,0,0.55); display: flex; align-items: center; gap: 6px; white-space: nowrap; font-family: inherit;">
            <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${pinDotColor};"></span>
            <span>${pinBadgeText}</span>
          </div>
          <div style="width: 0; height: 0; border-left: 6px solid transparent; border-right: 6px solid transparent; border-top: 8px solid ${pinBorderColor}; margin-top: -1px;"></div>
        </div>
      `,
      iconSize: [0, 0],
      iconAnchor: [0, 0],
    });

    const marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);

    const popupContent = isCadastral
      ? `
      <div style="direction: rtl; text-align: right; min-width: 220px; padding: 4px; font-family: sans-serif;">
        <div style="font-size: 13px; font-weight: 800; color: #F59E0B; margin-bottom: 2px;">مرجع قطعة مقدّم: قطعة ${safePlot}</div>
        <div style="font-size: 12px; color: #94A3B8;">${safeCommunity} - ${safeMunicipality}</div>
        <div style="font-size: 11px; color: #FCD34D; margin-top: 4px; font-weight: 600;">مرجع مقدّم من المستخدم (غير متحقق رسمياً)</div>
        <div style="font-size: 11px; color: #CBD5E1; margin-top: 6px; direction: ltr; text-align: left; font-family: monospace;">
          ${lat.toFixed(6)}, ${lng.toFixed(6)}
        </div>
      </div>
    `
      : `
      <div style="direction: rtl; text-align: right; min-width: 220px; padding: 4px; font-family: sans-serif;">
        <div style="font-size: 13px; font-weight: 800; color: #38BDF8; margin-bottom: 2px;">مركز ضاحية استرشادي: ${safeCommunity}</div>
        <div style="font-size: 11px; color: #F59E0B; margin-top: 2px; font-weight: 600;">مركز المنطقة فقط (لا يمثل موقع القطعة ${safePlot})</div>
        <div style="font-size: 11px; color: #CBD5E1; margin-top: 6px; direction: ltr; text-align: left; font-family: monospace;">
          ${lat.toFixed(6)}, ${lng.toFixed(6)}
        </div>
      </div>
    `;
    marker.bindPopup(popupContent).openPopup();

    // Render Municipality Building Reference & Advisory Comparison Polyline when confirmed
    if (municipalityReference?.hasReference && municipalityReference.reference) {
      const ref = municipalityReference.reference;
      const safeRefName = escapeHtml(ref.nameAr);
      const safeRefId = escapeHtml(ref.id);
      const safeSourceUrl = escapeHtml(ref.sourceUrl);
      const distanceText =
        municipalityReference.distanceKm !== null
          ? `${municipalityReference.distanceKm.toFixed(2)} كم (${municipalityReference.distanceMeters?.toLocaleString('en-US')} م)`
          : 'غير محتسبة';

      const munIcon = L.divIcon({
        className: 'custom-municipality-pin',
        html: `
          <div style="position: relative; display: flex; flex-direction: column; align-items: center; transform: translate(-50%, -100%);">
            <div style="background: rgba(15, 118, 110, 0.94); color: #F8FAFC; border: 1.5px solid #5EEAD4; padding: 4px 10px; border-radius: 8px; font-weight: 700; font-size: 11px; box-shadow: 0 4px 16px rgba(20, 184, 166, 0.45); display: flex; align-items: center; gap: 5px; white-space: nowrap; font-family: inherit;">
              <span style="display: inline-block; width: 7px; height: 7px; border-radius: 50%; background: #5EEAD4;"></span>
              <span>مرجع ${safeRefName}</span>
            </div>
            <div style="width: 0; height: 0; border-left: 5px solid transparent; border-right: 5px solid transparent; border-top: 7px solid #5EEAD4; margin-top: -1px;"></div>
          </div>
        `,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const munMarker = L.marker([ref.latitude, ref.longitude], { icon: munIcon }).addTo(map);
      const munPopupHtml = `
        <div style="direction: rtl; text-align: right; min-width: 230px; padding: 4px; font-family: sans-serif;">
          <div style="font-size: 13px; font-weight: 800; color: #5EEAD4; margin-bottom: 2px;">${safeRefName}</div>
          <div style="font-size: 11px; color: #94A3B8; margin-bottom: 4px;">مرجع مبنى البلدية (${safeRefId}) • google_maps_link_matched</div>
          <div style="font-size: 11px; color: #F8FAFC; font-weight: 700; margin-bottom: 4px;">المسافة الاسترشادية: ${escapeHtml(distanceText)}</div>
          <div style="font-size: 11px; color: #CBD5E1; direction: ltr; text-align: left; font-family: monospace; margin-bottom: 6px;">
            ${ref.latitude.toFixed(6)}, ${ref.longitude.toFixed(6)}
          </div>
          <div style="font-size: 10px; color: #FCD34D; margin-bottom: 6px;">مرجع استرشادي للمراجعة البصرية فقط — لا يمثل إحداثي القطعة.</div>
          <a href="${safeSourceUrl}" target="_blank" rel="noopener noreferrer" style="font-size: 11px; color: #38BDF8; font-weight: 700; text-decoration: underline;">
            فتح رابط Google Maps المرجعي ↗
          </a>
        </div>
      `;
      munMarker.bindPopup(munPopupHtml);

      L.polyline(
        [
          [lat, lng],
          [ref.latitude, ref.longitude],
        ],
        {
          color: municipalityReference.isUnusualDivergence ? '#F59E0B' : '#22D3EE',
          weight: 2,
          dashArray: '6, 8',
          opacity: 0.85,
        }
      ).addTo(map);
    }

    mapInstanceRef.current = map;
    markerRef.current = marker;

    const handleResize = () => {
      map.invalidateSize();
    };
    window.addEventListener('resize', handleResize);

    let resizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      resizeObserver = new ResizeObserver(() => {
        map.invalidateSize();
      });
      resizeObserver.observe(container);
    }

    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 250);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
      if (resizeObserver) {
        resizeObserver.disconnect();
      }
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (_) {}
        mapInstanceRef.current = null;
      }
      if (container && container._leaflet_id) {
        container._leaflet_id = null;
      }
    };
  }, [lat, lng, plotNumber, community, municipality, classification, municipalityReference, containerId]);

  const handleLayerSwitch = (layerName: MapLayerType) => {
    setActiveLayer(layerName);
    if (!mapInstanceRef.current) return;
    const map = mapInstanceRef.current;

    Object.values(baseLayersRef.current).forEach((layer) => {
      if (layer && map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    });

    const selected = baseLayersRef.current[layerName];
    if (selected) {
      selected.addTo(map);
    }
  };

  const handleRecenter = () => {
    if (mapInstanceRef.current) {
      mapInstanceRef.current.setView([lat, lng], 16);
    }
  };

  const handleFitComparison = () => {
    if (
      mapInstanceRef.current &&
      municipalityReference?.hasReference &&
      municipalityReference.reference
    ) {
      const ref = municipalityReference.reference;
      const bounds = L.latLngBounds([
        [lat, lng],
        [ref.latitude, ref.longitude],
      ]);
      mapInstanceRef.current.fitBounds(bounds, { padding: [55, 55], maxZoom: 15 });
    }
  };

  const toggleFullscreen = () => {
    if (!containerWrapperRef.current) return;
    if (!document.fullscreenElement) {
      containerWrapperRef.current.requestFullscreen().then(() => {
        setIsFullScreen(true);
        setTimeout(() => mapInstanceRef.current?.invalidateSize(), 200);
      });
    } else {
      document.exitFullscreen().then(() => {
        setIsFullScreen(false);
        setTimeout(() => mapInstanceRef.current?.invalidateSize(), 200);
      });
    }
  };

  const liveUtm = mouseCoords ? latLngToUTM(mouseCoords.lat, mouseCoords.lng) : null;
  const shouldInvertInDarkMode = activeLayer === 'streets' || activeLayer === 'topo';

  return (
    <div
      ref={containerWrapperRef}
      className={`relative w-full rounded-xl overflow-hidden border border-slate-200 dark:border-cyan-500/25 shadow-md bg-[#040914] ${
        isFullScreen ? 'h-screen w-screen' : 'h-[380px] sm:h-[450px]'
      } ${shouldInvertInDarkMode ? 'leaflet-tile-invertable' : ''}`}
    >
      {/* Map Element */}
      <div id={containerId} className="w-full h-full" />

      {/* Top Floating Glass Layer Switcher & Map Controls */}
      <div className="absolute top-3 left-3 z-[1000] flex items-center gap-1 p-1 rounded-xl bg-white/90 dark:bg-[#050C1B]/85 backdrop-blur-xl border border-slate-200 dark:border-cyan-400/25 shadow-lg">
        <button
          type="button"
          onClick={() => handleLayerSwitch('dark')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeLayer === 'dark'
              ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950 font-bold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          خريطة داكنة
        </button>
        <button
          type="button"
          onClick={() => handleLayerSwitch('streets')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeLayer === 'streets'
              ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950 font-bold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          شوارع
        </button>
        <button
          type="button"
          onClick={() => handleLayerSwitch('satellite')}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeLayer === 'satellite'
              ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950 font-bold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          قمر صناعي
        </button>
        <button
          type="button"
          onClick={() => handleLayerSwitch('topo')}
          className={`hidden sm:inline-flex px-2.5 py-1 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
            activeLayer === 'topo'
              ? 'bg-[#002B49] text-white dark:bg-cyan-500 dark:text-slate-950 font-bold'
              : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          تضاريس
        </button>

        <div className="w-[1px] h-4 bg-slate-200 dark:bg-cyan-400/20 mx-0.5" />

        <button
          type="button"
          onClick={handleRecenter}
          title="إعادة تمركز على القطعة"
          className="p-1.5 rounded-lg text-slate-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          <Navigation className="w-3.5 h-3.5" />
        </button>

        {municipalityReference?.hasReference && municipalityReference.reference && (
          <button
            type="button"
            onClick={handleFitComparison}
            title="عرض القطعة ومرجع البلدية معاً"
            className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-bold text-[#0F766E] dark:text-amber-300 hover:bg-teal-50 dark:hover:bg-amber-500/15 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <GitCompare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">مقارنة بالبلدية</span>
          </button>
        )}

        <button
          type="button"
          onClick={toggleFullscreen}
          title={isFullScreen ? 'إنهاء وضع ملء الشاشة' : 'ملء الشاشة'}
          className="p-1.5 rounded-lg text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
        >
          {isFullScreen ? (
            <Minimize2 className="w-3.5 h-3.5" />
          ) : (
            <Maximize2 className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Bottom Live Geodetic Telemetry HUD */}
      <div className="absolute bottom-2.5 right-2.5 left-2.5 sm:left-auto z-[1000] px-3 py-1.5 rounded-lg bg-[#050C1B]/90 backdrop-blur-xl border border-cyan-400/25 text-white font-mono text-[11px] shadow-lg flex items-center justify-between sm:justify-end gap-3 select-none pointer-events-none">
        <div className="flex items-center gap-1.5">
          <span className="text-cyan-400">WGS84:</span>
          <span className="font-bold text-slate-100 tabular-nums">
            {mouseCoords ? `${mouseCoords.lat.toFixed(5)}, ${mouseCoords.lng.toFixed(5)}` : `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
          </span>
        </div>

        {liveUtm && (
          <div className="hidden sm:flex items-center gap-1.5 border-r border-cyan-400/20 pr-3">
            <span className="text-slate-400">UTM 40N:</span>
            <span className="font-bold text-amber-400 tabular-nums">
              E {liveUtm.easting.toFixed(0)} / N {liveUtm.northing.toFixed(0)}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
