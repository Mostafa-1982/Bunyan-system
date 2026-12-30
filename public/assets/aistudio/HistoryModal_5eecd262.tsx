import React, { useEffect, useState, useMemo } from 'react';
import { useAppStore } from '../store/useAppStore';
import { translations } from '../i18n/translations';
import {
  History,
  Cloud,
  CloudCheck,
  RefreshCw,
  Search,
  Trash2,
  ExternalLink,
  MapPin,
  Calendar,
  User,
  Ruler,
  AlertTriangle,
  X,
  Compass,
} from 'lucide-react';
import { SavedPlotRecord } from '../types';

export const HistoryModal: React.FC = () => {
  const {
    language,
    history,
    isHistoryOpen,
    setIsHistoryOpen,
    cloudSyncStatus,
    lastSyncedAt,
    syncWithCloud,
    removePlotFromHistory,
    clearPlotHistory,
    loadHistoryRecord,
    user,
    signInWithGoogle,
  } = useAppStore();

  const t = translations[language];
  const isAr = language === 'ar';
  const [searchTerm, setSearchTerm] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (!isHistoryOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsHistoryOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isHistoryOpen, setIsHistoryOpen]);

  const filteredHistory = useMemo(() => {
    if (!searchTerm.trim()) return history;
    const term = searchTerm.toLowerCase().trim();
    return history.filter(
      (item) =>
        item.plotNumber.toLowerCase().includes(term) ||
        item.community.toLowerCase().includes(term) ||
        item.municipality.toLowerCase().includes(term) ||
        (item.ownerName && item.ownerName.toLowerCase().includes(term)) ||
        (item.deedNumber && item.deedNumber.toLowerCase().includes(term))
    );
  }, [history, searchTerm]);

  if (!isHistoryOpen) return null;

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString(language === 'ar' ? 'ar-AE' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs overflow-y-auto animate-in fade-in duration-200"
      onClick={() => setIsHistoryOpen(false)}
    >
      <div
        className="w-full max-w-2xl bg-white dark:bg-[#1E293B] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden my-auto flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-950/80 text-[#003366] dark:text-[#3B82F6]">
              <History className="w-5 h-5 text-[#C9A227]" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                {t.historyTitle}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t.historySubtitle}
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsHistoryOpen(false)}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition"
            title={t.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Cloud Firestore Status Banner */}
        <div className="px-5 py-3 bg-slate-100/90 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex items-center gap-2">
            {cloudSyncStatus === 'syncing' ? (
              <span className="flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-400">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>{t.firestoreSyncing}</span>
              </span>
            ) : cloudSyncStatus === 'synced' ? (
              <span className="flex items-center gap-1.5 font-bold text-emerald-600 dark:text-emerald-400">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>{t.firestoreConnected}</span>
              </span>
            ) : cloudSyncStatus === 'error' ? (
              <span className="flex items-center gap-1.5 font-bold text-red-600 dark:text-red-400">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{t.cloudError}</span>
              </span>
            ) : (
              <span className="flex items-center gap-1.5 font-bold text-slate-500 dark:text-slate-400">
                <Cloud className="w-3.5 h-3.5" />
                <span>{t.cloudOffline}</span>
              </span>
            )}

            {lastSyncedAt && (
              <span className="text-[11px] text-slate-500 dark:text-slate-400 hidden sm:inline">
                ({t.lastSync} {formatDate(lastSyncedAt)})
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!user && (
              <button
                onClick={signInWithGoogle}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#003366] dark:bg-[#3B82F6] text-white text-[11px] font-bold hover:opacity-90 transition active:scale-95"
              >
                <span>{t.signInWithGoogle}</span>
              </button>
            )}
            <button
              onClick={() => syncWithCloud()}
              disabled={cloudSyncStatus === 'syncing'}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-[11px] font-bold text-[#003366] dark:text-[#3B82F6] hover:bg-slate-50 dark:hover:bg-slate-650 transition active:scale-95 disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
              />
              <span>{t.syncNow}</span>
            </button>
          </div>
        </div>

        {/* Search Bar & Total Counter */}
        <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center gap-3">
          <div className="relative w-full flex-1">
            <Search className="w-4 h-4 absolute top-3.5 right-3 text-slate-400 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t.searchHistoryPlaceholder}
              className="w-full h-10 pr-9 pl-4 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl text-xs sm:text-sm text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#003366] dark:focus:ring-[#3B82F6]"
            />
          </div>

          <div className="w-full sm:w-auto text-xs font-semibold text-slate-500 dark:text-slate-400 flex items-center justify-between sm:justify-end gap-2">
            <span>
              {t.totalTransactions} <strong className="text-slate-900 dark:text-slate-100">{history.length}</strong>
            </span>
            {history.length > 0 && !confirmClear && (
              <button
                onClick={() => setConfirmClear(true)}
                className="text-[11px] text-red-500 hover:text-red-700 p-1 font-medium transition"
              >
                {t.clearHistory}
              </button>
            )}
          </div>
        </div>

        {/* Clear Confirmation Warning */}
        {confirmClear && (
          <div className="p-3 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900/60 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 text-red-700 dark:text-red-300">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{t.clearHistoryConfirm}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  clearPlotHistory();
                  setConfirmClear(false);
                }}
                className="px-2.5 py-1 rounded bg-red-600 text-white font-bold text-[11px] hover:bg-red-700 transition cursor-pointer"
              >
                {isAr ? 'نعم، مسح' : 'Yes, Clear'}
              </button>
              <button
                onClick={() => setConfirmClear(false)}
                className="px-2.5 py-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 text-[11px] cursor-pointer"
              >
                {isAr ? 'إلغاء' : 'Cancel'}
              </button>
            </div>
          </div>
        )}

        {/* Records List */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3">
          {filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-slate-400 dark:text-slate-500">
              <History className="w-12 h-12 mx-auto mb-2 opacity-30 text-[#C9A227]" />
              <p className="text-sm font-semibold">{t.historyEmpty}</p>
            </div>
          ) : (
            filteredHistory.map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200/90 dark:border-slate-700/80 hover:border-[#003366] dark:hover:border-[#3B82F6] transition shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group"
              >
                {/* Left: Plot details */}
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-xl font-extrabold text-[#003366] dark:text-[#3B82F6]">
                      {item.plotNumber}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-blue-100 dark:bg-blue-950 text-[#003366] dark:text-blue-300 text-[11px] font-bold">
                      {item.community}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      • {item.municipality}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                        item.classification === 'cadastral_plot'
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300/60 dark:border-amber-800'
                          : 'bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.classification}
                    </span>
                    {user && item.synced === false && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300">
                        {isAr ? 'بانتظار المزامنة' : 'Pending Sync'}
                      </span>
                    )}
                  </div>

                  {/* Owner or Area Info if present */}
                  <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 flex-wrap">
                    {item.ownerName && (
                      <span className="flex items-center gap-1 font-medium">
                        <User className="w-3 h-3 text-[#C9A227]" />
                        <span>{item.ownerName}</span>
                      </span>
                    )}
                    {(item.landAreaSqFt || item.landAreaSqM) && (
                      <span className="flex items-center gap-1 font-medium">
                        <Ruler className="w-3 h-3 text-emerald-500" />
                        <span>
                          {item.landAreaSqFt ? `${item.landAreaSqFt} قدم²` : ''}
                          {item.landAreaSqFt && item.landAreaSqM ? ' / ' : ''}
                          {item.landAreaSqM ? `${item.landAreaSqM} م²` : ''}
                        </span>
                      </span>
                    )}
                  </div>

                  {/* Date and Coords */}
                  <div className="flex items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500 font-mono">
                    <span className="flex items-center gap-1 font-sans">
                      <Calendar className="w-3 h-3" />
                      <span>{formatDate(item.createdAt)}</span>
                    </span>
                    <span className="direction-ltr">
                      GPS: {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
                    </span>
                  </div>
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-2 w-full sm:w-auto justify-end pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200 dark:border-slate-700/60">
                  <button
                    onClick={() => loadHistoryRecord(item)}
                    className="flex-1 sm:flex-initial flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#003366] dark:bg-[#3B82F6] hover:opacity-90 text-white text-xs font-bold transition shadow-xs"
                    title={t.loadPlot}
                  >
                    <Compass className="w-3.5 h-3.5 text-[#C9A227]" />
                    <span>{t.loadPlot}</span>
                  </button>

                  <button
                    onClick={() => removePlotFromHistory(item.id)}
                    className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
                    title={t.deleteRecord}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 flex justify-end">
          <button
            onClick={() => setIsHistoryOpen(false)}
            className="px-5 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-xs font-bold text-slate-800 dark:text-slate-100 transition"
          >
            {t.close}
          </button>
        </div>
      </div>
    </div>
  );
};
