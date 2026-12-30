import React, { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import {
  Sparkles,
  Send,
  X,
  Compass,
  MapPin,
  Search,
  Globe,
  ExternalLink,
  Bot,
  User,
  Trash2,
  Loader2,
  Check,
  Copy,
  Building2,
  Layers,
} from 'lucide-react';
import logoIcon from '../assets/images/logo-icon.png';

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
  grounding?: {
    webSources?: { uri: string; title: string }[];
    mapSources?: { uri?: string; title?: string; reviewSnippets?: string[] }[];
  };
}

export const AIChatModal: React.FC = () => {
  const { language, isChatOpen, setIsChatOpen, activeResult } = useAppStore();
  const t = translations[language];

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [groundingMode, setGroundingMode] = useState<'maps' | 'search' | 'none'>('maps');
  const [modelMode, setModelMode] = useState<'balanced' | 'fast'>('balanced');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const getWelcomeContent = (lang: 'ar' | 'en') =>
    lang === 'ar'
      ? `مرحباً بك! أنا المستشار الهندسي والتخطيطي الذكي لإمارة الشارقة 🏛️.\n\nيمكنني مساعدتك في:\n• الاستعلام عن اشتراطات دائرة التخطيط والمساحة (SDTPS) والارتدادات ونسب البناء.\n• استكشاف المعالم المجاورة وشبكات الطرق عبر **Google Maps Grounding**.\n• الاطلاع على أحدث التعاميم والقرارات التنظيمية للمقاولين عبر **Google Search Grounding**.\n\nكيف يمكنني خدمتك اليوم؟`
      : `Welcome! I am your Sharjah Engineering & Contracting AI Advisor 🏛️.\n\nI can assist you with:\n• Approved SDTPS zoning regulations, setbacks, and permitted heights.\n• Exploring nearby landmarks, roads, and places with **Google Maps Grounding**.\n• Accessing live municipal updates and contracting circulars with **Google Search Grounding**.\n\nHow can I help you today?`;

  // Initialize and keep welcome message synchronized with active language
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 0) {
        return [
          {
            id: 'welcome',
            role: 'model',
            content: getWelcomeContent(language),
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          },
        ];
      }
      return prev.map((m) =>
        m.id === 'welcome' ? { ...m, content: getWelcomeContent(language) } : m
      );
    });
  }, [language]);

  // Scroll to bottom when new messages arrive
  useEffect(() => {
    if (isChatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isChatOpen]);

  // Focus input on open and close on Escape
  useEffect(() => {
    if (!isChatOpen) return;
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 150);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsChatOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isChatOpen, setIsChatOpen]);

  if (!isChatOpen) return null;

  const handleSend = async (customPrompt?: string) => {
    const textToSend = customPrompt || inputText;
    if (!textToSend.trim() || isLoading) return;

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'user',
      content: textToSend.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setInputText('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newHistory.map((m) => ({ role: m.role, content: m.content })),
          groundingType: groundingMode,
          modelMode: groundingMode === 'none' ? modelMode : 'balanced',
          plotContext: activeResult
            ? {
                municipality: activeResult.municipality,
                community: activeResult.community,
                plotNumber: activeResult.plotNumber,
                lat: activeResult.lat,
                lng: activeResult.lng,
                classification: activeResult.classification,
                ownerName: activeResult.ownerName,
                landAreaSqFt: activeResult.landAreaSqFt,
                landAreaSqM: activeResult.landAreaSqM,
              }
            : undefined,
        }),
      });

      const data = await response.json();

      if (data.success) {
        const modelMsg: ChatMessage = {
          id: `msg-${Date.now() + 1}`,
          role: 'model',
          content: data.text,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          grounding: data.grounding,
        };
        setMessages((prev) => [...prev, modelMsg]);
      } else {
        const errorMsg: ChatMessage = {
          id: `err-${Date.now()}`,
          role: 'model',
          content:
            data.error ||
            (language === 'ar'
              ? 'عذراً، حدث خطأ أثناء الاتصال بالخادم الذكي. يرجى المحاولة مرة أخرى.'
              : 'Sorry, an error occurred while connecting to the AI server. Please try again.'),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, errorMsg]);
      }
    } catch (err: any) {
      console.error('Chat error:', err);
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        role: 'model',
        content:
          language === 'ar'
            ? 'تعذر الاتصال بخادم الذكاء الاصطناعي. تأكد من اتصال الإنترنت وحاول مجدداً.'
            : 'Unable to connect to AI server. Please check your connection and try again.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const copyToClipboard = async (id: string, text: string) => {
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        setTimeout(() => setCopiedId(null), 2000);
      } catch (err) {
        console.warn('Clipboard copy failed:', err);
      }
    }
  };

  const clearChat = () => {
    setMessages([
      {
        id: 'welcome',
        role: 'model',
        content: getWelcomeContent(language),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  // Quick prompt chips tailored to current active plot
  const quickChips = activeResult
    ? [
        `ما هي اشتراطات وارتدادات البناء في ${activeResult.community} (${activeResult.municipality})؟`,
        `ما هي المعالم والطرق الرئيسية القريبة من قطعة ${activeResult.plotNumber}؟`,
        `كيفية التقديم على تصريح تسوير ومباشرة بناء لقطعة أرض سكنية بالشارقة؟`,
      ]
    : [
        'ما هي ارتدادات الفلل السكنية المعتمدة في الشارقة؟',
        'ما هي معايير تصنيف الأراضي التجارية في مويلح؟',
        'ما هي المستندات المطلوبة لاعتماد خارطة زوايا وأقطار؟',
      ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={() => setIsChatOpen(false)}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto flex flex-col h-[92vh] max-h-[820px]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Top Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
          <div className="flex items-center gap-3">
            <div className="relative">
              <img
                src={logoIcon}
                alt="Logo Icon"
                className="w-10 h-10 object-contain rounded-full"
              />
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-500 border-2 border-white dark:border-slate-900 rounded-full" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h3 className="text-sm sm:text-base font-bold text-[#003366] dark:text-[#3B82F6]">
                  {language === 'ar' ? 'المستشار الهندسي والتخطيطي الذكي' : 'Sharjah Engineering AI Advisor'}
                </h3>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#C9A227]/20 text-[#C9A227] font-mono">
                  <Sparkles className="w-3 h-3" />
                  {groundingMode === 'none' && modelMode === 'fast' ? 'gemini-3.5-flash-lite' : 'gemini-helium'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {language === 'ar'
                  ? 'مدعوم ببيانات خرائط جوجل والبحث المباشر لمعايير إمارة الشارقة'
                  : 'Powered by live Google Maps & Google Search grounding for Sharjah'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {messages.length > 1 && (
              <button
                onClick={clearChat}
                className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                title={language === 'ar' ? 'مسح المحادثة' : 'Clear Chat'}
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              onClick={() => setIsChatOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
              title={t.close}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Grounding Mode Selector */}
        <div className="px-4 sm:px-6 py-2 bg-slate-100/90 dark:bg-slate-850 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
            {language === 'ar' ? 'مصدر التدعيم الحي (Grounding):' : 'Live Grounding Tool:'}
          </span>
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700">
            <button
              onClick={() => setGroundingMode('maps')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                groundingMode === 'maps'
                  ? 'bg-[#003366] dark:bg-[#3B82F6] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <MapPin className="w-3 h-3 text-red-400" />
              <span>{language === 'ar' ? 'خرائط جوجل (Maps)' : 'Google Maps'}</span>
            </button>

            <button
              onClick={() => setGroundingMode('search')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                groundingMode === 'search'
                  ? 'bg-[#003366] dark:bg-[#3B82F6] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Search className="w-3 h-3 text-blue-400" />
              <span>{language === 'ar' ? 'بحث الويب (Search)' : 'Google Search'}</span>
            </button>

            <button
              onClick={() => {
                setGroundingMode('none');
                setModelMode((prev) => (groundingMode === 'none' && prev === 'fast' ? 'balanced' : 'fast'));
              }}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
                groundingMode === 'none'
                  ? 'bg-[#003366] dark:bg-[#3B82F6] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-3 h-3 text-[#C9A227]" />
              <span>
                {groundingMode === 'none' && modelMode === 'fast'
                  ? (language === 'ar' ? 'سريع (Flash Lite)' : 'Fast (Flash Lite)')
                  : (language === 'ar' ? 'استشارة عامة' : 'General Mode')}
              </span>
            </button>
          </div>
        </div>

        {/* Active Plot Context Strip */}
        {activeResult && (
          <div className="px-4 sm:px-6 py-2 bg-blue-50/70 dark:bg-blue-950/40 border-b border-blue-100 dark:border-blue-900/50 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 truncate">
              <Compass className="w-3.5 h-3.5 text-[#C9A227] shrink-0" />
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                {language === 'ar' ? 'سياق القطعة النشط:' : 'Active Plot:'}{' '}
                <strong className="text-[#003366] dark:text-[#60A5FA]">
                  قطعة {activeResult.plotNumber} - {activeResult.community} ({activeResult.municipality})
                </strong>
              </span>
            </div>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
              {activeResult.lat.toFixed(4)}, {activeResult.lng.toFixed(4)}
            </span>
          </div>
        )}

        {/* Scrollable Message Thread */}
        <div className="flex-1 p-4 sm:p-6 overflow-y-auto space-y-4">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex gap-3 ${
                msg.role === 'user' ? 'justify-start flex-row-reverse' : 'justify-start'
              }`}
            >
              {/* Avatar */}
              <div className="shrink-0 mt-1">
                {msg.role === 'user' ? (
                  <div className="w-8 h-8 rounded-full bg-[#003366] dark:bg-[#3B82F6] text-white flex items-center justify-center text-xs font-bold shadow-xs">
                    <User className="w-4 h-4" />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center shadow-xs">
                    <img src={logoIcon} alt="AI" className="w-6 h-6 object-contain" />
                  </div>
                )}
              </div>

              {/* Message Bubble */}
              <div
                className={`max-w-[85%] sm:max-w-[78%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                  msg.role === 'user'
                    ? 'bg-[#003366] text-white rounded-tr-xs shadow-xs'
                    : 'bg-slate-50 dark:bg-slate-850 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700/80 rounded-tl-xs shadow-xs'
                }`}
              >
                {/* Text Content */}
                <div className="whitespace-pre-wrap font-sans">{msg.content}</div>

                {/* Grounding Sources (Google Maps / Google Search Links) */}
                {msg.grounding && (
                  <div className="mt-3 pt-2.5 border-t border-slate-200 dark:border-slate-700/80 space-y-2">
                    {/* Google Maps Places */}
                    {msg.grounding.mapSources && msg.grounding.mapSources.length > 0 && (
                      <div>
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                          <MapPin className="w-3 h-3 text-red-500" />
                          <span>{language === 'ar' ? 'المعالم والمواقع (Google Maps):' : 'Google Maps Places:'}</span>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.grounding.mapSources.map((map, idx) => (
                            <div key={idx} className="flex flex-col gap-1">
                              <a
                                href={map.uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(map.title || '')}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-[11px] font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/60 transition"
                              >
                                <MapPin className="w-3 h-3 text-red-500 shrink-0" />
                                <span className="truncate max-w-[220px]">{map.title}</span>
                                <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                              </a>
                              {map.reviewSnippets && map.reviewSnippets.length > 0 && (
                                <p className="text-[10px] text-slate-500 dark:text-slate-400 pl-2 italic">
                                  "{map.reviewSnippets[0]}"
                                </p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Google Search Web Sources */}
                    {msg.grounding.webSources && msg.grounding.webSources.length > 0 && (
                      <div>
                        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1 mb-1">
                          <Globe className="w-3 h-3 text-blue-500" />
                          <span>{language === 'ar' ? 'المصادر الموثقة (Google Search):' : 'Google Search Sources:'}</span>
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.grounding.webSources.map((web, idx) => (
                            <a
                              key={idx}
                              href={web.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 text-[11px] font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100 dark:hover:bg-blue-900/60 transition"
                            >
                              <Globe className="w-3 h-3 text-blue-500 shrink-0" />
                              <span className="truncate max-w-[200px]">{web.title}</span>
                              <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Footer bar with timestamp & copy */}
                <div className="mt-2 pt-1 flex items-center justify-between text-[10px] text-slate-400 opacity-80">
                  <span>{msg.timestamp}</span>
                  {msg.role === 'model' && (
                    <button
                      onClick={() => copyToClipboard(msg.id, msg.content)}
                      className="p-1 hover:text-slate-600 dark:hover:text-slate-200 transition"
                      title={language === 'ar' ? 'نسخ الإجابة' : 'Copy'}
                    >
                      {copiedId === msg.id ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {isLoading && (
            <div className="flex gap-3 justify-start">
              <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 flex items-center justify-center shadow-xs">
                <img src={logoIcon} alt="AI" className="w-6 h-6 object-contain" />
              </div>
              <div className="p-3.5 rounded-2xl rounded-tl-xs bg-slate-50 dark:bg-slate-850 border border-slate-200 dark:border-slate-700/80 flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 shadow-xs">
                <Loader2 className="w-4 h-4 animate-spin text-[#003366] dark:text-[#3B82F6]" />
                <span className="font-semibold">
                  {groundingMode === 'maps'
                    ? (language === 'ar' ? 'جارٍ فحص المواقع والمعالم عبر Google Maps...' : 'Querying Google Maps grounding...')
                    : groundingMode === 'search'
                    ? (language === 'ar' ? 'جارٍ التحقق من الأنظمة والتعاميم عبر Google Search...' : 'Searching live Google Search sources...')
                    : (language === 'ar' ? 'جارٍ صياغة الاستشارة الهندسية...' : 'Formulating engineering advice...')}
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggestion Chips */}
        <div className="px-4 sm:px-6 py-2 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickChips.map((chip, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(chip)}
              disabled={isLoading}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-[#003366] dark:hover:border-[#3B82F6] text-xs font-semibold text-slate-700 dark:text-slate-300 hover:text-[#003366] dark:hover:text-[#3B82F6] whitespace-nowrap transition active:scale-95 disabled:opacity-50"
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-3 sm:p-4 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={
                language === 'ar'
                  ? 'اسأل المستشار الذكي عن اشتراطات البناء، المعالم، أو الأنظمة...'
                  : 'Ask AI advisor about building regulations, landmarks, or permits...'
              }
              className="flex-1 h-12 px-4 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 font-medium focus:outline-none focus:ring-2 focus:ring-[#003366] dark:focus:ring-[#3B82F6] transition placeholder:text-slate-400"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || isLoading}
              className="h-12 px-5 rounded-xl bg-[#003366] dark:bg-[#3B82F6] hover:opacity-90 text-white font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition active:scale-95 disabled:opacity-50 shadow"
            >
              <Send className="w-4 h-4 rtl:rotate-180" />
              <span className="hidden sm:inline">{language === 'ar' ? 'إرسال' : 'Send'}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
