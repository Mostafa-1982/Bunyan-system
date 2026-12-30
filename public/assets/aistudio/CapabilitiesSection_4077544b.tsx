import React from 'react';
import { useAppStore } from '../store/useAppStore';
import {
  Compass,
  Map,
  Navigation,
  Calculator,
  History,
  FileText,
  ExternalLink,
  Bot,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  Wrench,
  Edit3,
} from 'lucide-react';

interface CapabilitiesSectionProps {
  onOpenConverter: () => void;
  onOpenGPS: () => void;
}

export const CapabilitiesSection: React.FC<CapabilitiesSectionProps> = ({
  onOpenConverter,
  onOpenGPS,
}) => {
  const {
    language,
    setIsHistoryOpen,
    setIsChatOpen,
    openCoordinateEditor,
    history,
  } = useAppStore();
  const isAr = language === 'ar';
  const ArrowIcon = isAr ? ArrowLeft : ArrowRight;

  const scrollToSearch = () => {
    const el = document.getElementById('search-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const capabilities = [
    {
      id: 'search',
      title: isAr ? 'البحث والاستدلال الجغرافي' : 'Cadastral Plot Search',
      description: isAr
        ? 'البحث المباشر عن قطع الأراضي وفق البلدية والضاحية ورقم القطعة مع التدقيق البلدي الصارم.'
        : 'Search for land plots by municipality, community, and plot number with strict boundary isolation.',
      icon: Compass,
      code: 'RESOLVER',
      actionLabel: isAr ? 'انتقل للبحث' : 'Go to Search',
      onClick: scrollToSearch,
      highlight: true,
    },
    {
      id: 'coordinate-editor',
      title: isAr ? 'محرر ومراجع الإحداثيات' : 'Coordinate Editor & Audit',
      description: isAr
        ? 'تعديل إحداثيات قطع الأراضي ومراجع مباني البلديات التسع عبر الخريطة أو الإدخال اليدوي مع سجل تغييرات موثق.'
        : 'Edit parcel and 9 municipality HQ coordinates via interactive map or manual entry with an immutable audit trail.',
      icon: Edit3,
      code: 'EDITOR 40N',
      actionLabel: isAr ? 'تعديل الإحداثيات' : 'Edit Coordinates',
      onClick: () => openCoordinateEditor(),
      highlight: true,
    },
    {
      id: 'maps',
      title: isAr ? 'الخرائط التفاعلية الجيومكانية' : 'Interactive GIS Maps',
      description: isAr
        ? 'عرض المواقع على خرائط تفاعلية متعددة الطبقات (أقمار صناعية، شوارع، تضاريس) مع بيانات التموضع الحية.'
        : 'Display geographic results on multi-layer interactive maps (satellite imagery, street vectors, terrain).',
      icon: Map,
      code: 'GMAPS + GIS',
      actionLabel: isAr ? 'استعراض الخريطة' : 'Explore Map',
      onClick: scrollToSearch,
      highlight: false,
    },
    {
      id: 'conversion',
      title: isAr ? 'المحول الجيوديسي المزدوج' : 'Geodetic Transformer',
      description: isAr
        ? 'التحويل الهندسي الدقيق بين WGS84 وUTM Zone 40N في الاتجاهين وفق المعادلات الجيوديسية الرسمية.'
        : 'Bidirectional geodetic conversion between WGS84 (EPSG:4326) and UAE UTM Zone 40N (EPSG:32640).',
      icon: Calculator,
      code: 'EPSG:32640',
      actionLabel: isAr ? 'فتح المحول الهندسي' : 'Open Converter',
      onClick: onOpenConverter,
      highlight: true,
    },
    {
      id: 'gps',
      title: isAr ? 'تحديد الموقع الميداني GPS' : 'GPS Device Geolocation',
      description: isAr
        ? 'الاستفادة من مستشعر الجهاز الميداني عند السماح لتحديد أقرب بلدية ومقارنة الموقع الجغرافي.'
        : 'Optionally retrieve current device location upon permission to identify the nearest municipality.',
      icon: Navigation,
      code: 'LIVE SENSOR',
      actionLabel: isAr ? 'فحص موقعي الآن' : 'Check My GPS',
      onClick: onOpenGPS,
      highlight: false,
    },
    {
      id: 'history',
      title: isAr ? 'السجل والمزامنة السحابية' : 'Search History & Sync',
      description: isAr
        ? 'حفظ المعاملات المساحية ومزامنتها لحظياً مع Cloud Firestore لاسترجاعها والعمل عليها دون انقطاع.'
        : 'Store prior searches and synchronize with Cloud Firestore in real time, reloadable with a single click.',
      icon: History,
      code: history.length > 0 ? `${history.length} PARCELS` : 'FIRESTORE',
      actionLabel: isAr ? 'عرض السجل' : 'View History',
      onClick: () => setIsHistoryOpen(true),
      highlight: false,
    },
    {
      id: 'pdf',
      title: isAr ? 'البيان المساحي والطباعة' : 'Cadastral PDF Export',
      description: isAr
        ? 'توليد تقارير مساحية هندسية تتضمن بيانات القطعة، الإحداثيات المزدوجة، الاشتراطات، ومخطط الموقع.'
        : 'Generate professional engineering PDF reports including plot location, zoning regulations, and isolated printing.',
      icon: FileText,
      code: 'PDF / PRINT',
      actionLabel: isAr ? 'استخراج التقارير' : 'View Reports',
      onClick: scrollToSearch,
      highlight: false,
    },
    {
      id: 'google-maps',
      title: isAr ? 'الملاحة الميدانية المباشرة' : 'Direct Navigation Links',
      description: isAr
        ? 'فتح الإحداثيات الموثقة مباشرة في خرائط Google وApple Maps للتوجيه الميداني المباشر نحو قطعة الأرض.'
        : 'Directly launch valid coordinate locations into Google Maps and Apple Maps for turn-by-turn navigation.',
      icon: ExternalLink,
      code: 'NAVIGATION',
      actionLabel: isAr ? 'روابط الملاحة' : 'Navigation Links',
      onClick: scrollToSearch,
      highlight: false,
    },
    {
      id: 'ai-advisor',
      title: isAr ? 'المستشار المساحي الذكي' : 'Gemini AI Spatial Advisor',
      description: isAr
        ? 'استشارات جغرافية مدعومة بـ Gemini مع ربط مباشر ببيانات Google Maps Grounding لاستكشاف معالم الموقع.'
        : 'Geospatial reasoning powered by Gemini with Google Maps Grounding to inspect landmarks and surrounding facilities.',
      icon: Bot,
      code: 'GEMINI HELIUM',
      actionLabel: isAr ? 'استشارة المستشار' : 'Ask AI Advisor',
      onClick: () => setIsChatOpen(true),
      highlight: true,
    },
  ];

  return (
    <section id="capabilities-section" className="py-6 sm:py-8 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-slate-200 dark:border-cyan-500/20 pb-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#002B49] dark:text-[#38BDF8] mb-1">
            <Wrench className="w-3.5 h-3.5 text-[#D97706] dark:text-[#F59E0B]" />
            <span>{isAr ? 'حزمة الأدوات الجيوديسية' : 'Geospatial Tools Suite'}</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-50">
            {isAr ? 'إمكانيات ووظائف المنظومة' : 'Platform System Capabilities'}
          </h3>
        </div>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md">
          {isAr
            ? 'وظائف جيومكانية وهندسية متكاملة مصممة للاستخدام الميداني والمكتبي للمهندسين والمقاولين.'
            : 'Comprehensive geospatial engineering features designed for on-site field use and office workflows.'}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {capabilities.map((cap) => {
          const Icon = cap.icon;
          return (
            <div
              key={cap.id}
              className={`flex flex-col justify-between p-4 rounded-xl border bg-white dark:bg-[#081226]/80 dark:backdrop-blur-xl transition-all duration-200 hover:shadow-sm ${
                cap.highlight
                  ? 'border-[#002B49]/30 dark:border-cyan-500/35 dark:shadow-[0_0_24px_rgba(34,211,238,0.08)]'
                  : 'border-slate-200/90 dark:border-cyan-500/15 hover:dark:border-cyan-500/30'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors border ${
                      cap.highlight
                        ? 'bg-[#002B49] text-[#D97706] border-transparent dark:bg-cyan-500/15 dark:text-[#22D3EE] dark:border-cyan-400/35'
                        : 'bg-slate-100 text-slate-700 border-transparent dark:bg-[#050C1B] dark:text-amber-300 dark:border-amber-500/25'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </div>
                  <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-cyan-400/80">
                    {cap.code}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-slate-900 dark:text-slate-50 mb-1.5">
                  {cap.title}
                </h4>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
                  {cap.description}
                </p>
              </div>

              <button
                type="button"
                onClick={cap.onClick}
                className="w-full py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-between border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-[#050C1B]/90 text-slate-700 dark:text-cyan-200 hover:bg-[#002B49] hover:text-white dark:hover:bg-cyan-500/20 dark:hover:text-cyan-100 hover:border-transparent dark:hover:border-cyan-400/40 transition-all cursor-pointer"
              >
                <span>{cap.actionLabel}</span>
                <ArrowIcon className="w-3.5 h-3.5 opacity-75" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
