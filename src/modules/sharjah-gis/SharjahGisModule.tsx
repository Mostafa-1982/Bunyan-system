import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Box,
  Edit3,
  Building2,
  ArrowLeftRight,
  Navigation,
  Search,
  RefreshCw,
} from 'lucide-react';
import { Project } from '../../types';
import { useApp } from '../../context/AppContext';
import { useSharjahGisStore } from './store/useAppStore';
import { PlotForm } from './components/PlotForm';
import { ResultCard } from './components/ResultCard';
import { LeafletMap } from './components/LeafletMap';
import { DigitalTwinBIMPanel } from './components/DigitalTwinBIMPanel';
import { CoordinateEditor } from './components/CoordinateEditor';
import { MunicipalitiesSection } from './components/MunicipalitiesSection';
import { CoordinateConverterModal } from './components/CoordinateConverterModal';
import { GPSLocationModal } from './components/GPSLocationModal';
import { CadastralResolutionResult } from './types';
import { getZoningInfo } from '../../data/zoningData';
import { evaluateMunicipalSpatialComparison } from '../../utils/spatialDistance';
import { ParcelCornerImporter } from './components/ParcelCornerImporter';
import {
  ParsedParcelPolygon,
  buildParcelPolygonFromWgs84,
} from './utils/parcelCornerParser';

interface SharjahGisModuleProps {
  selectedProject?: Project | null;
  onOpen3DBim?: () => void;
}

type GisSubTab = 'explorer' | 'digital_twin' | 'editor' | 'municipalities';

export const SharjahGisModule: React.FC<SharjahGisModuleProps> = ({
  selectedProject: propProject,
  onOpen3DBim,
}) => {
  const {
    language,
    selectedProject: ctxProject,
    projects,
    setSelectedProject,
    setActiveTab,
    updateProject,
    verifyProjectCloudSync,
    currentUser,
  } = useApp();
  const isRtl = language === 'ar';
  const activeProject = propProject ?? ctxProject ?? null;
  const isReadOnlyRole = currentUser?.role === 'accountant';

  const {
    selectedMunicipality,
    selectedCommunity,
    plotNumberInput,
    activeResolution,
    syncFromProject,
    setSearchInputs,
    loadUserState,
    executeSearch,
  } = useSharjahGisStore();

  const [subTab, setSubTab] = useState<GisSubTab>('explorer');
  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [isGpsOpen, setIsGpsOpen] = useState(false);
  const [syncToast, setSyncToast] = useState<{ tone: 'ok' | 'warn' | 'err'; text: string } | null>(null);
  const [cornerPolygon, setCornerPolygon] = useState<ParsedParcelPolygon | null>(null);

  useEffect(() => {
    void loadUserState();
  }, [loadUserState]);

  // Automatically pass plotNumber, district/community, and municipality from active project
  useEffect(() => {
    if (activeProject) {
      syncFromProject(activeProject);
    }
  }, [
    activeProject?.id,
    activeProject?.gisData?.plotNumber,
    activeProject?.gisData?.sectorName,
    activeProject?.gisData?.emirate,
    activeProject?.gisData?.latitude,
    activeProject?.gisData?.longitude,
    syncFromProject,
  ]);

  // Hydrate real parcel corner coordinates from activeProject.gisData if previously saved
  useEffect(() => {
    const savedCorners = activeProject?.gisData?.cornerCoordinates;
    if (Array.isArray(savedCorners) && savedCorners.length >= 3) {
      const rebuilt = buildParcelPolygonFromWgs84(
        savedCorners.map((c) => ({ label: c.label, lat: c.lat, lng: c.lng })),
        activeProject?.gisData?.cornerSourceFormat || 'manual',
        selectedMunicipality
      );
      if (rebuilt.ok && rebuilt.polygon) {
        setCornerPolygon(rebuilt.polygon);
        return;
      }
    }
    setCornerPolygon(null);
  }, [activeProject?.id, activeProject?.gisData?.cornerCoordinates, activeProject?.gisData?.cornerSourceFormat, selectedMunicipality]);

  const showToast = (tone: 'ok' | 'warn' | 'err', text: string, ms = 5000) => {
    setSyncToast({ tone, text });
    setTimeout(() => setSyncToast(null), ms);
  };

  const handleSyncPolygonToProject = async (polygon: ParsedParcelPolygon) => {
    if (!activeProject || isReadOnlyRole) return;
    try {
      await updateProject(activeProject.id, {
        gisData: {
          ...activeProject.gisData,
          latitude: polygon.centroidLat,
          longitude: polygon.centroidLng,
          utmEasting: polygon.centroidEasting,
          utmNorthing: polygon.centroidNorthing,
          plotAreaSqM: polygon.areaSqM,
          plotAreaSqFt: polygon.areaSqFt,
          boundaryPoints: polygon.corners.map((c) => ({ x: c.localX, y: c.localY })),
          cornerCoordinates: polygon.corners.map((c) => ({
            label: c.label,
            lat: c.lat,
            lng: c.lng,
            easting: c.easting,
            northing: c.northing,
          })),
          cornerSourceFormat: polygon.sourceFormat,
          coordinateSource: 'survey_croquis',
          reliabilityStatus: 'SURVEY VERIFIED',
        },
      });
      const verify = await verifyProjectCloudSync(activeProject.id);
      if (verify.ok) {
        showToast(
          'ok',
          isRtl
            ? `تم اعتماد ${polygon.corners.length} زوايا حقيقية (${polygon.areaSqM.toFixed(1)} م²) وتأكيد الحفظ على خادم Google Cloud ✓`
            : `Saved ${polygon.corners.length} real parcel corners (${polygon.areaSqM.toFixed(1)} m²) & verified on Google Cloud ✓`
        );
      } else if (verify.status === 'local_only' || verify.status === 'offline') {
        showToast(
          'warn',
          isRtl
            ? `تم حفظ ${polygon.corners.length} زوايا محلياً فقط — ${verify.messageAr}`
            : `Saved ${polygon.corners.length} corners locally only — ${verify.messageEn}`,
          6000
        );
      } else {
        showToast(
          'err',
          isRtl
            ? `تم حفظ ${polygon.corners.length} زوايا محلياً لكن فشل التأكيد السحابي — ${verify.messageAr}`
            : `Saved locally, but cloud confirmation failed — ${verify.messageEn}`,
          6500
        );
      }
    } catch (err: any) {
      const reason = err?.message || (isRtl ? 'خطأ غير متوقع' : 'Unexpected error');
      showToast(
        'err',
        isRtl
          ? `فشل حفظ زوايا القطعة: ${reason}`
          : `Failed to save parcel corners: ${reason}`,
        6500
      );
    }
  };

  const handleSyncToProject = async (res: CadastralResolutionResult) => {
    if (!activeProject) {
      showToast(
        'warn',
        isRtl ? 'اختر مشروعاً أولاً لمزامنة إحداثيات القطعة.' : 'Select a project first to sync coordinates.',
        3500
      );
      return;
    }

    try {
      await updateProject(activeProject.id, {
        gisData: {
          ...activeProject.gisData,
          plotNumber: res.plotNumber,
          sectorName: res.community,
          emirate: res.municipality,
          latitude: res.lat ?? activeProject.gisData?.latitude,
          longitude: res.lng ?? activeProject.gisData?.longitude,
          utmEasting: res.easting ?? activeProject.gisData?.utmEasting,
          utmNorthing: res.northing ?? activeProject.gisData?.utmNorthing,
          zoning: res.zoningLabelAr || activeProject.gisData?.zoning || '',
          setbacks: res.setbacks,
          coordinateSource:
            res.classification === 'cadastral_plot'
              ? 'municipality_gis'
              : activeProject.gisData?.coordinateSource,
          reliabilityStatus: activeProject.gisData?.reliabilityStatus,
        },
      });
      const verify = await verifyProjectCloudSync(activeProject.id);
      if (verify.ok) {
        showToast(
          'ok',
          isRtl
            ? `تم ربط القطعة ${res.plotNumber} (${res.community}) وتأكيد الحفظ على خادم Google Cloud ✓`
            : `Synced Plot ${res.plotNumber} (${res.community}) & verified on Google Cloud ✓`
        );
      } else if (verify.status === 'local_only' || verify.status === 'offline') {
        showToast(
          'warn',
          isRtl
            ? `تم ربط القطعة ${res.plotNumber} محلياً فقط — ${verify.messageAr}`
            : `Linked Plot ${res.plotNumber} locally only — ${verify.messageEn}`,
          6000
        );
      } else {
        showToast(
          'err',
          isRtl
            ? `تم ربط القطعة ${res.plotNumber} محلياً لكن فشل التأكيد السحابي — ${verify.messageAr}`
            : `Linked locally, but cloud confirmation failed — ${verify.messageEn}`,
          6500
        );
      }
    } catch (err: any) {
      const reason = err?.message || (isRtl ? 'خطأ غير متوقع' : 'Unexpected error');
      showToast(
        'err',
        isRtl ? `تعذر تحديث بيانات المشروع الآن: ${reason}` : `Could not update project GIS data: ${reason}`,
        6500
      );
    }
  };

  const handleOpenFullBim = () => {
    if (onOpen3DBim) {
      onOpen3DBim();
    } else {
      setActiveTab('bim3d');
    }
  };

  const handleSelectMunicipalityCard = (canonicalMunicipality: string) => {
    setSearchInputs(canonicalMunicipality, selectedCommunity, plotNumberInput);
    setSubTab('explorer');
    setTimeout(() => {
      executeSearch(canonicalMunicipality, undefined, plotNumberInput);
    }, 60);
  };

  const zoningInfo = getZoningInfo(
    activeResolution?.municipality || selectedMunicipality,
    activeResolution?.community || selectedCommunity
  );
  const spatialComparison =
    activeResolution?.lat != null && activeResolution?.lng != null
      ? evaluateMunicipalSpatialComparison(
          activeResolution.municipality,
          activeResolution.lat,
          activeResolution.lng
        )
      : null;

  const tabs: Array<{ id: GisSubTab; labelAr: string; labelEn: string; icon: React.ElementType }> = [
    { id: 'explorer', labelAr: 'البحث والخريطة الحية', labelEn: 'Search & Live Map', icon: Search },
    { id: 'digital_twin', labelAr: 'التوأم الرقمي 3D', labelEn: '3D Digital Twin', icon: Box },
    { id: 'editor', labelAr: 'محرر الإحداثيات والسجل', labelEn: 'Coordinate Editor & Log', icon: Edit3 },
    { id: 'municipalities', labelAr: 'بلديات الشارقة (9)', labelEn: 'Municipalities (9)', icon: Building2 },
  ];

  return (
    <div dir={isRtl ? 'rtl' : 'ltr'} className="space-y-5">
      {/* Compact Executive Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] p-4 sm:p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-11 w-11 rounded-xl bg-gradient-to-br from-[#E11D48] to-[#F43F5E] text-white flex items-center justify-center shadow-lg shadow-rose-500/25 shrink-0">
              <MapPin className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white truncate">
                {isRtl
                  ? 'مستكشف التوأم الرقمي وقطع الأراضي — الشارقة'
                  : 'Digital Twin & Land Plot Explorer — Sharjah'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                {isRtl
                  ? '9 بلديات · 112 منطقة · تحويل فوري WGS84 ↔ UTM Zone 40N · معاينة حدود القطعة 3D'
                  : '9 Municipalities · 112 Communities · Live WGS84 ↔ UTM 40N · 3D Parcel Preview'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {projects.length > 0 && (
              <select
                value={activeProject?.id || ''}
                onChange={(e) => {
                  const found = projects.find((p) => p.id === e.target.value) || null;
                  setSelectedProject(found);
                }}
                className="h-9 px-3 rounded-xl border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] text-xs font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#F43F5E]"
              >
                <option value="">{isRtl ? 'اختر مشروعاً لمزامنة القطعة' : 'Select project to sync'}</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                    {p.gisData?.plotNumber ? ` (${p.gisData.plotNumber})` : ''}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => setIsConverterOpen(true)}
              className="h-9 px-3 rounded-xl border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] hover:bg-cyan-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{isRtl ? 'محوّل UTM' : 'UTM Converter'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsGpsOpen(true)}
              className="h-9 px-3 rounded-xl bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-rose-500/25 hover:opacity-95 transition-opacity cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>GPS</span>
            </button>
          </div>
        </div>

        {/* Sub Navigation Tabs */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-200 dark:border-[#1E2E4A] pt-3.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white shadow-sm shadow-rose-500/25'
                    : 'border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] text-slate-600 dark:text-slate-300 hover:border-[#22D3EE]/50 hover:text-[#0891B2] dark:hover:text-[#22D3EE]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{isRtl ? tab.labelAr : tab.labelEn}</span>
              </button>
            );
          })}

          {activeProject?.gisData?.plotNumber && (
            <div className="ms-auto hidden md:inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-[#0891B2] dark:text-[#22D3EE]">
              <RefreshCw className="w-3 h-3" />
              <span>
                {isRtl ? 'مرتبط بالقطعة:' : 'Linked Plot:'}{' '}
                <strong className="font-mono">{activeProject.gisData.plotNumber}</strong>
                {activeProject.gisData.sectorName ? ` · ${activeProject.gisData.sectorName}` : ''}
              </span>
            </div>
          )}
        </div>
      </div>

      {syncToast && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
            syncToast.tone === 'ok'
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : syncToast.tone === 'warn'
              ? 'border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-300'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          {syncToast.text}
        </div>
      )}

      {/* Main Content Area */}
      {subTab === 'explorer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 space-y-5">
            <PlotForm isRtl={isRtl} onSyncToProject={handleSyncToProject} />
            <ResultCard isRtl={isRtl} project={activeProject} />
            <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] p-4 text-xs space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="font-bold text-[#0891B2] dark:text-[#22D3EE]">
                  {isRtl ? 'مؤشر التنظيم والارتدادات والجوار الاسترشادي' : 'Indicative Zoning, Setbacks & Surroundings'}
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full border border-rose-500/30 bg-rose-500/10 text-[#E11D48] dark:text-[#F43F5E]">
                  {isRtl ? zoningInfo.classificationLabelAr : zoningInfo.classificationLabelEn}
                </span>
              </div>
              <div className="font-bold text-slate-900 dark:text-slate-100">
                {isRtl ? zoningInfo.categoryAr : zoningInfo.categoryEn}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2.5 py-2">
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                    {isRtl ? 'المساحة الشائعة' : 'Typical Area'}
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {isRtl ? zoningInfo.typicalAreaAr : zoningInfo.typicalAreaEn}
                  </span>
                </div>
                <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2.5 py-2">
                  <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                    {isRtl ? 'الارتفاع الاسترشادي' : 'Height Guidance'}
                  </span>
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {isRtl ? zoningInfo.heightPermitAr : zoningInfo.heightPermitEn}
                  </span>
                </div>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2.5 py-2 text-[11px]">
                <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                  {isRtl ? 'الارتدادات التنظيمية' : 'Setbacks'}
                </span>
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {isRtl ? zoningInfo.setbacksAr : zoningInfo.setbacksEn}
                </span>
              </div>
              {spatialComparison?.hasReference && spatialComparison.reference && (
                <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/5 px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-700 dark:text-slate-200">
                    {isRtl ? spatialComparison.advisoryMessageAr : spatialComparison.advisoryMessageEn}
                  </span>
                  <a
                    href={spatialComparison.reference.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0891B2] dark:text-[#22D3EE] font-bold hover:underline shrink-0"
                  >
                    {isRtl ? 'موقع مبنى البلدية' : 'HQ Maps Link'}
                  </a>
                </div>
              )}
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                {isRtl ? zoningInfo.notesAr : zoningInfo.notesEn}
              </p>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-5">
            <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] p-3 shadow-sm overflow-hidden">
              <LeafletMap
                isRtl={isRtl}
                boundaryPoints={activeProject?.gisData?.boundaryPoints}
                cornerPolygon={cornerPolygon}
              />
            </div>

            <ParcelCornerImporter
              isRtl={isRtl}
              municipality={activeResolution?.municipality || selectedMunicipality}
              community={activeResolution?.community || selectedCommunity}
              plotNumber={activeResolution?.plotNumber || plotNumberInput}
              activePolygon={cornerPolygon}
              onApplyPolygon={setCornerPolygon}
              onSyncPolygonToProject={handleSyncPolygonToProject}
              hasActiveProject={Boolean(activeProject)}
              readOnly={isReadOnlyRole}
            />

            <DigitalTwinBIMPanel
              language={language}
              result={activeResolution}
              projectPlotAreaSqM={cornerPolygon?.areaSqM ?? activeProject?.gisData?.plotAreaSqM}
              cornerPolygon={cornerPolygon}
              onOpen3DBim={handleOpenFullBim}
            />
          </div>
        </div>
      )}

      {subTab === 'digital_twin' && (
        <div className="space-y-5">
          <ParcelCornerImporter
            isRtl={isRtl}
            municipality={activeResolution?.municipality || selectedMunicipality}
            community={activeResolution?.community || selectedCommunity}
            plotNumber={activeResolution?.plotNumber || plotNumberInput}
            activePolygon={cornerPolygon}
            onApplyPolygon={setCornerPolygon}
            onSyncPolygonToProject={handleSyncPolygonToProject}
            hasActiveProject={Boolean(activeProject)}
            readOnly={isReadOnlyRole}
          />
          <DigitalTwinBIMPanel
            language={language}
            result={activeResolution}
            projectPlotAreaSqM={cornerPolygon?.areaSqM ?? activeProject?.gisData?.plotAreaSqM}
            cornerPolygon={cornerPolygon}
            onOpen3DBim={handleOpenFullBim}
          />
        </div>
      )}

      {subTab === 'editor' && <CoordinateEditor isRtl={isRtl} />}

      {subTab === 'municipalities' && (
        <MunicipalitiesSection
          language={language}
          activeMunicipality={selectedMunicipality}
          onSelectMunicipality={handleSelectMunicipalityCard}
        />
      )}

      {/* Modals */}
      <CoordinateConverterModal
        isOpen={isConverterOpen}
        onClose={() => setIsConverterOpen(false)}
        language={language}
        initialLat={activeResolution?.lat ?? 25.270531}
        initialLng={activeResolution?.lng ?? 55.692387}
      />

      <GPSLocationModal
        isOpen={isGpsOpen}
        onClose={() => setIsGpsOpen(false)}
        language={language}
      />
    </div>
  );
};
