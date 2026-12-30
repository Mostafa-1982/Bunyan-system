import React from 'react';
import { WifiOff, RefreshCw, CloudUpload } from 'lucide-react';
import { useAppStore } from '../store/useAppStore';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  const { language, pendingSyncCount, cloudSyncStatus, user, syncWithCloud } = useAppStore();
  const isAr = language === 'ar';

  // Show only when offline or when authenticated user has pending mutations / sync error
  const showOffline = !isOnline;
  const showPending = isOnline && user && pendingSyncCount > 0;
  const showSyncError = isOnline && user && cloudSyncStatus === 'error' && pendingSyncCount === 0;

  if (!showOffline && !showPending && !showSyncError) {
    return null;
  }

  return (
    <div
      role="status"
      aria-live="polite"
      className={`rounded-xl border px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 transition-all ${
        showOffline
          ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200'
          : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/70 text-blue-900 dark:text-blue-200'
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        {showOffline ? (
          <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
        ) : (
          <CloudUpload className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
        )}
        <span className="font-semibold">
          {showOffline
            ? isAr
              ? 'وضع عدم الاتصال: محرك البحث المساحي المحلي يعمل بالكامل، وسيتم حفظ العمليات مؤقتاً ومزامنتها عند عودة الإنترنت.'
              : 'Offline mode: local cadastral lookup works normally; updates are queued securely for cloud sync on reconnect.'
            : showPending
            ? isAr
              ? `يوجد ${pendingSyncCount} سجل/عمليات بانتظار المزامنة مع السحابة.`
              : `${pendingSyncCount} pending operation(s) waiting for cloud synchronization.`
            : isAr
            ? 'تعذرت المزامنة السحابية الأخيرة. السجلات محفوظة محلياً.'
            : 'Last cloud sync encountered an error. Local records are safely preserved.'}
        </span>
      </div>

      {isOnline && user && (
        <button
          type="button"
          onClick={() => syncWithCloud()}
          disabled={cloudSyncStatus === 'syncing'}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#002B49] dark:bg-blue-600 text-white text-[11px] font-bold hover:opacity-90 transition disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw
            className={`w-3 h-3 ${cloudSyncStatus === 'syncing' ? 'animate-spin' : ''}`}
          />
          <span>{isAr ? 'مزامنة الآن' : 'Sync Now'}</span>
        </button>
      )}
    </div>
  );
};
