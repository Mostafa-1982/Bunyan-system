import React, { useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { MUNICIPALITIES_DATA } from '../data/sharjahData';
import { DigitalTwinBIMPanel } from './DigitalTwinBIMPanel';
import {
  Compass,
  Building2,
  Layers,
  Calculator,
  ArrowDown,
  Globe2,
  MapPin,
  Edit3,
} from 'lucide-react';

interface HeroSectionProps {
  onOpenConverter: () => void;
  onOpenCoverage: () => void;
}

export const HeroSection: React.FC<HeroSectionProps> = ({
  onOpenConverter,
  onOpenCoverage,
}) => {
  const { language, openCoordinateEditor } = useAppStore();
  const isAr = language === 'ar';

  // Dynamic metrics strictly from the canonical database
  const municipalityCount = useMemo(() => Object.keys(MUNICIPALITIES_DATA).length, []);
  const communityCount = useMemo(
    () => Object.values(MUNICIPALITIES_DATA).flat().length,
    []
  );

  const scrollToSearch = () => {
    const el = document.getElementById('search-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#061830] via-[#041022] to-[#030712] text-white p-5 sm:p-7 md:p-8 border border-cyan-500/20 shadow-2xl gis-grid-pattern twin-glass-accent-top">
      {/* Subtle Architectural Cyan & Gold Ambient Glow */}
      <div
        className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-amber-500/10 blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-stretch">
        {/* Command Narrative & Geodetic Matrix (7 Columns) */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
          {/* Clean Unboxed Metadata Line */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300 border-b border-cyan-400/15 pb-3.5">
            <span className="font-bold text-cyan-300">
              {isAr ? 'التوأم الرقمي والمساحة الجغرافية' : 'Geospatial Digital Twin'}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="text-amber-300 font-semibold">
              {isAr ? 'إمارة الشارقة' : 'Emirate of Sharjah'}
            </span>
            <span aria-hidden="true" className="text-slate-500">·</span>
            <span className="font-mono text-slate-300 tabular-nums">
              WGS84 / UTM 40N
            </span>
          </div>

          {/* Hero Headline & Narrative */}
          <div className="space-y-3">
            <h1 className="text-2xl sm:text-3xl md:text-[2.35rem] font-black text-white tracking-tight leading-snug">
              {isAr
                ? 'مستكشف التوأم الرقمي وقطع الأراضي المساحية'
                : 'Digital Twin & Cadastral Land Plot Explorer'}
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed max-w-2xl">
              {isAr
                ? 'منظومة ذكية لاستكشاف قطع الأراضي ومباني البلديات التسع في إمارة الشارقة، مع ربط إحداثيات WGS84 وUTM Zone 40N ومعاينة التوأم الرقمي ومؤشرات BIM الاسترشادية.'
                : 'High-precision cadastral explorer linking Sharjah land plots and all 9 municipal HQs with dual WGS84 ↔ UTM Zone 40N conversion and interactive BIM Digital Twin visualization.'}
            </p>
          </div>

          {/* Glassmorphic 4-Tile Geodetic Telemetry Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
            <div className="p-3 sm:p-3.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-cyan-400/20 hover:border-cyan-400/45 transition flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-300 text-xs mb-1">
                <span className="font-semibold">{isAr ? 'البلديات' : 'Municipalities'}</span>
                <Building2 className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-black font-mono text-white tabular-nums">
                {municipalityCount}
              </div>
              <div className="text-[10px] text-cyan-200/80 mt-1">
                {isAr ? 'نطاق إقليمي كامل' : 'Full Emirate Scope'}
              </div>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-cyan-400/20 hover:border-cyan-400/45 transition flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-300 text-xs mb-1">
                <span className="font-semibold">{isAr ? 'الضواحي' : 'Communities'}</span>
                <MapPin className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-black font-mono text-white tabular-nums">
                {communityCount}
              </div>
              <div className="text-[10px] text-cyan-200/80 mt-1">
                {isAr ? 'عزل بلدي صارم' : 'Strict Isolation'}
              </div>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-cyan-400/20 hover:border-cyan-400/45 transition flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-300 text-xs mb-1">
                <span className="font-semibold">{isAr ? 'الإسناد' : 'Datum'}</span>
                <Globe2 className="w-4 h-4 text-cyan-300" />
              </div>
              <div className="text-base font-bold font-mono text-white">
                WGS84
              </div>
              <div className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">
                EPSG:4326
              </div>
            </div>

            <div className="p-3 sm:p-3.5 rounded-xl bg-white/[0.04] backdrop-blur-md border border-amber-400/25 hover:border-amber-400/50 transition flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-300 text-xs mb-1">
                <span className="font-semibold">{isAr ? 'الإسقاط' : 'Projection'}</span>
                <Layers className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-base font-bold font-mono text-white">
                UTM 40N
              </div>
              <div className="text-[10px] text-slate-400 mt-1 font-mono tabular-nums">
                EPSG:32640
              </div>
            </div>
          </div>

          {/* Action Command Row */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs pt-1">
            <button
              type="button"
              onClick={scrollToSearch}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-sky-500 hover:from-cyan-500 hover:to-sky-400 text-slate-950 font-extrabold flex items-center gap-2 shadow-lg shadow-cyan-500/20 transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>{isAr ? 'بدء الاستعلام المساحي' : 'Start Cadastral Query'}</span>
              <ArrowDown className="w-3.5 h-3.5 opacity-80" />
            </button>

            <button
              type="button"
              onClick={() => openCoordinateEditor()}
              className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-bold border border-amber-400/35 flex items-center gap-2 backdrop-blur-sm transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Edit3 className="w-4 h-4 text-amber-400" />
              <span>{isAr ? 'تعديل الإحداثيات' : 'Edit Coordinates'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenConverter}
              className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white font-bold border border-cyan-400/25 flex items-center gap-2 backdrop-blur-sm transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calculator className="w-4 h-4 text-cyan-300" />
              <span>{isAr ? 'محول الإحداثيات' : 'Converter'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenCoverage}
              className="px-3.5 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 font-bold border border-white/15 flex items-center gap-2 backdrop-blur-sm transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Building2 className="w-4 h-4 text-amber-300" />
              <span>{isAr ? 'دليل البلديات الـ 9' : '9 Municipalities'}</span>
            </button>
          </div>
        </div>

        {/* Interactive 3D Hologram & Digital Twin BIM Viewport (5 Columns) */}
        <div className="lg:col-span-5">
          <DigitalTwinBIMPanel />
        </div>
      </div>
    </section>
  );
};
