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
import { Layers, Building2, Compass, Navigation, Flame, Crosshair } from 'lucide-react';
import { useApp } from '../../../context/AppContext';
import { useSharjahGisStore } from '../store/useAppStore';
import { wgs84ToUtm40N } from '../utils/coordinateConversion';
import type { ParsedParcelPolygon } from '../utils/parcelCornerParser';
import {
  HeatmapCanvasLayer,
  HeatmapMode,
  HeatmapPoint,
} from './HeatmapCanvasLayer';

interface LeafletMapProps {
  isRtl: boolean;
  boundaryPoints?: { x: number; y: number }[];
  cornerPolygon?: ParsedParcelPolygon | null;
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

const FitPolygonBounds: React.FC<{ coords: [number, number][] | null }> = ({ coords }) => {
  const map = useMap();
  useEffect(() => {
    if (coords && coords.length >= 3) {
      map.fitBounds(L.latLngBounds(coords), { padding: [48, 48], maxZoom: 19 });
    }
  }, [coords, map]);
  return null;
};

const FitHotspotsTrigger: React.FC<{
  points: HeatmapPoint[];
  triggerCount: number;
}> = ({ points, triggerCount }) => {
  const map = useMap();
  useEffect(() => {
    if (triggerCount === 0 || points.length === 0) return;
    if (points.length === 1) {
      map.flyTo([points[0].lat, points[0].lng], 14, { duration: 0.7 });
      return;
    }
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [56, 56], maxZoom: 15 });
  }, [triggerCount, points, map]);
  return null;
};

export const LeafletMap: React.FC<LeafletMapProps> = ({ isRtl, boundaryPoints, cornerPolygon }) => {
  const { projects, governmentTransactions } = useApp();
  const { activeResolution, savedPlots, municipalityRefs, selectSavedPlot } =
    useSharjahGisStore();

  const [baseLayer, setBaseLayer] = useState<'satellite' | 'street'>('satellite');
  const [showMunicipalityHqs, setShowMunicipalityHqs] = useState(true);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [heatmapMode, setHeatmapMode] = useState<HeatmapMode>('all');
  const [heatmapOpacity, setHeatmapOpacity] = useState(0.75);
  const [fitHotspotsTick, setFitHotspotsTick] = useState(0);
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

  // Prefer exact imported WGS84 survey corners; otherwise fall back to metric boundaryPoints around centroid
  const realCornerLatLngs = useMemo<[number, number][] | null>(() => {
    if (!cornerPolygon || cornerPolygon.corners.length < 3) return null;
    return cornerPolygon.corners.map((c) => [c.lat, c.lng]);
  }, [cornerPolygon]);

  const geoPolygonCoords = useMemo<[number, number][] | null>(() => {
    if (realCornerLatLngs) return realCornerLatLngs;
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
  }, [realCornerLatLngs, boundaryPoints, activeResolution?.lat, activeResolution?.lng]);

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

  // Build real heatmap points strictly from geolocated projects, linked permit transactions, and saved plots
  const heatmapData = useMemo(() => {
    const projectCoords = new Map<string, { lat: number; lng: number }>();
    const constructionPts: HeatmapPoint[] = [];
    const permitPts: HeatmapPoint[] = [];
    const savedPts: HeatmapPoint[] = [];

    for (const prj of projects) {
      const lat = prj.gisData?.latitude;
      const lng = prj.gisData?.longitude;
      if (
        typeof lat !== 'number' ||
        typeof lng !== 'number' ||
        !Number.isFinite(lat) ||
        !Number.isFinite(lng) ||
        Math.abs(lat) < 0.1 ||
        Math.abs(lng) < 0.1
      ) {
        continue;
      }
      projectCoords.set(prj.id, { lat, lng });

      const statusWeight =
        prj.status === 'under_construction'
          ? 0.92
          : prj.status === 'permitting'
          ? 0.72
          : prj.status === 'suspended'
          ? 0.45
          : 0.28;

      constructionPts.push({ lat, lng, intensity: statusWeight, kind: 'construction' });

      if (prj.status === 'permitting') {
        permitPts.push({ lat, lng, intensity: 0.68, kind: 'permit' });
      }
    }

    for (const tx of governmentTransactions) {
      const coords = projectCoords.get(tx.projectId);
      if (!coords) continue;
      const txWeight =
        tx.status === 'action_required'
          ? 0.95
          : tx.status === 'in_review'
          ? 0.8
          : tx.status === 'pending_inspection'
          ? 0.75
          : 0.35;
      permitPts.push({ lat: coords.lat, lng: coords.lng, intensity: txWeight, kind: 'permit' });
    }

    for (const sp of savedPlots) {
      if (Number.isFinite(sp.lat) && Number.isFinite(sp.lng) && Math.abs(sp.lat) > 0.1) {
        savedPts.push({ lat: sp.lat, lng: sp.lng, intensity: 0.35, kind: 'saved_plot' });
      }
    }

    const activePoints =
      heatmapMode === 'construction'
        ? constructionPts
        : heatmapMode === 'permits'
        ? permitPts
        : [...constructionPts, ...permitPts, ...savedPts];

    return {
      activePoints,
      constructionCount: constructionPts.length,
      permitCount: permitPts.length,
      savedCount: savedPts.length,
    };
  }, [projects, governmentTransactions, savedPlots, heatmapMode]);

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
            onClick={() => {
              const next = !showHeatmap;
              setShowHeatmap(next);
              if (next && heatmapData.activePoints.length > 0) {
                setFitHotspotsTick((t) => t + 1);
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
              showHeatmap
                ? 'border-[#F43F5E] bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white shadow-sm shadow-rose-500/30'
                : 'border-rose-500/35 bg-rose-500/10 text-[#E11D48] dark:text-[#F43F5E] hover:bg-rose-500/15'
            }`}
          >
            <Flame className="w-3.5 h-3.5" />
            <span>{isRtl ? 'خريطة الكثافة الحرارية' : 'Heatmap Layer'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMunicipalityHqs((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
              showMunicipalityHqs
                ? 'border-cyan-500/50 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE]'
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

      {/* Compact Heatmap Controls Sub-bar */}
      {showHeatmap && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2 border-b border-slate-200 dark:border-[#1E2B44] bg-white dark:bg-[#060D1C] text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', labelAr: 'الكل (مشترك)', labelEn: 'Combined' },
                { id: 'construction', labelAr: 'كثافة التنفيذ', labelEn: 'Construction' },
                { id: 'permits', labelAr: 'التراخيص النشطة', labelEn: 'Active Permits' },
              ] as { id: HeatmapMode; labelAr: string; labelEn: string }[]
            ).map((mode) => {
              const active = heatmapMode === mode.id;
              return (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setHeatmapMode(mode.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold text-[11px] border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#F43F5E] bg-rose-500/15 text-[#E11D48] dark:text-[#F43F5E]'
                      : 'border-slate-200 dark:border-[#1E2E4A] text-slate-600 dark:text-slate-300 hover:border-cyan-400/50'
                  }`}
                >
                  {isRtl ? mode.labelAr : mode.labelEn}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setFitHotspotsTick((t) => t + 1)}
              disabled={heatmapData.activePoints.length === 0}
              className="ms-1 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] text-[11px] font-semibold hover:bg-cyan-500/20 disabled:opacity-40 cursor-pointer"
              title={isRtl ? 'تركيز الخريطة على مناطق الكثافة' : 'Fit map to hotspot zones'}
            >
              <Crosshair className="w-3 h-3" />
              <span>{isRtl ? 'عرض البؤر' : 'Fit Hotspots'}</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <span>{isRtl ? 'الشفافية' : 'Opacity'}</span>
              <input
                type="range"
                min={0.25}
                max={0.95}
                step={0.05}
                value={heatmapOpacity}
                onChange={(e) => setHeatmapOpacity(Number(e.target.value))}
                className="w-20 accent-[#F43F5E] cursor-pointer"
              />
            </label>
            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {heatmapData.constructionCount} {isRtl ? 'موقع' : 'sites'} · {heatmapData.permitCount}{' '}
              {isRtl ? 'ترخيص' : 'permits'}
            </span>
          </div>
        </div>
      )}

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
          <FitPolygonBounds coords={realCornerLatLngs} />
          <FitHotspotsTrigger points={heatmapData.activePoints} triggerCount={fitHotspotsTick} />
          <MapClickInspector onPick={(lat, lng) => setClickedPoint({ lat, lng })} />

          <HeatmapCanvasLayer
            points={heatmapData.activePoints}
            visible={showHeatmap}
            opacity={heatmapOpacity}
          />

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

          {/* Plot Footprint Overlay (exact WGS84 survey polygon when imported) */}
          {geoPolygonCoords && (
            <Polygon
              positions={geoPolygonCoords}
              pathOptions={{
                color: realCornerLatLngs ? '#f43f5e' : '#10b981',
                weight: realCornerLatLngs ? 3 : 2.5,
                fillColor: realCornerLatLngs ? '#e11d48' : '#059669',
                fillOpacity: realCornerLatLngs ? 0.22 : 0.3,
              }}
            />
          )}

          {/* Labeled Corner Pins for Imported Real Survey Polygon */}
          {cornerPolygon &&
            cornerPolygon.corners.map((corner) => (
              <Marker
                key={corner.id}
                position={[corner.lat, corner.lng]}
                icon={createPinIcon('#22d3ee', corner.label)}
              >
                <Popup>
                  <div className="text-xs space-y-1 min-w-[170px]" dir={isRtl ? 'rtl' : 'ltr'}>
                    <div className="font-bold text-rose-600">{corner.label}</div>
                    <div className="font-mono text-[11px]">
                      {corner.lat.toFixed(6)}, {corner.lng.toFixed(6)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-600">
                      E {corner.easting.toFixed(2)} / N {corner.northing.toFixed(2)}
                    </div>
                    <div className="text-[11px]">
                      {isRtl ? 'الضلع التالي:' : 'Next edge:'}{' '}
                      <strong className="font-mono">{corner.edgeLengthToNextM.toFixed(2)} m</strong>
                    </div>
                  </div>
                </Popup>
              </Marker>
            ))}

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
            <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E] inline-block" />
            {isRtl ? 'حدود مساحية حقيقية' : 'Survey Polygon'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE] inline-block" />
            {isRtl ? 'بلديات الشارقة (9)' : 'Municipalities (9)'}
          </span>
          {showHeatmap && (
            <span className="inline-flex items-center gap-2 font-semibold text-slate-700 dark:text-slate-200">
              <span>{isRtl ? 'كثافة:' : 'Density:'}</span>
              <span className="text-[10px] text-[#0891B2] dark:text-[#22D3EE]">
                {isRtl ? 'منخفضة' : 'Low'}
              </span>
              <span
                className="w-20 h-2.5 rounded-full inline-block border border-slate-300 dark:border-slate-700"
                style={{
                  background:
                    'linear-gradient(90deg, rgba(34,211,238,0.85) 0%, #0EA5E9 35%, #EC4899 70%, #F43F5E 88%, #E11D48 100%)',
                }}
              />
              <span className="text-[10px] text-[#E11D48] dark:text-[#F43F5E]">
                {isRtl ? 'مرتفعة' : 'Peak'}
              </span>
            </span>
          )}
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
