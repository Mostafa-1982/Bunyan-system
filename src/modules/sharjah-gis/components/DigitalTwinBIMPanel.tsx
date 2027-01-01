import React, { useMemo, useState } from 'react';
import { Box, Layers, Maximize2, Ruler } from 'lucide-react';
import { DigitalTwin3DScene, Parcel3DVertex } from './DigitalTwin3DScene';
import { CadastralResolutionResult } from '../types';
import type { ParsedParcelPolygon } from '../utils/parcelCornerParser';

interface DigitalTwinBIMPanelProps {
  language: 'ar' | 'en';
  result?: CadastralResolutionResult | null;
  projectPlotAreaSqM?: number;
  cornerPolygon?: ParsedParcelPolygon | null;
  onOpen3DBim?: () => void;
}

export const DigitalTwinBIMPanel: React.FC<DigitalTwinBIMPanelProps> = ({
  language,
  result,
  projectPlotAreaSqM,
  cornerPolygon = null,
  onOpen3DBim,
}) => {
  const isAr = language === 'ar';
  const defaultSide =
    projectPlotAreaSqM && projectPlotAreaSqM > 40
      ? Math.round(Math.sqrt(projectPlotAreaSqM))
      : 28;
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

  const polygonVertices = useMemo<Parcel3DVertex[] | null>(() => {
    if (!cornerPolygon || cornerPolygon.corners.length < 3) return null;
    return cornerPolygon.corners.map((c) => ({
      label: c.label,
      x: c.localX,
      y: c.localY,
    }));
  }, [cornerPolygon]);

  const effectiveLength = cornerPolygon ? cornerPolygon.boundingLengthM : plotLengthM;
  const effectiveWidth = cornerPolygon ? cornerPolygon.boundingWidthM : plotWidthM;
  const plotArea = cornerPolygon ? cornerPolygon.areaSqM : plotLengthM * plotWidthM;
  const buildableL = Math.max(0, effectiveLength - setbacks.sideLeft - setbacks.sideRight);
  const buildableW = Math.max(0, effectiveWidth - setbacks.front - setbacks.rear);
  const buildableArea = cornerPolygon
    ? Math.max(
        0,
        plotArea *
          Math.pow(
            Math.max(
              0.25,
              Math.min(
                0.96,
                1 -
                  ((setbacks.front + setbacks.rear + setbacks.sideLeft + setbacks.sideRight) / 2) /
                    Math.max(6, Math.min(effectiveLength, effectiveWidth))
              )
            ),
            2
          )
      )
    : buildableL * buildableW;

  return (
    <div className="rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] overflow-hidden shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/12 border border-cyan-500/30 text-[#0891B2] dark:text-[#22D3EE] flex items-center justify-center">
            <Box className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>{isAr ? 'التوأم الرقمي لقطعة الأرض (Digital Twin 3D)' : 'Land Parcel 3D Digital Twin'}</span>
              {cornerPolygon && (
                <span className="rounded-full border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 text-[10px] font-bold text-[#E11D48] dark:text-[#F43F5E]">
                  {isAr ? `حدود مساحية حقيقية (${cornerPolygon.corners.length} زوايا)` : `Real Survey (${cornerPolygon.corners.length} pts)`}
                </span>
              )}
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {cornerPolygon
                ? isAr
                  ? `المحيط: ${cornerPolygon.perimeterM.toFixed(1)} م · المساحة: ${cornerPolygon.areaSqM.toFixed(1)} م² (${cornerPolygon.areaSqFt.toFixed(0)} قدم²)`
                  : `Perimeter: ${cornerPolygon.perimeterM.toFixed(1)} m · Area: ${cornerPolygon.areaSqM.toFixed(1)} m²`
                : isAr
                ? 'يعرض حدود الأرض والارتدادات التنظيمية فقط — يمكنك استيراد زوايا الكروكي أعلاه لرسم الشكل الفعلي.'
                : 'Displays parcel boundary & setbacks only — import real corners above for exact shape.'}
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
            disabled={Boolean(cornerPolygon)}
            value={Math.round(effectiveLength * 10) / 10}
            onChange={(e) => setPlotLengthM(Math.max(10, Number(e.target.value)))}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono text-xs disabled:opacity-60"
          />
        </label>
        <label className="space-y-1">
          <span className="text-[10px] text-slate-500">{isAr ? 'عرض القطعة (م)' : 'Width (m)'}</span>
          <input
            type="number"
            min={10}
            max={200}
            disabled={Boolean(cornerPolygon)}
            value={Math.round(effectiveWidth * 10) / 10}
            onChange={(e) => setPlotWidthM(Math.max(10, Number(e.target.value)))}
            className="w-full h-8 px-2 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono text-xs disabled:opacity-60"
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
          plotLengthM={effectiveLength}
          plotWidthM={effectiveWidth}
          setbacks={setbacks}
          plotNumber={result?.plotNumber}
          showBuildEnvelope={showEnvelope}
          envelopeHeightM={envelopeHeightM}
          polygonVertices={polygonVertices}
        />
        <div className="absolute bottom-3 start-3 rounded-lg border border-[#1E2E4A] bg-[#0A1324]/85 px-3 py-1.5 text-[10px] text-slate-300 backdrop-blur-xs flex items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#F43F5E]" />
            {cornerPolygon
              ? isAr ? 'حدود الكروكي الحقيقية' : 'Real Survey Boundary'
              : isAr ? 'حدود القطعة' : 'Parcel Boundary'}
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
