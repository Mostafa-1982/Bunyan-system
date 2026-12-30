import React, { useMemo, useState } from 'react';
import { Box, X } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { latLngToUTM } from '../utils/coordinateConversion';
import { getZoningInfo } from '../data/zoningData';
import { DigitalTwin3DScene } from './DigitalTwin3DScene';

type TwinViewMode = 'live_3d' | 'bim_tower' | 'command_twin' | 'tablet_hologram';

interface TwinImagePreset {
  id: Exclude<TwinViewMode, 'live_3d'>;
  labelAr: string;
  labelEn: string;
  imageSrc: string;
  captionAr: string;
  captionEn: string;
}

const TWIN_IMAGE_PRESETS: readonly TwinImagePreset[] = [
  {
    id: 'bim_tower',
    labelAr: 'تحليل BIM',
    labelEn: 'BIM Tower',
    imageSrc: '/assets/aistudio/deepseek_20261125_9767ef_0a9e4170.png',
    captionAr: 'إسقاط ثلاثي الأبعاد للارتفاعات والارتدادات الهندسية فوق المخطط المساحي',
    captionEn: '3D holographic elevation & structural setback projection on survey blueprint',
  },
  {
    id: 'command_twin',
    labelAr: 'التوأم الرقمي',
    labelEn: 'Digital Twin',
    imageSrc: '/assets/aistudio/deepseek_20261125_f576cd_1c2e16fc.png',
    captionAr: 'مركز القيادة المكاني والربط المرجعي مع البلديات التسع في الشارقة',
    captionEn: 'Spatial command twin synchronized with the 9 Sharjah municipalities',
  },
  {
    id: 'tablet_hologram',
    labelAr: 'ميداني',
    labelEn: 'Field View',
    imageSrc: '/assets/aistudio/deepseek_20261125_5af7ac_9b466bde.png',
    captionAr: 'معاينة القطعة ميدانياً بتقنية الهولوغرام وإحداثيات UTM Zone 40N',
    captionEn: 'On-site field hologram view coupled with live UTM Zone 40N coordinates',
  },
];

export const DigitalTwinBIMPanel: React.FC = () => {
  const { language, activeResult, selectedMunicipality } = useAppStore();
  const isAr = language === 'ar';
  const [activeMode, setActiveMode] = useState<TwinViewMode>('live_3d');
  const [imageFailed, setImageFailed] = useState<Record<string, boolean>>({});
  const [isExpanded, setIsExpanded] = useState(false);

  const currentImagePreset = useMemo(
    () => TWIN_IMAGE_PRESETS.find((p) => p.id === activeMode) || TWIN_IMAGE_PRESETS[0],
    [activeMode]
  );

  // Real telemetry strictly derived from activeResult or Emirate Sharjah reference
  const displayCoords = useMemo(() => {
    const lat = activeResult ? activeResult.lat : 25.346;
    const lng = activeResult ? activeResult.lng : 55.394;
    const utm = latLngToUTM(lat, lng);
    return { lat, lng, utm };
  }, [activeResult]);

  const activeZoning = useMemo(() => {
    if (!activeResult) return null;
    return getZoningInfo(activeResult.municipality, activeResult.community);
  }, [activeResult]);

  const isLive3D = activeMode === 'live_3d';
  const isBroken = !isLive3D && !!imageFailed[currentImagePreset.id];

  const tabBar = (
    <div className="inline-flex items-center gap-1 p-1 rounded-xl border border-cyan-400/25" style={{ backgroundColor: 'rgba(5, 13, 30, 0.92)' }}>
      <button
        type="button"
        onClick={() => setActiveMode('live_3d')}
        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
          isLive3D
            ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-400/60'
            : 'text-slate-300 hover:text-white border border-transparent'
        }`}
      >
        {isAr ? 'مجسم 3D تفاعلي' : 'Live 3D'}
      </button>
      {TWIN_IMAGE_PRESETS.map((preset) => {
        const active = preset.id === activeMode;
        return (
          <button
            key={preset.id}
            type="button"
            onClick={() => setActiveMode(preset.id)}
            className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              active
                ? 'bg-cyan-500/25 text-cyan-200 border border-cyan-400/50'
                : 'text-slate-300 hover:text-white border border-transparent'
            }`}
          >
            {isAr ? preset.labelAr : preset.labelEn}
          </button>
        );
      })}
    </div>
  );

  return (
    <>
      <div className="relative h-full min-h-[340px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-cyan-400/25 bg-[#040914] shadow-2xl flex flex-col justify-between">
        {/* Top Interactive Mode Switcher & Minimal Readout Tag */}
        <div className="absolute top-3 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto">{tabBar}</div>
          <span
            style={{ backgroundColor: 'rgba(5, 13, 30, 0.9)' }}
            className="text-[10px] font-mono font-bold text-amber-300 tracking-wide px-2.5 py-1 rounded-lg border border-amber-400/30 whitespace-nowrap shrink-0"
          >
            {activeResult
              ? `${isAr ? 'قطعة' : 'Plot'} ${activeResult.plotNumber} · E${displayCoords.utm.easting.toFixed(0)}`
              : selectedMunicipality
              ? selectedMunicipality
              : 'EPSG:32640 · 40N'}
          </span>
        </div>

        {/* Main Viewport: Interactive Three.js 3D Digital Twin OR Preserved Reference Views */}
        {isLive3D ? (
          <div className="relative w-full h-full min-h-[340px] lg:min-h-[380px]">
            <DigitalTwin3DScene
              activeResult={activeResult}
              language={language}
              zoningCategory={activeZoning?.categoryAr || ''}
              isExpanded={false}
              onToggleExpand={() => setIsExpanded(true)}
            />
          </div>
        ) : (
          <div className="relative w-full h-full min-h-[340px] lg:min-h-[380px] flex flex-col justify-end">
            {!isBroken ? (
              <img
                src={currentImagePreset.imageSrc}
                alt={isAr ? currentImagePreset.captionAr : currentImagePreset.captionEn}
                referrerPolicy="no-referrer"
                onError={() =>
                  setImageFailed((prev) => ({ ...prev, [currentImagePreset.id]: true }))
                }
                className="absolute inset-0 w-full h-full object-cover object-center"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-[#061228] via-[#0B1D3F] to-[#040914] flex flex-col items-center justify-center p-6 text-center">
                <Box className="w-12 h-12 text-cyan-400/70 mb-2" />
                <span className="text-xs font-bold text-cyan-200">
                  {isAr ? currentImagePreset.labelAr : currentImagePreset.labelEn}
                </span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#030712]/90 via-transparent to-[#030712]/55 pointer-events-none" />
            <div className="relative z-10 p-3.5 text-[11px] text-slate-200 flex items-center justify-between gap-2">
              <span className="truncate">
                {isAr ? currentImagePreset.captionAr : currentImagePreset.captionEn}
              </span>
              <span className="font-mono text-[10px] text-cyan-300 shrink-0 direction-ltr">
                {displayCoords.lat.toFixed(4)}, {displayCoords.lng.toFixed(4)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Full-Viewport Expandable 3D Digital Twin Modal */}
      {isExpanded && (
        <div
          className="fixed inset-0 z-[90] w-screen h-screen bg-[#040914] flex flex-col"
          role="dialog"
          aria-modal="true"
        >
          <div className="absolute top-3 inset-x-4 z-30 flex items-center justify-between gap-3 pointer-events-none">
            <div
              style={{ backgroundColor: 'rgba(5, 13, 30, 0.92)' }}
              className="pointer-events-auto px-3.5 py-2 rounded-xl border border-cyan-400/30 text-xs font-bold text-white flex items-center gap-2"
            >
              <Box className="w-4 h-4 text-cyan-400" />
              <span>
                {activeResult
                  ? `${isAr ? 'التوأم الرقمي — قطعة' : 'Digital Twin — Plot'} ${activeResult.plotNumber} · ${activeResult.community}`
                  : isAr
                  ? 'التوأم الرقمي ثلاثي الأبعاد — إمارة الشارقة'
                  : 'Sharjah 3D Digital Twin'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              style={{ backgroundColor: 'rgba(5, 13, 30, 0.92)' }}
              className="pointer-events-auto p-2 rounded-xl border border-cyan-400/30 text-slate-200 hover:text-white cursor-pointer"
              title={isAr ? 'إغلاق العرض الموسع' : 'Close Expanded View'}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 w-full h-full">
            <DigitalTwin3DScene
              activeResult={activeResult}
              language={language}
              zoningCategory={activeZoning?.categoryAr || ''}
              isExpanded={true}
              onToggleExpand={() => setIsExpanded(false)}
            />
          </div>
        </div>
      )}
    </>
  );
};
