import React, { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import {
  X,
  Building2,
  Moon,
  Sun,
  Globe,
  Compass,
  MapPin,
  Database,
  LogIn,
  LogOut,
  CheckCircle2,
  ShieldCheck,
} from 'lucide-react';
import logoFull from '../assets/images/logo-full.png';

export const SettingsModal: React.FC = () => {
  const {
    language,
    setLanguage,
    theme,
    setTheme,
    officeName,
    setOfficeName,
    defaultMapApp,
    setDefaultMapApp,
    isSettingsOpen,
    setIsSettingsOpen,
    user,
    signInWithGoogle,
    signOutUser,
    isAuthLoading,
    cloudSyncStatus,
  } = useAppStore();

  const t = translations[language];

  useEffect(() => {
    if (!isSettingsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsSettingsOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSettingsOpen, setIsSettingsOpen]);

  if (!isSettingsOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => setIsSettingsOpen(false)}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h2 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <Building2 className="w-5 h-5 text-[#C9A227]" />
            <span>{t.settingsTitle}</span>
          </h2>
          <button
            onClick={() => setIsSettingsOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Cloud Firestore Integration Status Card */}
          <div className="p-3.5 rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/60 dark:bg-emerald-950/30">
            <div className="flex items-center justify-between mb-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <Database className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>{t.cloudDatabaseBadge}</span>
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-900/70 text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="w-3 h-3" />
                <span>
                  {cloudSyncStatus === 'syncing'
                    ? t.firestoreSyncing
                    : cloudSyncStatus === 'offline'
                    ? t.cloudOffline
                    : cloudSyncStatus === 'error'
                    ? t.cloudError
                    : t.firestoreConnected}
                </span>
              </span>
            </div>

            <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed mb-3">
              {t.firestoreNotice}
            </p>

            {user ? (
              <div className="flex items-center justify-between pt-2 border-t border-emerald-200/60 dark:border-emerald-900/50">
                <div className="flex items-center gap-2 min-w-0">
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'User'}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-full bg-[#003366] text-white flex items-center justify-center text-xs font-bold shrink-0">
                      {(user.displayName || user.email || 'U')[0].toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">
                      {user.displayName || user.email}
                    </p>
                    <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {user.email}
                    </p>
                  </div>
                </div>
                <button
                  onClick={signOutUser}
                  className="flex items-center gap-1 px-2.5 py-1 text-xs font-bold rounded-lg bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 transition shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{t.signOut}</span>
                </button>
              </div>
            ) : (
              <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-900/50">
                <button
                  onClick={signInWithGoogle}
                  disabled={isAuthLoading}
                  className="w-full h-9 flex items-center justify-center gap-2 rounded-lg bg-[#003366] dark:bg-[#3B82F6] text-white text-xs font-bold hover:opacity-90 transition active:scale-98"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{t.signInWithGoogle}</span>
                </button>
                <p className="mt-1.5 text-[10px] text-slate-500 dark:text-slate-400 text-center">
                  {t.loginPrompt}
                </p>
              </div>
            )}
          </div>

          {/* Office Name Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.officeNameLabel}
            </label>
            <input
              type="text"
              value={officeName}
              onChange={(e) => setOfficeName(e.target.value)}
              placeholder="مكتب المقاولات"
              className="w-full h-11 px-3.5 bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-xl text-slate-800 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-[#003366] dark:focus:ring-[#3B82F6]"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.officeNameHelper}
            </p>
          </div>

          {/* Language Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.language}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setLanguage('ar')}
                className={`h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                  language === 'ar'
                    ? 'border-[#003366] dark:border-[#3B82F6] bg-[#003366]/10 dark:bg-[#3B82F6]/20 text-[#003366] dark:text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>العربية (RTL)</span>
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                  language === 'en'
                    ? 'border-[#003366] dark:border-[#3B82F6] bg-[#003366]/10 dark:bg-[#3B82F6]/20 text-[#003366] dark:text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>English (LTR)</span>
              </button>
            </div>
          </div>

          {/* Theme Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.theme}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                  theme === 'light'
                    ? 'border-[#003366] bg-[#003366]/10 text-[#003366]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-500" />
                <span>{t.themeLight}</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`h-11 px-3 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition ${
                  theme === 'dark'
                    ? 'border-[#3B82F6] bg-[#3B82F6]/20 text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Moon className="w-4 h-4 text-blue-400" />
                <span>{t.themeDark}</span>
              </button>
            </div>
          </div>

          {/* Default Map App */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              {t.defaultMapApp}
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDefaultMapApp('apple')}
                className={`h-11 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                  defaultMapApp === 'apple'
                    ? 'border-[#003366] dark:border-[#3B82F6] bg-[#003366]/10 dark:bg-[#3B82F6]/20 text-[#003366] dark:text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Compass className="w-4 h-4 text-[#C9A227]" />
                <span>{t.appleMaps}</span>
              </button>
              <button
                type="button"
                onClick={() => setDefaultMapApp('google')}
                className={`h-11 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition ${
                  defaultMapApp === 'google'
                    ? 'border-[#003366] dark:border-[#3B82F6] bg-[#003366]/10 dark:bg-[#3B82F6]/20 text-[#003366] dark:text-[#3B82F6]'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <MapPin className="w-4 h-4 text-red-500" />
                <span>{t.googleMaps}</span>
              </button>
            </div>
          </div>

          {/* About Section */}
          <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center text-center">
            <img
              src={logoFull}
              alt="Mostafa Business Administration Logo"
              className="w-[120px] h-[120px] rounded-full object-cover shadow-lg border-2 border-slate-200 dark:border-slate-700 mb-3"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
            <h3 className="font-bold text-sm tracking-wide text-slate-900 dark:text-slate-100">
              {t.aboutSubtitle}
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 max-w-xs leading-relaxed">
              {t.aboutDescription}
            </p>
            <span className="mt-2 inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.version}
            </span>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-100 dark:border-slate-800 flex justify-end">
          <button
            onClick={() => setIsSettingsOpen(false)}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#003366] dark:bg-[#3B82F6] text-white text-xs font-bold hover:opacity-90 transition"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
