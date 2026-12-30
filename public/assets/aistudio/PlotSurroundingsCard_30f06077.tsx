import React, { useEffect, useState } from 'react';
import { LocationResult } from '../types';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import {
  MapPin,
  Sparkles,
  Building2,
  Navigation,
  Compass,
  Store,
  ExternalLink,
  Loader2,
  MessageSquare,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Star,
} from 'lucide-react';

interface PlotSurroundingsCardProps {
  result: LocationResult;
}

interface GroundedPlace {
  uri?: string;
  title?: string;
  reviewSnippets?: string[];
}

export const PlotSurroundingsCard: React.FC<PlotSurroundingsCardProps> = ({ result }) => {
  const { language, setIsChatOpen } = useAppStore();
  const t = translations[language];

  const [isOpen, setIsOpen] = useState(true);
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [analysisText, setAnalysisText] = useState<string | null>(null);
  const [places, setPlaces] = useState<GroundedPlace[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedTopic(null);
    setAnalysisText(null);
    setPlaces([]);
    setError(null);
  }, [result.municipality, result.community, result.plotNumber]);

  const topics = [
    {
      id: 'gov',
      label: t.mapsGroundingNearbyGov,
      icon: Building2,
      query: `ما هي أقرب الدوائر الحكومية، فروع بلدية الشارقة، ومراكز الخدمات الحكومية لقطعة الأرض رقم ${result.plotNumber} في ${result.community} (${result.municipality})؟`,
    },
    {
      id: 'roads',
      label: t.mapsGroundingRoads,
      icon: Navigation,
      query: `ما هي الطرق الرئيسية، الشوارع الشريانية، والمحاور المرورية المؤدية لقطعة الأرض رقم ${result.plotNumber} في ${result.community}؟`,
    },
    {
      id: 'facilities',
      label: t.mapsGroundingFacilities,
      icon: Compass,
      query: `ما هي أقرب المساجد، الحدائق العامة، والمدارس والمرافق الخدمية القريبة من قطعة ${result.plotNumber} في ${result.community}؟`,
    },
    {
      id: 'commercial',
      label: t.mapsGroundingCommercial,
      icon: Store,
      query: `ما هي أقرب الأسواق، المراكز التجارية، والمناطق الخدمية المحيطة بقطعة ${result.plotNumber} في ${result.community}؟`,
    },
    {
      id: 'all',
      label: t.mapsGroundingComprehensive,
      icon: Sparkles,
      query: `قدم استكشافاً شاملاً لأبرز المعالم، الأنشطة، والخدمات الحيوية المحيطة بقطعة الأرض رقم ${result.plotNumber} في ${result.community} (${result.municipality}) استناداً إلى بيانات خرائط Google.`,
    },
  ];

  const handleQueryTopic = async (topicId: string, customQuery: string) => {
    setSelectedTopic(topicId);
    setIsLoading(true);
    setError(null);
    setAnalysisText(null);
    setPlaces([]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: customQuery }],
          groundingType: 'maps',
          plotContext: {
            municipality: result.municipality,
            community: result.community,
            plotNumber: result.plotNumber,
            lat: result.lat,
            lng: result.lng,
            classification: result.classification,
            ownerName: result.ownerName,
            landAreaSqFt: result.landAreaSqFt,
            landAreaSqM: result.landAreaSqM,
          },
        }),
      });

      const data = await response.json();
      if (data.success) {
        setAnalysisText(data.text);
        if (data.grounding?.mapSources) {
          setPlaces(data.grounding.mapSources);
        }
      } else {
        setError(data.error || 'حدث خطأ أثناء الاتصال بنظام Google Maps Grounding');
      }
    } catch (err: any) {
      console.error('Grounding fetch error:', err);
      setError('تعذر الاتصال بخادم الاستعلام الذكي. يرجى المحاولة ثانية.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mt-5 rounded-2xl bg-gradient-to-br from-blue-50/80 via-white to-amber-50/40 dark:from-slate-850 dark:via-slate-800 dark:to-slate-900 border border-blue-200 dark:border-blue-900/60 shadow-sm overflow-hidden transition-all">
      {/* Header Banner */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="p-4 sm:p-5 flex items-center justify-between cursor-pointer select-none hover:bg-blue-50/50 dark:hover:bg-slate-800/50 transition"
      >
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#003366] to-[#0A4D8C] dark:from-[#1E3A8A] dark:to-[#3B82F6] flex items-center justify-center text-white shadow-sm shrink-0">
            <MapPin className="w-5 h-5 text-red-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-[#003366] dark:text-[#60A5FA] truncate">
                {t.mapsGroundingTitle}
              </h3>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black font-mono bg-blue-100 dark:bg-blue-900/80 text-blue-800 dark:text-blue-200 shrink-0">
                <Sparkles className="w-2.5 h-2.5 text-[#C9A227]" />
                gemini-helium
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
              {t.mapsGroundingSubtitle}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition shrink-0"
        >
          {isOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
        </button>
      </div>

      {isOpen && (
        <div className="px-4 sm:px-6 pb-5 pt-1 space-y-4 border-t border-blue-100 dark:border-slate-700/60">
          {/* Quick Query Category Buttons */}
          <div>
            <div className="text-xs font-bold text-slate-600 dark:text-slate-300 mb-2.5">
              {language === 'ar' ? 'اختر تصنيف الاستكشاف المباشر:' : 'Select exploration category:'}
            </div>
            <div className="flex flex-wrap gap-2">
              {topics.map((top) => {
                const Icon = top.icon;
                const isSelected = selectedTopic === top.id;
                return (
                  <button
                    key={top.id}
                    onClick={() => handleQueryTopic(top.id, top.query)}
                    disabled={isLoading}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition active:scale-95 disabled:opacity-50 shadow-2xs ${
                      isSelected
                        ? 'bg-[#003366] text-white shadow-md'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#003366] dark:hover:border-[#3B82F6]'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isSelected ? 'text-[#C9A227]' : 'text-slate-500'}`} />
                    <span>{top.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="p-6 rounded-xl bg-white/70 dark:bg-slate-800/60 border border-blue-100 dark:border-slate-700 flex flex-col items-center justify-center text-center space-y-2.5">
              <Loader2 className="w-6 h-6 animate-spin text-[#003366] dark:text-[#3B82F6]" />
              <div className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-200">
                {language === 'ar'
                  ? 'جارٍ فحص المعالم والمواقع المحيطة عبر Google Maps Grounding...'
                  : 'Querying live Google Maps Grounding data...'}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {language === 'ar'
                  ? 'يتم تحديد المعالم الحية لقطعة ' + result.plotNumber + ' في ' + result.community
                  : 'Resolving verified live landmarks for plot ' + result.plotNumber + ' in ' + result.community}
              </p>
            </div>
          )}

          {/* Error Message */}
          {error && !isLoading && (
            <div className="p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 flex items-center justify-between">
              <span>{error}</span>
              <button
                onClick={() => selectedTopic && handleQueryTopic(selectedTopic, topics.find(t => t.id === selectedTopic)?.query || '')}
                className="font-bold underline text-red-800 dark:text-red-200 ml-2"
              >
                {language === 'ar' ? 'إعادة المحاولة' : 'Retry'}
              </button>
            </div>
          )}

          {/* Grounding Analysis Result */}
          {analysisText && !isLoading && (
            <div className="p-4 sm:p-5 rounded-xl bg-white dark:bg-slate-850 border border-slate-200 dark:border-slate-700/80 space-y-4 shadow-2xs animate-in fade-in duration-300">
              {/* Formatted Text Content */}
              <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-100 leading-relaxed whitespace-pre-wrap font-sans">
                {analysisText}
              </div>

              {/* Verified Google Maps Places Links (Mandatory Requirement) */}
              {places.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
                    <MapPin className="w-4 h-4 text-red-500 shrink-0" />
                    <span>{t.mapsGroundingPlacesFound}</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {places.map((place, idx) => (
                      <a
                        key={idx}
                        href={place.uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.title || '')}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-red-50/70 dark:hover:bg-red-950/30 border border-slate-200 dark:border-slate-700 hover:border-red-300 dark:hover:border-red-800/50 transition group flex flex-col justify-between"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-6 h-6 rounded-lg bg-red-100 dark:bg-red-950/80 flex items-center justify-center shrink-0 text-red-600 dark:text-red-400 group-hover:scale-110 transition">
                              <MapPin className="w-3.5 h-3.5" />
                            </div>
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100 group-hover:text-red-700 dark:group-hover:text-red-300 truncate">
                              {place.title || 'موقع معتمد'}
                            </span>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-red-500 shrink-0 mt-0.5" />
                        </div>

                        {place.reviewSnippets && place.reviewSnippets.length > 0 && (
                          <div className="mt-2 pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60 text-[11px] text-slate-500 dark:text-slate-400 flex items-start gap-1">
                            <Star className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{place.reviewSnippets[0]}</span>
                          </div>
                        )}
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* Action Toolbar to continue in full chat */}
              <div className="pt-2 flex items-center justify-between flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIsChatOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#003366] hover:bg-[#002852] text-white text-xs font-bold transition shadow-2xs"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-[#C9A227]" />
                  <span>{language === 'ar' ? 'طرح سؤال إضافي للمستشار الذكي' : 'Ask Follow-up to AI'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAnalysisText(null);
                    setPlaces([]);
                    setSelectedTopic(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>{language === 'ar' ? 'استعلام جديد' : 'New query'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Initial Empty State Helper */}
          {!analysisText && !isLoading && !error && (
            <div className="p-3 text-center text-xs text-slate-500 dark:text-slate-400 bg-white/60 dark:bg-slate-800/40 rounded-xl border border-dashed border-slate-200 dark:border-slate-700">
              {t.mapsGroundingEmptyState}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
