import React, { useState, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Modal, Button, StatusIndicator } from '../ui';
import {
  DatabaseBackup,
  Download,
  Upload,
  CheckCircle,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface BackupSyncModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const BackupSyncModal: React.FC<BackupSyncModalProps> = ({ isOpen, onClose }) => {
  const {
    t,
    language,
    projects,
    selectedProject,
    governmentTransactions,
    exportSystemBackup,
    restoreSystemBackup,
    syncStatus,
    pendingSyncCount,
    lastSyncTimestamp,
    isCloudAuthenticated,
    cloudUserEmail,
    loginWithGoogle,
    flushSyncOutbox,
    verifyProjectCloudSync,
  } = useApp();

  const isRtl = language === 'ar';
  const [restoreStatus, setRestoreStatus] = useState<{ success?: boolean; msg?: string } | null>(null);
  const [isVerifyingCloud, setIsVerifyingCloud] = useState(false);
  const [cloudVerifyResult, setCloudVerifyResult] = useState<{
    ok: boolean;
    status: string;
    msg: string;
    serverUpdatedAt?: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleVerifyCloud = async () => {
    setIsVerifyingCloud(true);
    setCloudVerifyResult(null);
    const res = await verifyProjectCloudSync(selectedProject?.id || projects[0]?.id);
    setIsVerifyingCloud(false);
    setCloudVerifyResult({
      ok: res.ok,
      status: res.status,
      msg: isRtl ? res.messageAr : res.messageEn,
      serverUpdatedAt: res.serverUpdatedAt,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const text = event.target?.result as string;
        const res = await restoreSystemBackup(text);
        if (res.success) {
          setRestoreStatus({
            success: true,
            msg: isRtl
              ? 'تمت استعادة كافة بيانات النظام والمشاريع والنماذج بنجاح.'
              : 'System data, projects, and models restored successfully.',
          });
          setTimeout(() => {
            onClose();
          }, 1400);
        } else {
          setRestoreStatus({ success: false, msg: res.error || (isRtl ? 'فشلت استعادة البيانات' : 'Restore failed') });
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="xl"
      title={t.backupTitle}
      subtitle={t.backupSubtitle}
      icon={<DatabaseBackup className="w-4 h-4" />}
      footer={
        <Button variant="outline" size="sm" onClick={onClose}>
          {isRtl ? 'إغلاق' : 'Close'}
        </Button>
      }
    >
      <div className="space-y-4 text-xs">
        {/* Sync Health Summary */}
        <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0E1729] border border-slate-200 dark:border-[#223049] space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <StatusIndicator
              tone={!isCloudAuthenticated ? 'warning' : syncStatus === 'error' ? 'danger' : syncStatus === 'offline' ? 'warning' : 'success'}
              label={t.autoSyncEnabled}
            />
            <span className="font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {!isCloudAuthenticated
                ? `Local Mode (${pendingSyncCount} queued)`
                : syncStatus === 'offline'
                ? `Offline (${pendingSyncCount} queued)`
                : syncStatus === 'error'
                ? 'Sync Warning'
                : `Cloud Connected${cloudUserEmail ? ` (${cloudUserEmail})` : ''}`}
            </span>
          </div>
          <div className="text-slate-600 dark:text-slate-400">
            {t.lastSyncTime}:{' '}
            <span className="font-mono text-slate-900 dark:text-slate-200 tabular-nums">
              {lastSyncTimestamp.toLocaleString()}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-slate-500 dark:text-slate-400 font-mono text-[11px]">{t.dbEngine}</span>
            <div className="flex flex-wrap items-center gap-2">
              {!isCloudAuthenticated ? (
                <button
                  type="button"
                  onClick={() => void loginWithGoogle()}
                  className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 shadow-sm shadow-rose-500/25 cursor-pointer"
                >
                  {isRtl ? 'ربط حساب Google للمزامنة السحابية' : 'Connect Google Cloud Sync'}
                </button>
              ) : (
                <>
                  {pendingSyncCount > 0 && (
                    <Button variant="outline" size="xs" onClick={() => void flushSyncOutbox()}>
                      {isRtl ? `مزامنة المعلق (${pendingSyncCount})` : `Sync Queued (${pendingSyncCount})`}
                    </Button>
                  )}
                  <button
                    type="button"
                    disabled={isVerifyingCloud}
                    onClick={() => void handleVerifyCloud()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 shadow-sm shadow-rose-500/25 disabled:opacity-60 cursor-pointer"
                  >
                    {isVerifyingCloud ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {isVerifyingCloud
                        ? isRtl ? 'جارِ التحقق من الخادم...' : 'Verifying...'
                        : isRtl ? 'تأكيد المزامنة السحابية الآن' : 'Verify Cloud Sync Now'}
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
          {cloudVerifyResult && (
            <div
              className={`mt-2 p-2.5 rounded-lg border text-[11px] flex items-start gap-2 ${
                cloudVerifyResult.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/60 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-700/60 text-amber-800 dark:text-amber-200'
              }`}
            >
              {cloudVerifyResult.ok ? (
                <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div className="space-y-0.5">
                <div className="font-semibold">{cloudVerifyResult.msg}</div>
                {cloudVerifyResult.serverUpdatedAt && (
                  <div className="font-mono text-[10px] opacity-80">
                    {isRtl ? 'ختم الخادم:' : 'Server Timestamp:'}{' '}
                    {new Date(cloudVerifyResult.serverUpdatedAt).toLocaleString()}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Counts */}
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0E1729] border border-slate-200 dark:border-[#223049]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              {isRtl ? 'المشاريع الإنشائية المسجلة' : 'Registered Projects'}
            </div>
            <div className="text-2xl font-bold text-slate-900 dark:text-white font-mono tabular-nums mt-1">
              {projects.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-white dark:bg-[#0E1729] border border-slate-200 dark:border-[#223049]">
            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-semibold">
              {isRtl ? 'المعاملات الحكومية المرتبطة' : 'Government Transactions'}
            </div>
            <div className="text-2xl font-bold text-[#9C742E] dark:text-[#C9A24D] font-mono tabular-nums mt-1">
              {governmentTransactions.length}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={exportSystemBackup}
            className="p-4 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#0E1729] dark:hover:bg-[#162033] border border-slate-200 dark:border-[#223049] hover:border-[#B48A3E] text-start flex flex-col justify-between transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#1B263B] text-slate-800 dark:text-[#C9A24D] flex items-center justify-center">
                <Download className="w-4 h-4" />
              </div>
              <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">JSON</span>
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{t.manualBackupBtn}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isRtl ? 'تصدير قاعدة البيانات كاملة بصيغة JSON' : 'Download full system snapshot'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="p-4 rounded-xl bg-white hover:bg-slate-50 dark:bg-[#0E1729] dark:hover:bg-[#162033] border border-slate-200 dark:border-[#223049] hover:border-amber-500 text-start flex flex-col justify-between transition-colors cursor-pointer"
          >
            <input
              type="file"
              ref={fileInputRef}
              accept=".json,application/json"
              onChange={handleFileUpload}
              className="hidden"
            />
            <div className="flex items-center justify-between mb-2">
              <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                <Upload className="w-4 h-4" />
              </div>
              <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">Restore</span>
            </div>
            <div>
              <div className="font-bold text-slate-900 dark:text-white">{t.restoreBackupBtn}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {isRtl ? 'رفع ملف نسخة سابقة واستعادة النظام' : 'Restore projects & records from backup'}
              </div>
            </div>
          </button>
        </div>

        {restoreStatus && (
          <div
            className={`p-3 rounded-lg border flex items-center gap-2 ${
              restoreStatus.success
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {restoreStatus.success ? (
              <CheckCircle className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{restoreStatus.msg}</span>
          </div>
        )}
      </div>
    </Modal>
  );
};
