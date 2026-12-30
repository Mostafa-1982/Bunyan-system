import React from 'react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import {
  Moon,
  Sun,
  Globe,
  Settings,
  Download,
  History,
  MapPin,
  LogOut,
  Navigation,
  Calculator,
  Edit3,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import logoFull from '../assets/images/logo-full.png';

interface HeaderProps {
  onOpenConverter?: () => void;
  onOpenGPS?: () => void;
}

export const Header: React.FC<HeaderProps> = ({ onOpenConverter, onOpenGPS }) => {
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    setIsSettingsOpen,
    setIsHistoryOpen,
    setIsChatOpen,
    openCoordinateEditor,
    history,
    cloudSyncStatus,
    user,
    isAuthLoading,
    signInWithGoogle,
    signOutUser,
  } = useAppStore();

  const t = translations[language];
  const isAr = language === 'ar';
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const toggleLanguage = () => {
    setLanguage(language === 'ar' ? 'en' : 'ar');
  };

  const toggleTheme = () => {
    setTheme(theme === 'light' ? 'dark' : 'light');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white/95 dark:bg-[#040A17]/88 backdrop-blur-xl border-b border-slate-200/90 dark:border-cyan-500/20 transition-colors">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-4">
        {/* Zone 1: Brand Title */}
        <a
          href="#search-section"
          className="flex items-center gap-2.5 min-w-0 shrink-0 group"
        >
          <img
            src={logoFull}
            alt="Sharjah Cadastral Intelligence"
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover ring-1 ring-slate-300 dark:ring-cyan-400/35 shrink-0"
            onError={(e) => {
              (e.target as HTMLElement).style.display = 'none';
            }}
          />
          <span className="text-sm sm:text-base font-extrabold text-[#002B49] dark:text-cyan-300 tracking-tight whitespace-nowrap truncate max-w-[200px] sm:max-w-none group-hover:dark:text-amber-300 transition-colors">
            {t.appTitle}
          </span>
        </a>

        {/* Zone 2: Clean Single-Line Navigation Links */}
        <nav className="hidden xl:flex items-center gap-6 text-xs font-bold text-slate-600 dark:text-slate-300">
          <a
            href="#search-section"
            className="hover:text-[#002B49] dark:hover:text-cyan-300 hover:underline underline-offset-8 decoration-cyan-400/60 transition whitespace-nowrap shrink-0"
          >
            {isAr ? 'استعلام القطع' : 'Cadastral Query'}
          </a>
          <a
            href="#coverage-section"
            className="hover:text-[#002B49] dark:hover:text-cyan-300 hover:underline underline-offset-8 decoration-cyan-400/60 transition whitespace-nowrap shrink-0"
          >
            {isAr ? 'دليل البلديات' : 'Municipalities'}
          </a>
          <a
            href="#precision-section"
            className="hover:text-[#002B49] dark:hover:text-cyan-300 hover:underline underline-offset-8 decoration-cyan-400/60 transition whitespace-nowrap shrink-0"
          >
            {isAr ? 'معايير الدقة' : 'Accuracy Matrix'}
          </a>
        </nav>

        {/* Zone 3: Engineering & Account Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Coordinate Editor Button */}
          <button
            type="button"
            onClick={() => openCoordinateEditor()}
            title={t.editCoordinatesBtn}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-400/50 dark:border-amber-400/35 bg-amber-50/90 dark:bg-amber-500/10 hover:bg-amber-100 dark:hover:bg-amber-500/20 text-xs font-bold text-[#002B49] dark:text-amber-300 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Edit3 className="w-3.5 h-3.5 text-[#D97706] dark:text-amber-400" />
            <span className="hidden md:inline">{t.editCoordinatesBtn}</span>
          </button>

          {/* Coordinate Converter Button */}
          {onOpenConverter && (
            <button
              type="button"
              onClick={onOpenConverter}
              title={isAr ? 'محول الإحداثيات (WGS84 ↔ UTM 40N)' : 'Coordinate Converter'}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-cyan-950/50 text-xs font-semibold text-slate-700 dark:text-cyan-100 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5 text-teal-600 dark:text-cyan-400" />
              <span>{isAr ? 'محول الإحداثيات' : 'Converter'}</span>
            </button>
          )}

          {/* GPS Geolocation Button */}
          {onOpenGPS && (
            <button
              type="button"
              onClick={onOpenGPS}
              title={isAr ? 'تحديد الموقع الميداني عبر GPS' : 'GPS Device Locator'}
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-cyan-950/50 text-xs font-semibold text-slate-700 dark:text-cyan-100 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5 text-blue-600 dark:text-sky-400" />
              <span>GPS</span>
            </button>
          )}

          {/* History Records Button with Real Cloud Firestore Telemetry Indicator */}
          <button
            type="button"
            onClick={() => setIsHistoryOpen(true)}
            title={t.historyTitle}
            className="relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 text-xs font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-cyan-950/50 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <History className="w-3.5 h-3.5 text-amber-500" />
            <span className="hidden lg:inline">{t.historyTitle}</span>
            {history.length > 0 && (
              <span className="inline-flex items-center justify-center px-1.5 text-[10px] font-mono font-extrabold rounded bg-[#002B49] dark:bg-cyan-500/25 dark:text-cyan-200 text-white tabular-nums">
                {history.length}
              </span>
            )}
            <span
              className={`w-2 h-2 rounded-full absolute -top-0.5 -right-0.5 ${
                cloudSyncStatus === 'syncing'
                  ? 'bg-amber-400 animate-spin'
                  : cloudSyncStatus === 'synced'
                  ? 'bg-emerald-500'
                  : cloudSyncStatus === 'error'
                  ? 'bg-red-500'
                  : 'bg-amber-500'
              }`}
              title={
                cloudSyncStatus === 'synced'
                  ? t.firestoreConnected
                  : cloudSyncStatus === 'syncing'
                  ? t.firestoreSyncing
                  : cloudSyncStatus === 'error'
                  ? t.cloudError
                  : t.cloudOffline
              }
            />
          </button>

          {/* AI Maps Grounding Advisor */}
          <button
            type="button"
            onClick={() => setIsChatOpen(true)}
            title={isAr ? 'المستشار الذكي (Gemini + Google Maps)' : 'Maps AI Advisor'}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-cyan-300/60 dark:border-cyan-400/35 bg-cyan-50/70 dark:bg-cyan-500/15 text-xs font-semibold text-cyan-900 dark:text-cyan-200 hover:bg-cyan-100 dark:hover:bg-cyan-500/25 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-300" />
            <span className="hidden md:inline">
              {isAr ? 'المستشار الذكي' : 'Maps AI'}
            </span>
          </button>

          {/* PWA Install Quick Button */}
          {isInstallable && !isInstalled && (
            <button
              type="button"
              onClick={install}
              title={t.installNow}
              className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-lg bg-[#002B49] dark:bg-cyan-500 text-white dark:text-slate-950 hover:opacity-90 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t.installNow}</span>
            </button>
          )}

          {/* Google Sign-in / User Profile */}
          {user ? (
            <div
              className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-emerald-200 dark:border-cyan-500/25 bg-emerald-50/60 dark:bg-slate-900/70 text-xs text-slate-800 dark:text-slate-100 shrink-0"
              title={user.email || user.displayName || ''}
            >
              {user.photoURL ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'User'}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover"
                />
              ) : (
                <span className="w-5 h-5 rounded-full bg-[#002B49] dark:bg-cyan-500 dark:text-slate-950 text-white flex items-center justify-center text-[10px] font-bold">
                  {(user.displayName || user.email || 'U')[0].toUpperCase()}
                </span>
              )}
              <span className="hidden lg:inline font-semibold text-[11px] max-w-[80px] truncate">
                {user.displayName?.split(' ')[0] || user.email?.split('@')[0]}
              </span>
              <button
                type="button"
                onClick={signOutUser}
                title={t.signOut}
                className="p-1 text-slate-400 hover:text-red-400 transition rounded cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={signInWithGoogle}
              disabled={isAuthLoading}
              title={t.signInWithGoogle}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/25 bg-white dark:bg-slate-900/80 text-xs font-semibold text-slate-700 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.33 24 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.18 0 9.99 0 12s.45 3.82 1.25 5.42l4.03-3.15z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.33 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                />
              </svg>
              <span className="hidden sm:inline">{t.signInWithGoogle}</span>
              <span className="sm:hidden">Google</span>
            </button>
          )}

          {/* Language Toggle AR/EN */}
          <button
            type="button"
            onClick={toggleLanguage}
            title={isAr ? 'Switch to English' : 'التحويل للعربية'}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 text-xs font-bold text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-cyan-400" />
            <span className="font-mono">{isAr ? 'EN' : 'عربي'}</span>
          </button>

          {/* Theme Toggle Light/Dark */}
          <button
            type="button"
            onClick={toggleTheme}
            title={theme === 'light' ? 'الوضع الداكن' : 'الوضع الفاتح'}
            className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            {theme === 'light' ? (
              <Moon className="w-4 h-4 text-slate-600" />
            ) : (
              <Sun className="w-4 h-4 text-amber-400" />
            )}
          </button>

          {/* Settings Modal Button */}
          <button
            type="button"
            onClick={() => setIsSettingsOpen(true)}
            title={t.settingsTitle}
            className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-cyan-500/20 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-500 dark:text-cyan-300" />
          </button>
        </div>
      </div>
    </header>
  );
};
