import React, { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import { Download, X, Share, PlusSquare } from 'lucide-react';
import logoIcon from '../assets/images/logo-icon.png';

export const PWAInstallBanner: React.FC = () => {
  const { language, hasDismissedPWA, setHasDismissedPWA } = useAppStore();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  const t = translations[language];

  // If already installed or dismissed by user, don't show prompt
  if (isInstalled || hasDismissedPWA) {
    return null;
  }

  // Only show if browser supports installation or is iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      await install();
    } else if (isIOS) {
      setShowIOSModal(true);
    }
  };

  const handleDismiss = () => {
    setHasDismissedPWA(true);
  };

  return (
    <>
      <div className="relative mb-4 p-4 rounded-2xl bg-gradient-to-r from-[#003366] to-[#0A4D8C] dark:from-[#1E3A8A] dark:to-[#1E293B] text-white shadow-lg border border-white/10 animate-in slide-in-from-top-4 duration-300">
        <button
          onClick={handleDismiss}
          className="absolute top-3 left-3 p-1 rounded-full text-white/70 hover:text-white hover:bg-white/10 transition"
          title={t.dismiss}
        >
          <X className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-3.5 pr-1 pl-6">
          <div className="w-11 h-11 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center shrink-0 shadow-inner">
            <img
              src={logoIcon}
              alt="App Icon"
              className="w-8 h-8 rounded-full object-cover"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>

          <div className="flex-1">
            <h4 className="text-sm font-bold leading-snug">
              {t.installPwaTitle}
            </h4>
            <p className="text-xs text-white/80 mt-0.5 line-clamp-1">
              {t.installPwaDesc}
            </p>
          </div>

          <button
            onClick={handleInstallClick}
            className="px-3.5 py-2 rounded-xl bg-[#C9A227] hover:bg-[#b08d20] text-slate-950 text-xs font-extrabold shadow transition shrink-0 active:scale-95"
          >
            {t.installNow}
          </button>
        </div>
      </div>

      {/* iOS Safari Guided Steps Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#1E293B] p-6 shadow-2xl border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#003366] dark:text-[#3B82F6]">
                {language === 'ar' ? 'التثبيت على آيفون وآيباد' : 'Install on iPhone / iPad'}
              </h3>
              <button
                onClick={() => setShowIOSModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80">
                <Share className="w-5 h-5 text-[#003366] dark:text-[#3B82F6] shrink-0 mt-0.5" />
                <span>
                  {language === 'ar'
                    ? '1. اضغط على أيقونة المشاركة (Share) في شريط متصفح سفاري بالأسفل.'
                    : '1. Tap the Share button in Safari toolbar at the bottom.'}
                </span>
              </div>
              <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80">
                <PlusSquare className="w-5 h-5 text-[#C9A227] shrink-0 mt-0.5" />
                <span>
                  {language === 'ar'
                    ? '2. مرر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).'
                    : '2. Scroll down and choose "Add to Home Screen".'}
                </span>
              </div>
            </div>

            <button
              onClick={() => {
                setShowIOSModal(false);
                setHasDismissedPWA(true);
              }}
              className="mt-5 w-full py-2.5 rounded-xl bg-[#003366] dark:bg-[#3B82F6] text-white text-xs font-bold hover:opacity-90 transition"
            >
              {t.close}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
