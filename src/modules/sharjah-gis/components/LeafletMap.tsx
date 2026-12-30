import React, { useEffect, useMemo, useState } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polygon,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, Building2, Compass, Navigation } from 'lucide-react';
import { useSharjahGisStore } from '../store/useAppStore';
import { wgs84ToUtm40N } from '../utils/coordinateConversion';

interface LeafletMapProps {
  isRtl: boolean;
  boundaryPoints?: { x: number; y: number }[];
}

function createPinIcon(color: string, label?: string): L.DivIcon {
  const html = `
    <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">
      ${
        label
          ? `<span style="background:#040914;color:#f8fafc;border:1px solid ${color};padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;white-space:nowrap;margin-bottom:3px;box-shadow:0 2px 6px rgba(0,0,0,0.45);">${label}</span>`
          : ''
      }
      <svg width="24" height="30" viewBox="0 0 24 30" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M12 0C5.37 0 0 5.37 0 12C0 20.5 12 30 12 30C12 30 24 20.5 24 12C24 5.37 18.63 0 12 0Z" fill="${color}"/>
        <circle cx="12" cy="11.5" r="4.5" fill="#040914"/>
      </svg>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'sharjah-gis-div-icon',
    iconSize: [24, 30],
    iconAnchor: [0, 0],
  });
}

const FlyToLocation: React.FC<{ lat: number; lng: number; zoom: number }> = ({
  lat,
  lng,
  zoom,
}) => {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      map.flyTo([lat, lng], zoom, { duration: 0.7 });
    }
  }, [lat, lng, zoom, map]);
  return null;
};

const MapClickInspector: React.FC<{
  onPick: (lat: number, lng: number) => void;
}> = ({ onPick }) => {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
};

export const LeafletMap: React.FC<LeafletMapProps> = ({ isRtl, boundaryPoints }) => {
  const { activeResolution, savedPlots, municipalityRefs, selectSavedPlot } =
    useSharjahGisStore();

  const [baseLayer, setBaseLayer] = useState<'satellite' | 'street'>('satellite');
  const [showMunicipalityHqs, setShowMunicipalityHqs] = useState(true);
  const [clickedPoint, setClickedPoint] = useState<{ lat: number; lng: number } | null>(
    null
  );

  const centerLat = activeResolution?.lat ?? 25.270531;
  const centerLng = activeResolution?.lng ?? 55.692387;
  const zoom =
    activeResolution?.classification === 'cadastral_plot'
      ? 17
      : activeResolution?.classification === 'community_centroid'
      ? 14
      : 11;

  // Project local metric boundaryPoints (meters around centroid) into approximate WGS84 polygon for satellite overlay
  const geoPolygonCoords = useMemo<[number, number][] | null>(() => {
    if (!boundaryPoints || boundaryPoints.length < 3) return null;
    if (!activeResolution?.lat || !activeResolution?.lng) return null;
    const cx = boundaryPoints.reduce((s, p) => s + p.x, 0) / boundaryPoints.length;
    const cy = boundaryPoints.reduce((s, p) => s + p.y, 0) / boundaryPoints.length;
    const metersPerDegLat = 110780;
    const metersPerDegLng = 111320 * Math.cos((activeResolution.lat * Math.PI) / 180);

    return boundaryPoints.map((pt) => [
      activeResolution.lat! + (pt.y - cy) / metersPerDegLat,
      activeResolution.lng! + (pt.x - cx) / metersPerDegLng,
    ]);
  }, [boundaryPoints, activeResolution?.lat, activeResolution?.lng]);

  const clickedUtm = useMemo(() => {
    if (!clickedPoint) return null;
    return wgs84ToUtm40N(clickedPoint.lat, clickedPoint.lng);
  }, [clickedPoint]);

  const activePinIcon = useMemo(
    () =>
      createPinIcon(
        activeResolution?.classification === 'cadastral_plot' ? '#10b981' : '#f59e0b',
        activeResolution?.plotNumber ? `#${activeResolution.plotNumber}` : undefined
      ),
    [activeResolution?.classification, activeResolution?.plotNumber]
  );

  const savedPinIcon = useMemo(() => createPinIcon('#38bdf8'), []);
  const munPinIcon = useMemo(() => createPinIcon('#c9a24d'), []);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#040914] overflow-hidden">
      {/* Map Controls Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 dark:border-[#1E2B44] bg-slate-50 dark:bg-[#081020]">
        <div className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
          <Compass className="w-4 h-4 text-emerald-500" />
          <span>
            {isRtl
              ? 'مستكشف الأقمار الصناعية لإمارة الشارقة (Leaflet)'
              : 'Sharjah Live Satellite Map Explorer'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowMunicipalityHqs((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              showMunicipalityHqs
                ? 'border-[#E11D48] bg-[#E11D48]/15 text-[#E11D48] dark:text-[#F43F5E]'
                : 'border-slate-300 dark:border-[#243452] text-slate-600 dark:text-slate-400'
            }`}
          >
            <Building2 className="w-3.5 h-3.5" />
            <span>{isRtl ? 'البلديات التسع (9)' : '9 Municipalities'}</span>
          </button>

          <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-[#040914] border border-slate-300 dark:border-[#243452]">
            <button
              type="button"
              onClick={() => setBaseLayer('satellite')}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                baseLayer === 'satellite'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Layers className="w-3 h-3" />
              <span>{isRtl ? 'أقمار صناعية' : 'Satellite'}</span>
            </button>
            <button
              type="button"
              onClick={() => setBaseLayer('street')}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                baseLayer === 'street'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isRtl ? 'خريطة شوارع' : 'Streets'}
            </button>
          </div>
        </div>
      </div>

      {/* Map Viewport */}
      <div className="relative h-[500px] w-full bg-[#040914]">
        <MapContainer
          center={[centerLat, centerLng]}
          zoom={zoom}
          className="h-full w-full z-0"
          scrollWheelZoom={true}
        >
          {baseLayer === 'satellite' ? (
            <TileLayer
              attribution="Esri World Imagery"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          ) : (
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          )}

          <FlyToLocation lat={centerLat} lng={centerLng} zoom={zoom} />
          <MapClickInspector onPick={(lat, lng) => setClickedPoint({ lat, lng })} />

          {/* Active Resolved Plot Marker */}
          {activeResolution?.lat !== null &&
            activeResolution?.lng !== null &&
            activeResolution && (
              <Marker
                position={[activeResolution.lat, activeResolution.lng]}
                icon={activePinIcon}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[180px]" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="font-bold">
                      {isRtl
                        ? `قطعة #${activeResolution.plotNumber || '—'}`
                        : `Plot #${activeResolution.plotNumber || '—'}`}
                    </div>
                    <div>
                      {activeResolution.municipality} · {activeResolution.community}
                    </div>
                    <div className="font-mono text-[11px]">
                      {activeResolution.lat.toFixed(6)}, {activeResolution.lng.toFixed(6)}
                    </div>
                    <div className="font-mono text-[11px] text-emerald-700">
                      {activeResolution.classification}
                    </div>
                  </div>
                </Popup>
              </Marker>
            )}

          {/* Plot Footprint Overlay (if project provides metric boundary vertices) */}
          {geoPolygonCoords && (
            <Polygon
              positions={geoPolygonCoords}
              pathOptions={{
                color: '#10b981',
                weight: 2.5,
                fillColor: '#059669',
                fillOpacity: 0.3,
              }}
            />
          )}

          {/* Saved Plots Markers */}
          {savedPlots.map((plot) => (
            <Marker
              key={plot.id}
              position={[plot.lat, plot.lng]}
              icon={savedPinIcon}
              eventHandlers={{
                click: () => selectSavedPlot(plot.id),
              }}
            >
              <Popup>
                <div className="text-xs space-y-1" dir={isRtl ? 'rtl' : 'ltr'}>
                  <div className="font-bold">
                    #{plot.plotNumber} — {plot.community}
                  </div>
                  <div>{plot.municipality}</div>
                  <div className="font-mono text-[11px]">
                    {plot.lat.toFixed(5)}, {plot.lng.toFixed(5)}
                  </div>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* 9 Municipality HQ Reference Markers */}
          {showMunicipalityHqs &&
            municipalityRefs.map((ref) => (
              <Marker
                key={ref.id}
                position={[ref.latitude, ref.longitude]}
                icon={munPinIcon}
              >
                <Popup>
                  <div className="text-xs space-y-1" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="font-bold">{isRtl ? ref.nameAr : ref.nameEn}</div>
                    <div>{ref.canonicalMunicipality}</div>
                    <div className="font-mono text-[11px]">
                      {ref.latitude.toFixed(5)}, {ref.longitude.toFixed(5)}
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}
        </MapContainer>
      </div>

      {/* Bottom Live Coordinate Telemetry Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 border-t border-slate-200 dark:border-[#1E2B44] bg-slate-50 dark:bg-[#081020] text-xs">
        <div className="flex flex-wrap items-center gap-4 text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            {isRtl ? 'نقطة قطعة / مرجع' : 'Plot Reference'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            {isRtl ? 'مركز ضاحية' : 'Community Centroid'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE] inline-block" />
            {isRtl ? 'بلديات الشارقة (9)' : 'Municipalities (9)'}
          </span>
        </div>

        <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums text-cyan-700 dark:text-cyan-300">
          <Navigation className="w-3.5 h-3.5 shrink-0" />
          {clickedPoint && clickedUtm ? (
            <span>
              {isRtl ? 'النقطة المختارة:' : 'Picked:'} {clickedPoint.lat.toFixed(6)},{' '}
              {clickedPoint.lng.toFixed(6)} · E {clickedUtm.easting} / N {clickedUtm.northing}
            </span>
          ) : (
            <span>
              {isRtl
                ? 'انقر على الخريطة لقراءة إحداثيات WGS84 & UTM 40N'
                : 'Click anywhere on map for WGS84 & UTM 40N coordinates'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
