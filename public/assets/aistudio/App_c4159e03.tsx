import React, { useEffect, useState } from 'react';
import { useAppStore } from './store/useAppStore';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { PlotForm } from './components/PlotForm';
import { ResultCard } from './components/ResultCard';
import { CapabilitiesSection } from './components/CapabilitiesSection';
import { MunicipalitiesSection } from './components/MunicipalitiesSection';
import { PrecisionInfoSection } from './components/PrecisionInfoSection';
import { CoordinateConverterModal } from './components/CoordinateConverterModal';
import { GPSLocationModal } from './components/GPSLocationModal';
import { SettingsModal } from './components/SettingsModal';
import { HistoryModal } from './components/HistoryModal';
import { AIChatModal } from './components/AIChatModal';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { OfflineIndicator } from './components/OfflineIndicator';
import { CoordinateEditor } from './components/CoordinateEditor';

export default function App() {
  const { language, theme, activeResult, syncWithCloud } = useAppStore();

  const [isConverterOpen, setIsConverterOpen] = useState(false);
  const [isGPSOpen, setIsGPSOpen] = useState(false);
  const [gmpQuotaWarning, setGmpQuotaWarning] = useState<string | null>(null);

  useEffect(() => {
    const handleGmpError = (ev: Event) => {
      const detail = (ev as CustomEvent<{ reason?: string }>).detail;
      setGmpQuotaWarning(detail?.reason || 'Google Maps demo key quota or authorization notice');
    };
    window.addEventListener('gmp-quota-error', handleGmpError);
    return () => window.removeEventListener('gmp-quota-error', handleGmpError);
  }, []);

  // Synchronize document dir, lang, and theme class
  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [theme]);

  // Initial cloud sync and online event listener
  useEffect(() => {
    syncWithCloud();

    const handleOnline = () => {
      syncWithCloud();
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [syncWithCloud]);

  const scrollToCoverage = () => {
    const el = document.getElementById('coverage-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] dark:bg-[#040914] text-[#0F172A] dark:text-[#F8FAFC] transition-colors duration-200 relative overflow-x-clip">
      {/* Subtle Ambient Digital Twin Atmospheric Glows (Dark Mode) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 hidden dark:block gis-grid-pattern opacity-45 z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-32 right-0 w-[520px] h-[520px] rounded-full bg-cyan-500/[0.06] blur-3xl hidden dark:block z-0"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed bottom-0 -left-24 w-[440px] h-[440px] rounded-full bg-amber-500/[0.04] blur-3xl hidden dark:block z-0"
      />

      {/* Amber Sticky Top Banner for Google Maps Demo Key Quota / Auth Notices */}
      {gmpQuotaWarning && (
        <div className="sticky top-0 z-[70] w-full bg-amber-500 text-slate-950 px-4 py-2 text-xs font-bold flex items-center justify-between gap-3 shadow-md">
          <span>
            {language === 'ar'
              ? 'تنبيه Google Maps: تم الوصول إلى حد الاستخدام التجريبي مؤقتاً أو تعذر التحقق من المفتاح. يمكنك متابعة التصفح عبر طبقة GIS (Leaflet) البديلة.'
              : 'Google Maps Notice: Demo key usage quota or authorization limit reached. You can continue using the GIS (Leaflet) layer seamlessly.'}
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaWarning(null)}
            className="px-2.5 py-1 rounded-md bg-slate-950/15 hover:bg-slate-950/25 text-slate-950 font-extrabold cursor-pointer shrink-0"
          >
            {language === 'ar' ? 'إغلاق' : 'Dismiss'}
          </button>
        </div>
      )}

      {/* Sovereign Top Command Header */}
      <Header
        onOpenConverter={() => setIsConverterOpen(true)}
        onOpenGPS={() => setIsGPSOpen(true)}
      />

      {/* Main Enterprise Workspace Canvas */}
      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 flex flex-col space-y-6 sm:space-y-8">
        {/* Offline & Sync Queue Indicator */}
        <OfflineIndicator />

        {/* PWA Install Banner */}
        <PWAInstallBanner />

        {/* 1. Hero Section & Dynamic Geodetic Telemetry Deck */}
        <HeroSection
          onOpenConverter={() => setIsConverterOpen(true)}
          onOpenCoverage={scrollToCoverage}
        />

        {/* 2. Cadastral Query Engine & Geocoded Inspection View */}
        <div className="space-y-6">
          <PlotForm />
          {activeResult && <ResultCard result={activeResult} />}
        </div>

        {/* 3. System Capabilities Suite */}
        <CapabilitiesSection
          onOpenConverter={() => setIsConverterOpen(true)}
          onOpenGPS={() => setIsGPSOpen(true)}
        />

        {/* 4. Geographic Coverage Scope (9 Municipalities & 112 Communities) */}
        <MunicipalitiesSection />

        {/* 5. Precision & Reliability Matrix */}
        <PrecisionInfoSection />
      </main>

      {/* Engineering Sovereign Footer */}
      <footer className="relative z-10 w-full py-6 mt-10 bg-white/95 dark:bg-[#050C1B]/90 dark:backdrop-blur-xl border-t border-slate-200/90 dark:border-cyan-500/20 text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="font-extrabold text-[#002B49] dark:text-[#38BDF8] tracking-wide flex items-center gap-2">
            <span>SHARJAH CADASTRAL INTELLIGENCE — 2026</span>
            <span className="hidden md:inline text-[11px] font-mono text-amber-600 dark:text-amber-400">
              DIGITAL TWIN
            </span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-300 text-center">
            منظومة الاستدلال والتحويل الجغرافي لقطع الأراضي — إمارة الشارقة
          </div>
          <div className="font-mono text-[11px] text-slate-400 flex items-center gap-2">
            <span>v2.2.1</span>
            <span>·</span>
            <span>EPSG:32640 (UTM 40N)</span>
            <span>·</span>
            <span>EPSG:4326 (WGS84)</span>
          </div>
        </div>
      </footer>

      {/* Interactive Modals */}
      <CoordinateConverterModal
        isOpen={isConverterOpen}
        onClose={() => setIsConverterOpen(false)}
      />

      <GPSLocationModal
        isOpen={isGPSOpen}
        onClose={() => setIsGPSOpen(false)}
      />

      <SettingsModal />
      <HistoryModal />
      <AIChatModal />
      <CoordinateEditor />
    </div>
  );
}
