import React, { useState } from 'react';
import { Box, Layers, Maximize2, Ruler } from 'lucide-react';
import { DigitalTwin3DScene } from './DigitalTwin3DScene';
import { CadastralResolutionResult } from '../types';

interface DigitalTwinBIMPanelProps {
  language: 'ar' | 'en';
  result?: CadastralResolutionResult | null;
  projectPlotAreaSqM?: number;
  onOpen3DBim?: () => void;
}

export const DigitalTwinBIMPanel: React.FC<DigitalTwinBIMPanelProps> = ({
  language,
  result,
  projectPlotAreaSqM,
  onOpen3DBim,
}) => {
  const isAr = language === 'ar';
  const defaultSide = projectPlotAreaSqM && projectPlotAreaSqM > 40 ? Math.round(Math.sqrt(projectPlotAreaSqM)) : 28;
  const [plotLengthM, setPlotLengthM] = useState<number>(Math.round(defaultSide * 1.15));
  const [plotWidthM, setPlotWidthM] = useState<number>(Math.round(defaultSide * 0.9));
  const [showEnvelope, setShowEnvelope] = useState<boolean>(false);
  const [envelopeHeightM, setEnvelopeHeightM] = useState<number>(7);

  const setbacks = result?.setbacks || {
    front: 3.0,
    rear: 2.0,
    sideLeft: 1.5,
    sideRight: 1.5,
  };

  const buildableL = Math.max(0, plotLengthM - setbacks.sideLeft - setbacks.sideRight);
  const buildableW = Math.max(0, plotWidthM - setbacks.front - setbacks.rear);
  const plotArea = plotLengthM * plotWidthM;
  const buildableArea = buildableL * buildableW;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/12 border border-cyan-500/30 text-[#0891B2] dark:text-[#22D3EE] flex items-center justify-center">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white">
              {isAr ? 'التوأم الرقمي لقطعة الأرض (Digital Twin 3D)' : 'Land Parcel 3D Digital Twin'}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isAr
                ? 'يعرض حدود الأرض والارتدادات التنظيمية فقط دون تخمين أي مجسم مبنى'
                : 'Displays parcel boundary & setbacks only without guessing building massing'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowEnvelope((v) => !v)}
            className={`h-8 px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              showEnvelope
                ? 'border-cyan-500/50 bg-cyan-500/15 text-[#0891B2] dark:text-[#22D3EE]'
                : 'border-slate-300 dark:border-[#1E2E4A] text-slate-700 dark:text-slate-200 hover:border-[#22D3EE]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isAr ? 'حجم البناء المسموح' : 'Buildable Envelope'}</span>
          </button>

          {onOpen3DBim && (
            <button
              type="button"
              onClick={onOpen3DBim}
              className="h-8 px-3 rounded-lg bg-gradient-to-l from-[#E11D48] to-[#F43F5E] text-white text-[11px] font-bold inline-flex items-center gap-1.5 hover:opacity-95 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>{isAr ? 'فتح عارض BIM الكامل' : 'Open Full BIM Viewer'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 px-5 py-3 border-b border-slate-200 dark:border-[#1E2E4A] text-xs bg-white dark:bg-[#0A1324]">
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500 flex items-center gap-1">
            <Ruler className="w-3 h-3 text-[#F43F5E]" /> {isAr ? 'طول القطعة (م)' : 'Length (m)'}
          </span>
          <input
            type="number"
            min={10}
            max={200}
            value={plotLengthM}
            onChange={(e) => setPlotLengthM(Math.max(10, Number(e.target.value)))}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono text-xs"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isAr ? 'عرض القطعة (م)' : 'Width (m)'}</span>
          <input
            type="number"
            min={10}
            max={200}
            value={plotWidthM}
            onChange={(e) => setPlotWidthM(Math.max(10, Number(e.target.value)))}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono text-xs"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isAr ? 'ارتفاع الغلاف (م)' : 'Envelope H (m)'}</span>
          <input
            type="number"
            min={3}
            max={40}
            value={envelopeHeightM}
            onChange={(e) => setEnvelopeHeightM(Math.max(3, Number(e.target.value)))}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono text-xs"
          />
        </label>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2.5 py-1.5">
          <span className="text-[10px] text-slate-500 block">{isAr ? 'مساحة الأرض' : 'Plot Area'}</span>
          <span className="font-mono font-bold text-[#F43F5E]">{Math.round(plotArea)} m²</span>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-2.5 py-1.5">
          <span className="text-[10px] text-slate-500 block">{isAr ? 'المساحة بعد الارتداد' : 'Net Buildable'}</span>
          <span className="font-mono font-bold text-[#22D3EE]">{Math.round(buildableArea)} m²</span>
        </div>
      </div>

      {/* 3D Canvas */}
      <div className="relative h-[400px] bg-[#040914]">
        <DigitalTwin3DScene
          plotLengthM={plotLengthM}
          plotWidthM={plotWidthM}
          setbacks={setbacks}
          plotNumber={result?.plotNumber}
          showBuildEnvelope={showEnvelope}
          envelopeHeightM={envelopeHeightM}
        />
        <div className="absolute bottom-3 start-3 rounded-lg border border-[#1E2E4A] bg-[#0A1324]/85 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-xs flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" />
            {isAr ? 'حدود القطعة' : 'Parcel Boundary'}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE]" />
            {isAr ? 'حدود الارتدادات' : 'Setback Line'}
          </span>
        </div>
      </div>
    </div>
  );
};
