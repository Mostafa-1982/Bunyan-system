import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  FileUp,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Calculator,
  Search,
  Trash2,
  ShieldCheck,
  Lock,
  X,
  Loader2,
  RotateCcw,
  FileText,
  Layers,
  Download,
  RefreshCw,
  StopCircle,
} from 'lucide-react';
import { auth } from '../../lib/firebase';
import { Role } from '../../types';
import { RateLibraryItem } from '../../types/takeoff';
import {
  BLUEPRINT_DISCIPLINES,
  BOQ_16_CATEGORIES,
  BlueprintDiscipline,
  DraftFilterMode,
  IncomingPdfExtractionItem,
  PdfBoqDraftState,
  PdfDraftRow,
  applyConcreteDimensionsToRow,
  canPromoteExtractedTakeoff,
  computeFourTakeoffKpis,
  computeRowTotalAed,
  createInitialPdfDraftState,
  createZeroedPdfDraftState,
  filterDraftRows,
  mergeExtractedPdfFindings,
  resolveRowConflictWithOccurrence,
} from '../../lib/pdfTakeoffCatalog';

import { exportPdfDraftToExcel } from './pdfDraftExport';

interface QueuedPdfFile {
  id: string;
  file: File;
  discipline: BlueprintDiscipline;
  status: 'pending' | 'processing' | 'error';
  error?: string;
}

interface PromoteDraftOptions {
  updateProjectBudget?: boolean;
}

interface PdfBlueprintExtractModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  userRole?: Role | null;
  rates: RateLibraryItem[];
  vatPct?: number;
  draftResetToken?: number;
  customDraftProjectName?: string;
  onRequestNewProjectReset?: (newProjectName?: string) => void;
  onPromoteDraft: (draft: PdfBoqDraftState, options?: PromoteDraftOptions) => void;
  onOpenReferencePdfViewer?: () => void;
  onOpenDxfOrDrawingUpload?: () => void;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error(`تعذر قراءة الملف: ${file.name}`));
    reader.readAsDataURL(file);
  });
}

function getDraftStorageKey(projectId: string): string {
  return `albunyan_pdf16_draft_v1_${projectId}`;
}

export const PdfBlueprintExtractModal: React.FC<PdfBlueprintExtractModalProps> = ({
  isOpen,
  onClose,
  projectId,
  projectName,
  userRole,
  rates,
  vatPct = 5,
  draftResetToken = 0,
  customDraftProjectName,
  onRequestNewProjectReset,
  onPromoteDraft,
  onOpenReferencePdfViewer,
  onOpenDxfOrDrawingUpload,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [draft, setDraft] = useState<PdfBoqDraftState>(() => {
    try {
      const saved = localStorage.getItem(getDraftStorageKey(projectId));
      if (saved) {
        const parsed = JSON.parse(saved) as PdfBoqDraftState;
        if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
          return parsed;
        }
      }
    } catch {
      // fallback to fresh draft
    }
    return createInitialPdfDraftState(projectId, rates);
  });

  // Reset or load project-specific draft when projectId changes
  useEffect(() => {
    try {
      const saved = localStorage.getItem(getDraftStorageKey(projectId));
      if (saved) {
        const parsed = JSON.parse(saved) as PdfBoqDraftState;
        if (parsed && Array.isArray(parsed.rows) && parsed.rows.length > 0) {
          setDraft(parsed);
          return;
        }
      }
    } catch {
      // ignore
    }
    setDraft(createInitialPdfDraftState(projectId, rates));
  }, [projectId]);

  // Persist ONLY as local review draft (never auto-writes to project BOQ / Firestore)
  useEffect(() => {
    try {
      localStorage.setItem(getDraftStorageKey(projectId), JSON.stringify(draft));
    } catch {
      // ignore quota
    }
  }, [draft, projectId]);

  const cancelQueueRef = useRef<boolean>(false);
  const [cancelRequested, setCancelRequested] = useState<boolean>(false);
  const [queuedFiles, setQueuedFiles] = useState<QueuedPdfFile[]>([]);
  const [incrementalMerge, setIncrementalMerge] = useState<boolean>(true);
  const [syncBudgetOnPromote, setSyncBudgetOnPromote] = useState<boolean>(false);
  const [isExtracting, setIsExtracting] = useState<boolean>(false);
  const [extractProgress, setExtractProgress] = useState<{
    currentIndex: number;
    totalCount: number;
    currentFileName: string;
    completedCount: number;
    failedCount: number;
    totalItemsExtracted: number;
  } | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [extractSuccessMsg, setExtractSuccessMsg] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState<boolean>(false);
  const [newProjectTitleInput, setNewProjectTitleInput] = useState<string>('');

  const [filterMode, setFilterMode] = useState<DraftFilterMode>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedCategories, setExpandedCategories] = useState<Record<string, boolean>>({
    '04': true,
    '05': true,
    '06': true,
  });
  const [concreteCalcRowCode, setConcreteCalcRowCode] = useState<string | null>(null);
  const [calcAreaInput, setCalcAreaInput] = useState<string>('180');
  const [calcThicknessInput, setCalcThicknessInput] = useState<string>('0.25');

  const canPromote = canPromoteExtractedTakeoff(userRole);

  // External reset trigger when "مشروع جديد / تصفير المسودة" is confirmed from main Takeoff toolbar
  useEffect(() => {
    if (draftResetToken <= 0) return;
    try {
      localStorage.removeItem(getDraftStorageKey(projectId));
      sessionStorage.removeItem(getDraftStorageKey(projectId));
    } catch {
      // ignore
    }
    setDraft(createZeroedPdfDraftState(projectId, rates, customDraftProjectName));
    setQueuedFiles([]);
    setExtractError(null);
    setExtractSuccessMsg(null);
    setSearchQuery('');
    setConcreteCalcRowCode(null);
  }, [draftResetToken]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExtracting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExtracting, onClose]);

  const kpis = useMemo(
    () => computeFourTakeoffKpis(draft.rows, vatPct),
    [draft.rows, vatPct]
  );

  const conflictRows = useMemo(
    () => draft.rows.filter((r) => r.hasConflict),
    [draft.rows]
  );

  const filteredRows = useMemo(
    () => filterDraftRows(draft.rows, filterMode, searchQuery),
    [draft.rows, filterMode, searchQuery]
  );

  const rowsByCategory = useMemo(() => {
    const grouped = new Map<string, PdfDraftRow[]>();
    for (const cat of BOQ_16_CATEGORIES) {
      grouped.set(cat.number, []);
    }
    for (const row of filteredRows) {
      const arr = grouped.get(row.categoryNumber);
      if (arr) arr.push(row);
    }
    return grouped;
  }, [filteredRows]);

  if (!isOpen) return null;

  const handleSelectFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (selected.length === 0) return;
    setExtractError(null);

    const pdfs = selected.filter(
      (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
    );
    if (pdfs.length !== selected.length) {
      setExtractError('يرجى اختيار ملفات PDF فقط لقراءة المخططات الهندسية.');
    }

    if (pdfs.length > 0) {
      const added: QueuedPdfFile[] = pdfs.map((file) => {
        const lower = file.name.toLowerCase();
        let guessed: BlueprintDiscipline = 'combined';
        if (lower.includes('struct') || lower.includes('إنشائ') || lower.includes('foundation')) {
          guessed = 'structural';
        } else if (lower.includes('arch') || lower.includes('معمار') || lower.includes('site')) {
          guessed = 'architectural';
        } else if (lower.includes('plumb') || lower.includes('drain') || lower.includes('صح')) {
          guessed = 'plumbing_water';
        } else if (lower.includes('elec') || lower.includes('كهرب') || lower.includes('telecom')) {
          guessed = 'electrical_telecom';
        } else if (lower.includes('hvac') || lower.includes('fire') || lower.includes('دفاع') || lower.includes('تكييف') || lower.includes('gas')) {
          guessed = 'civil_defense_hvac_gas';
        }
        return {
          id: `qf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          file,
          discipline: guessed,
          status: 'pending' as const,
        };
      });
      setQueuedFiles((prev) => [...prev, ...added].slice(0, 5));
    }
    e.target.value = '';
  };

  const handleAnalyzePdfs = async (targetIds?: string[]) => {
    const filesToProcess = targetIds
      ? queuedFiles.filter((qf) => targetIds.includes(qf.id))
      : [...queuedFiles];
    if (filesToProcess.length === 0 || isExtracting) return;

    cancelQueueRef.current = false;
    setCancelRequested(false);
    setIsExtracting(true);
    setExtractError(null);
    setExtractSuccessMsg(null);
    setExtractProgress({
      currentIndex: 1,
      totalCount: filesToProcess.length,
      currentFileName: filesToProcess[0].file.name,
      completedCount: 0,
      failedCount: 0,
      totalItemsExtracted: 0,
    });

    const targetIdSet = new Set(filesToProcess.map((f) => f.id));
    setQueuedFiles((prev) =>
      prev.map((item) =>
        targetIdSet.has(item.id)
          ? { ...item, status: 'pending', error: undefined }
          : item
      )
    );

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Bunyan-Client': '1',
    };
    if (userRole) {
      headers['X-Bunyan-Role'] = userRole;
    }
    if (auth?.currentUser) {
      try {
        const token = await auth.currentUser.getIdToken();
        if (token) headers['Authorization'] = `Bearer ${token}`;
      } catch {
        // proceed cleanly if token unavailable
      }
    }

    let workingDraft = draft;
    let totalExtracted = 0;
    let completedCount = 0;
    let failedCount = 0;
    let stoppedByUser = false;
    const failedMessages: string[] = [];

    try {
      for (let i = 0; i < filesToProcess.length; i++) {
        if (cancelQueueRef.current) {
          stoppedByUser = true;
          break;
        }

        const qf = filesToProcess[i];
        setQueuedFiles((prev) =>
          prev.map((item) =>
            item.id === qf.id ? { ...item, status: 'processing', error: undefined } : item
          )
        );
        setExtractProgress({
          currentIndex: i + 1,
          totalCount: filesToProcess.length,
          currentFileName: qf.file.name,
          completedCount,
          failedCount,
          totalItemsExtracted: totalExtracted,
        });

        try {
          const base64Data = await fileToBase64(qf.file);
          const resp = await fetch(`/api/takeoff/extract-pdf?t=${Date.now()}`, {
            method: 'POST',
            cache: 'no-store',
            headers: {
              ...headers,
              'Cache-Control': 'no-cache, no-store',
              Pragma: 'no-cache',
            },
            body: JSON.stringify({
              projectName: workingDraft.customProjectName || customDraftProjectName || projectName,
              defaultSlabThicknessM: workingDraft.defaultSlabThicknessM,
              defaultWallHeightM: workingDraft.defaultWallHeightM,
              files: [
                {
                  fileName: qf.file.name,
                  discipline: qf.discipline,
                  base64Data,
                },
              ],
            }),
          });

          const rawText = await resp.text();
          const trimmedText = rawText.trim();

          if (resp.status === 304) {
            throw new Error(
              `تم اعتراض الطلب من الذاكرة المؤقتة (HTTP 304) للملف "${qf.file.name}".`
            );
          }

          if (!trimmedText) {
            throw new Error(
              `استجابة فارغة من الخادم (HTTP ${resp.status} ${resp.statusText || ''}).`
            );
          }

          if (/^\s*(<!doctype|<html)/i.test(trimmedText)) {
            const titleMatch = trimmedText.match(/<title>([^<]+)<\/title>/i);
            const detail = titleMatch?.[1]?.trim() || resp.statusText || 'HTML Response';
            throw new Error(
              `الخادم أرجع صفحة HTML بدلاً من JSON (HTTP ${resp.status}: ${detail}).`
            );
          }

          let data: { error?: string; results?: unknown[] };
          try {
            data = JSON.parse(trimmedText) as { error?: string; results?: unknown[] };
          } catch {
            throw new Error(
              `تعذر تحليل استجابة JSON (HTTP ${resp.status}): ${trimmedText.slice(0, 140)}`
            );
          }

          if (!resp.ok) {
            throw new Error(
              `HTTP ${resp.status}: ${data?.error || resp.statusText || 'فشل تحليل الملف'}`
            );
          }

          const singleResults = (data?.results || []) as Array<{
            fileName: string;
            discipline: BlueprintDiscipline;
            sheetSummaryAr?: string;
            items: IncomingPdfExtractionItem[];
          }>;

          const catsToOpen = new Set<string>();
          for (const resItem of singleResults) {
            const shouldAppend = completedCount > 0 ? true : incrementalMerge;
            workingDraft = mergeExtractedPdfFindings(workingDraft, {
              fileName: resItem.fileName,
              discipline: resItem.discipline,
              items: resItem.items || [],
              incrementalAppend: shouldAppend,
              sheetSummaryAr: resItem.sheetSummaryAr,
              rateLibrary: rates,
            });
            totalExtracted += (resItem.items || []).length;
            for (const extracted of resItem.items || []) {
              const catPrefix = extracted.code.split('.')[0].padStart(2, '0');
              catsToOpen.add(catPrefix);
            }
          }

          completedCount += 1;
          setDraft(workingDraft);
          setQueuedFiles((prev) => prev.filter((item) => item.id !== qf.id));
          if (catsToOpen.size > 0) {
            setExpandedCategories((prev) => {
              const next = { ...prev };
              catsToOpen.forEach((c) => {
                next[c] = true;
              });
              return next;
            });
          }
        } catch (fileErr) {
          failedCount += 1;
          const msg =
            fileErr instanceof Error ? fileErr.message : 'فشلت قراءة الملف عبر الخادم.';
          failedMessages.push(`${qf.file.name}: ${msg}`);
          setQueuedFiles((prev) =>
            prev.map((item) =>
              item.id === qf.id ? { ...item, status: 'error', error: msg } : item
            )
          );
        }

        setExtractProgress({
          currentIndex: Math.min(i + 1, filesToProcess.length),
          totalCount: filesToProcess.length,
          currentFileName: qf.file.name,
          completedCount,
          failedCount,
          totalItemsExtracted: totalExtracted,
        });
      }

      if (completedCount > 0) {
        const suffix = stoppedByUser
          ? ' (تم إيقاف القائمة بناءً على طلبك بعد الملف الحالي)'
          : failedCount > 0
            ? `، وتعذر تحليل ${failedCount} ملف (يمكنك إعادة المحاولة لكل ملف أدناه).`
            : '.';
        setExtractSuccessMsg(
          `تم استخلاص ${totalExtracted} بنداً من ${completedCount} ملف PDF ودمجها تلقائياً داخل مسودة المراجعة${suffix}`
        );
      }

      if (failedMessages.length > 0) {
        setExtractError(
          `تعذر تحليل ${failedMessages.length} ملف: ${failedMessages[0]}`
        );
      } else if (stoppedByUser && completedCount === 0) {
        setExtractError('تم إيقاف قائمة التحليل قبل معالجة أي ملف.');
      }
    } finally {
      cancelQueueRef.current = false;
      setCancelRequested(false);
      setIsExtracting(false);
      setExtractProgress(null);
    }
  };

  const handleRowChange = (
    code: string,
    patch: Partial<Pick<PdfDraftRow, 'quantity' | 'unitRate' | 'isByOwner'>>
  ) => {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((row) => {
        if (row.code !== code) return row;
        const nextByOwner = patch.isByOwner ?? row.isByOwner;
        const nextRate = nextByOwner
          ? 0
          : patch.unitRate !== undefined
            ? Math.max(0, Number(patch.unitRate) || 0)
            : row.unitRate > 0
              ? row.unitRate
              : row.defaultRate;

        const nextQty =
          patch.quantity !== undefined
            ? Math.max(0, Number(patch.quantity) || 0)
            : row.quantity;

        return {
          ...row,
          quantity: nextQty,
          unitRate: nextRate,
          isByOwner: nextByOwner,
          confidence: row.confidence === 'none' ? 'manual' : row.confidence,
        };
      }),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleToggleByOwner = (row: PdfDraftRow) => {
    const nextByOwner = !row.isByOwner;
    handleRowChange(row.code, {
      isByOwner: nextByOwner,
      unitRate: nextByOwner ? 0 : row.unitRate > 0 ? row.unitRate : row.defaultRate,
    });
  };

  const handleApplyConcreteHelper = (row: PdfDraftRow) => {
    const area = parseFloat(calcAreaInput) || 0;
    const thickness = parseFloat(calcThicknessInput) || 0;
    if (area <= 0 || thickness <= 0) return;

    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.code === row.code ? applyConcreteDimensionsToRow(r, area, thickness) : r
      ),
      updatedAt: new Date().toISOString(),
    }));
    setConcreteCalcRowCode(null);
  };

  const handleResolveConflict = (rowCode: string, occurrenceId: string) => {
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r) =>
        r.code === rowCode ? resolveRowConflictWithOccurrence(r, occurrenceId) : r
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleConfirmZeroReset = () => {
    const chosenName = newProjectTitleInput.trim();
    try {
      localStorage.removeItem(getDraftStorageKey(projectId));
      sessionStorage.removeItem(getDraftStorageKey(projectId));
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const k = localStorage.key(i);
        if (k && k.startsWith('albunyan_pdf16_draft')) localStorage.removeItem(k);
      }
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith('albunyan_pdf16_draft')) sessionStorage.removeItem(k);
      }
    } catch {
      // ignore storage access issues
    }
    const zeroed = createZeroedPdfDraftState(projectId, rates, chosenName || undefined);
    setDraft(zeroed);
    setQueuedFiles([]);
    setExtractError(null);
    setSearchQuery('');
    setConcreteCalcRowCode(null);
    setIsResetConfirmOpen(false);
    setNewProjectTitleInput('');
    onRequestNewProjectReset?.(chosenName || undefined);
    setExtractSuccessMsg(
      chosenName
        ? `تم تصفير جميع الكميات والملفات وبدء مشروع جديد: "${chosenName}".`
        : 'تم تصفير جميع الكميات والتعديلات والملفات المرفوعة بنجاح.'
    );
  };

  const toggleCategory = (catNo: string) => {
    setExpandedCategories((prev) => ({ ...prev, [catNo]: !prev[catNo] }));
  };

  const toggleAllCategories = (expand: boolean) => {
    const next: Record<string, boolean> = {};
    BOQ_16_CATEGORIES.forEach((c) => {
      next[c.number] = expand;
    });
    setExpandedCategories(next);
  };

  const handlePromote = () => {
    if (!canPromote) return;
    onPromoteDraft(draft, { updateProjectBudget: syncBudgetOnPromote });
    onClose();
  };

  const handleExportDraftExcel = () => {
    try {
      exportPdfDraftToExcel(
        draft,
        draft.customProjectName || customDraftProjectName || projectName,
        vatPct
      );
      setExtractSuccessMsg('تم تصدير مسودة المقايسة (16 فئة) إلى ملف Excel (.xlsx) بنجاح.');
    } catch (err) {
      setExtractError(
        err instanceof Error ? err.message : 'تعذر تصدير مسودة المقايسة إلى Excel.'
      );
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="اختيار مخططات PDF واستخلاص المقايسة الهندسية"
    >
      <div
        className="w-full max-w-7xl h-[92vh] rounded-2xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
      >
        {/* Top Header */}
        <div
          className="px-4 sm:px-6 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{
                backgroundColor: 'var(--bg-surface-subtle)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--accent-cyan)',
              }}
            >
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold truncate">
                اختيار مخططات PDF — حصر الكميات الذكي (16 فئة هندسية)
              </h2>
              <p className="text-xs truncate" style={{ color: 'var(--text-muted)' }}>
                المشروع: {draft.customProjectName || customDraftProjectName || projectName} · قراءة المخططات الرقمية والممسوحة ضوئياً مع فحص التعارضات قبل الاعتماد
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setNewProjectTitleInput(draft.customProjectName || '');
                setIsResetConfirmOpen(true);
              }}
              className="h-8 px-3 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مشروع جديد / تصفير المسودة</span>
            </button>

            {onOpenReferencePdfViewer && (
              <button
                type="button"
                onClick={onOpenReferencePdfViewer}
                className="h-8 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <FileText className="w-3.5 h-3.5" style={{ color: 'var(--accent-cyan)' }} />
                <span>عارض القياس المرجعي PDF</span>
              </button>
            )}

            {onOpenDxfOrDrawingUpload && (
              <button
                type="button"
                onClick={onOpenDxfOrDrawingUpload}
                className="h-8 px-3 rounded-lg border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors hover:opacity-85"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-secondary)',
                }}
              >
                <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent-gold)' }} />
                <span>مخطط CAD / DXF اختياري</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={isExtracting}
              aria-label="إغلاق"
              className="w-8 h-8 rounded-lg flex items-center justify-center border cursor-pointer transition-colors disabled:opacity-50"
              style={{
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4 custom-scrollbar">
          {/* 1. Upload & Discipline Routing Bar */}
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface-subtle)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 flex-wrap">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  multiple
                  onChange={handleSelectFiles}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isExtracting}
                  className="h-9 px-4 rounded-lg text-xs font-bold text-white flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
                  style={{ backgroundColor: 'var(--accent-gold)' }}
                >
                  <FileUp className="w-4 h-4" />
                  <span>اختيار مخططات PDF (ملف مدمج أو عدة تخصصات)</span>
                </button>

                <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={incrementalMerge}
                    onChange={(e) => setIncrementalMerge(e.target.checked)}
                    className="rounded accent-amber-600"
                  />
                  <span>دمج مع مسودة المراجعة الحالية دون مسح القراءة السابقة</span>
                </label>
              </div>

              {/* Concrete Assistant Default Inputs */}
              <div className="flex items-center gap-2.5 flex-wrap text-xs">
                <div className="flex items-center gap-1.5">
                  <span style={{ color: 'var(--text-muted)' }}>سماكة السقف الافتراضية (م):</span>
                  <input
                    type="number"
                    min="0.05"
                    max="2"
                    step="0.05"
                    value={draft.defaultSlabThicknessM}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        defaultSlabThicknessM: Math.max(0.05, parseFloat(e.target.value) || 0.25),
                      }))
                    }
                    className="w-16 h-7 px-2 rounded border text-center font-mono font-bold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span style={{ color: 'var(--text-muted)' }}>ارتفاع الدور الافتراضي (م):</span>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    step="0.1"
                    value={draft.defaultWallHeightM}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        defaultWallHeightM: Math.max(1, parseFloat(e.target.value) || 3.2),
                      }))
                    }
                    className="w-16 h-7 px-2 rounded border text-center font-mono font-bold"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Queued Files List */}
            {queuedFiles.length > 0 && (
              <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {queuedFiles.map((qf) => (
                    <div
                      key={qf.id}
                      className={`p-2.5 rounded-lg border text-xs space-y-1.5 ${
                        qf.status === 'error'
                          ? 'border-rose-500/50 bg-rose-500/5'
                          : qf.status === 'processing'
                            ? 'border-cyan-500/50 bg-cyan-500/5'
                            : ''
                      }`}
                      style={
                        qf.status === 'pending'
                          ? {
                              backgroundColor: 'var(--bg-surface)',
                              borderColor: 'var(--border-hairline)',
                            }
                          : undefined
                      }
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            {qf.status === 'processing' && (
                              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 text-cyan-500" />
                            )}
                            {qf.status === 'error' && (
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-500" />
                            )}
                            <p className="font-bold truncate">{qf.file.name}</p>
                          </div>
                          <p className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                            {(qf.file.size / (1024 * 1024)).toFixed(2)} MB
                            {qf.status === 'processing' ? ' · جارٍ التحليل...' : ''}
                          </p>
                        </div>

                        <select
                          value={qf.discipline}
                          disabled={isExtracting}
                          onChange={(e) =>
                            setQueuedFiles((prev) =>
                              prev.map((item) =>
                                item.id === qf.id
                                  ? { ...item, discipline: e.target.value as BlueprintDiscipline }
                                  : item
                              )
                            )
                          }
                          className="h-8 px-2 rounded-md border text-xs font-semibold cursor-pointer disabled:opacity-60"
                          style={{
                            backgroundColor: 'var(--bg-canvas)',
                            borderColor: 'var(--border-hairline)',
                          }}
                        >
                          {Object.values(BLUEPRINT_DISCIPLINES).map((d) => (
                            <option key={d.id} value={d.id}>
                              {d.labelAr}
                            </option>
                          ))}
                        </select>

                        {qf.status === 'error' && !isExtracting && (
                          <button
                            type="button"
                            onClick={() => handleAnalyzePdfs([qf.id])}
                            className="h-8 px-2.5 rounded-md border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0"
                            title="إعادة محاولة تحليل هذا الملف"
                          >
                            <RefreshCw className="w-3 h-3" />
                            <span>إعادة</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={qf.status === 'processing'}
                          onClick={() =>
                            setQueuedFiles((prev) => prev.filter((item) => item.id !== qf.id))
                          }
                          className="p-1.5 rounded text-rose-500 hover:bg-rose-500/10 cursor-pointer disabled:opacity-40"
                          title="إزالة الملف"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {qf.status === 'error' && qf.error && (
                        <p className="text-[11px] text-rose-600 dark:text-rose-400 leading-snug">
                          {qf.error}
                        </p>
                      )}
                    </div>
                  ))}
                </div>

                {isExtracting && extractProgress && (
                  <div
                    className="p-3 rounded-lg border space-y-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span className="truncate" style={{ color: 'var(--accent-cyan)' }}>
                        جاري تحليل {extractProgress.currentIndex}/{extractProgress.totalCount}:{' '}
                        {extractProgress.currentFileName}...
                      </span>
                      <span className="font-mono shrink-0" style={{ color: 'var(--text-muted)' }}>
                        {Math.round(
                          ((extractProgress.completedCount + extractProgress.failedCount) /
                            Math.max(1, extractProgress.totalCount)) *
                            100
                        )}
                        % ({extractProgress.totalItemsExtracted} بند
                        {extractProgress.failedCount > 0 ? ` · ${extractProgress.failedCount} فشل` : ''})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${Math.max(
                            8,
                            Math.round(
                              ((extractProgress.completedCount + extractProgress.failedCount) /
                                Math.max(1, extractProgress.totalCount)) *
                                100
                            )
                          )}%`,
                          backgroundColor: 'var(--accent-cyan)',
                        }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 flex-wrap">
                  {!isExtracting && queuedFiles.some((f) => f.status === 'error') && (
                    <button
                      type="button"
                      onClick={() =>
                        handleAnalyzePdfs(
                          queuedFiles.filter((f) => f.status === 'error').map((f) => f.id)
                        )
                      }
                      className="h-9 px-4 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>
                        إعادة محاولة الفاشل ({queuedFiles.filter((f) => f.status === 'error').length})
                      </span>
                    </button>
                  )}

                  {isExtracting && (
                    <button
                      type="button"
                      disabled={cancelRequested}
                      onClick={() => {
                        cancelQueueRef.current = true;
                        setCancelRequested(true);
                      }}
                      className="h-9 px-3.5 rounded-lg border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      <StopCircle className="w-3.5 h-3.5" />
                      <span>
                        {cancelRequested ? 'سيتم الإيقاف بعد الملف الحالي...' : 'إيقاف بعد الملف الحالي'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleAnalyzePdfs()}
                    disabled={isExtracting}
                    className="h-9 px-5 rounded-lg text-xs font-bold text-white flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-60"
                    style={{ backgroundColor: 'var(--accent-cyan)' }}
                  >
                    {isExtracting && extractProgress ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>
                          جاري تحليل {extractProgress.currentIndex}/{extractProgress.totalCount}:{' '}
                          {extractProgress.currentFileName}
                        </span>
                      </>
                    ) : isExtracting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>جارٍ قراءة وتحليل مخططات PDF عبر الخادم...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>تحليل واستخلاص الكميات ({queuedFiles.length} ملف بالتسلسل)</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Uploaded Files History Summary */}
            {draft.uploadedFiles.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-bold block" style={{ color: 'var(--text-muted)' }}>
                  الملفات المقروءة في المسودة ({draft.uploadedFiles.length}):
                </span>
                <div className="flex flex-wrap items-stretch gap-2 text-[11px]">
                  {draft.uploadedFiles.map((f) => (
                    <div
                      key={f.id}
                      className="px-2.5 py-1.5 rounded-md border font-medium space-y-0.5 max-w-md"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-hairline)',
                      }}
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold">{f.fileName}</span>
                        <span style={{ color: 'var(--text-muted)' }}>
                          ({BLUEPRINT_DISCIPLINES[f.discipline].labelAr} · {f.extractedCount} بند
                          {f.conflictCount > 0 ? ` · ${f.conflictCount} تعارض` : ''})
                        </span>
                      </div>
                      {f.sheetSummaryAr && (
                        <p className="text-[10px] leading-snug" style={{ color: 'var(--text-muted)' }}>
                          {f.sheetSummaryAr}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {extractError && (
              <div className="p-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-400 text-xs flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{extractError}</span>
              </div>
            )}

            {extractSuccessMsg && (
              <div className="p-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{extractSuccessMsg}</span>
              </div>
            )}
          </div>

          {/* 2. Exactly 4 Live KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="p-3.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                إجمالي الكميات المستخلصة (AED)
              </p>
              <p
                className="text-lg sm:text-xl font-black font-mono tabular-nums mt-1"
                style={{ color: 'var(--accent-cyan)' }}
              >
                {kpis.totalExtractedCost.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                بنود تحتاج مراجعة وتوريد (PS/PC)
              </p>
              <p
                className="text-lg sm:text-xl font-black font-mono tabular-nums mt-1"
                style={{ color: 'var(--accent-gold)' }}
              >
                {kpis.reviewAndSupplyCount}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                الإجمالي قبل الضريبة (Subtotal)
              </p>
              <p className="text-lg sm:text-xl font-black font-mono tabular-nums mt-1">
                {kpis.subtotalBeforeVat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
            </div>

            <div
              className="p-3.5 rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-canvas)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-muted)' }}>
                ضريبة القيمة المضافة ({vatPct}% VAT)
              </p>
              <p className="text-lg sm:text-xl font-black font-mono tabular-nums mt-1 text-emerald-600 dark:text-emerald-400">
                {kpis.vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </p>
              <p className="text-[10px] font-mono tabular-nums mt-0.5" style={{ color: 'var(--text-muted)' }}>
                الإجمالي شامل الضريبة: {kpis.grandTotalWithVat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} د.إ
              </p>
            </div>
          </div>

          {/* 3. Cross-Discipline Conflict Alert Banner */}
          {conflictRows.length > 0 && (
            <div className="rounded-xl border border-amber-500/50 bg-amber-500/10 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-amber-700 dark:text-amber-300 text-xs font-extrabold">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  تنبيه تعارض عبر اللوحات ({conflictRows.length} بند) — تم منع الجمع المزدوج تلقائياً. يرجى اختيار المصدر المعتمد لكل بند:
                </span>
              </div>
              <div className="space-y-2">
                {conflictRows.map((cRow) => (
                  <div
                    key={cRow.code}
                    className="p-2.5 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div>
                      <span className="font-mono font-bold text-amber-600 dark:text-amber-400 ms-1.5">
                        [{cRow.code}]
                      </span>
                      <span className="font-bold">{cRow.titleAr}</span>
                      <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {cRow.conflictReason}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cRow.occurrences.map((occ) => (
                        <button
                          key={occ.id}
                          type="button"
                          onClick={() => handleResolveConflict(cRow.code, occ.id)}
                          className="px-2.5 py-1 rounded-md border text-[11px] font-bold cursor-pointer hover:bg-amber-500/15 border-amber-500/40"
                        >
                          اعتماد {occ.fileName} ({occ.pageOrTable}): {occ.quantity} {cRow.unit}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. Quick Filters & Accordion Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'needs_review', label: 'يحتاج تفصيل ومراجعة' },
                  { id: 'estimated', label: 'تقديري' },
                  { id: 'by_owner', label: 'من قبل المالك' },
                  { id: 'priced', label: 'مسعّر' },
                ] as const
              ).map((f) => {
                const active = filterMode === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilterMode(f.id)}
                    className="h-8 px-3 rounded-lg border text-xs font-bold cursor-pointer transition-colors"
                    style={{
                      backgroundColor: active ? 'var(--accent-gold)' : 'var(--bg-surface-subtle)',
                      borderColor: active ? 'var(--accent-gold)' : 'var(--border-hairline)',
                      color: active ? '#ffffff' : 'var(--text-secondary)',
                    }}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute start-2.5 top-2.5" style={{ color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="بحث بالكود أو البند أو الملف..."
                  className="h-8 ps-8 pe-3 rounded-lg border text-xs w-52 focus:outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-hairline)',
                  }}
                />
              </div>

              <button
                type="button"
                onClick={() => toggleAllCategories(true)}
                className="h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                فتح الكل
              </button>
              <button
                type="button"
                onClick={() => toggleAllCategories(false)}
                className="h-8 px-2.5 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                طي الكل
              </button>
            </div>
          </div>

          {/* 5. 16 Collapsible Category Accordions */}
          <div className="space-y-2.5">
            {BOQ_16_CATEGORIES.map((cat) => {
              const items = rowsByCategory.get(cat.number) || [];
              if (items.length === 0) return null;

              const isExpanded = Boolean(expandedCategories[cat.number]);
              const catSubtotal = items.reduce((sum, r) => sum + computeRowTotalAed(r), 0);
              const hasIssues = items.some((r) => r.hasConflict || r.needsReview);
              const activeCount = items.filter((r) => r.quantity > 0).length;

              return (
                <div
                  key={cat.number}
                  className="rounded-xl border overflow-hidden"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: hasIssues ? 'rgba(245, 158, 11, 0.5)' : 'var(--border-hairline)',
                  }}
                >
                  {/* Accordion Header */}
                  <button
                    type="button"
                    onClick={() => toggleCategory(cat.number)}
                    className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-start cursor-pointer transition-colors"
                    style={{ backgroundColor: 'var(--bg-surface-subtle)' }}
                  >
                    <div className="flex items-center gap-2.5">
                      {isExpanded ? (
                        <ChevronDown className="w-4 h-4 shrink-0" />
                      ) : (
                        <ChevronLeft className="w-4 h-4 shrink-0" />
                      )}
                      <span
                        className="font-mono text-xs font-black px-2 py-0.5 rounded border"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-hairline)',
                          color: 'var(--accent-gold)',
                        }}
                      >
                        {cat.number}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold">{cat.titleAr}</span>
                      <span className="text-[11px] hidden sm:inline" style={{ color: 'var(--text-muted)' }}>
                        ({cat.titleEn})
                      </span>
                      {hasIssues && (
                        <span className="text-[10px] font-bold text-amber-600 dark:text-amber-400">
                          · يحتاج مراجعة
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs">
                      <span style={{ color: 'var(--text-muted)' }}>
                        {activeCount}/{items.length} بنود بكميات
                      </span>
                      <span className="font-mono tabular-nums font-extrabold">
                        {catSubtotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED
                      </span>
                    </div>
                  </button>

                  {/* Accordion Interactive Rows */}
                  {isExpanded && (
                    <div className="divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                      {items.map((row) => {
                        const rowTotal = computeRowTotalAed(row);
                        const isConcreteCalcOpen = concreteCalcRowCode === row.code;

                        return (
                          <div key={row.code} className="p-3 space-y-2">
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-center text-xs">
                              {/* Code + AR/EN Title + Source + PS */}
                              <div className="lg:col-span-4 min-w-0 space-y-1">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span
                                    className="font-mono font-black text-xs px-1.5 py-0.5 rounded border"
                                    style={{
                                      backgroundColor: 'var(--bg-canvas)',
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--accent-cyan)',
                                    }}
                                  >
                                    {row.code}
                                  </span>
                                  <span className="font-bold">{row.titleAr}</span>
                                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    ({row.titleEn})
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                  <span>الوحدة: <strong className="font-mono">{row.unit}</strong></span>
                                  {row.psAllowance && (
                                    <span className="font-mono text-amber-600 dark:text-amber-400 font-semibold">
                                      · PS/PC: {row.psAllowance} AED
                                    </span>
                                  )}
                                  {row.sourceFile && (
                                    <span className="font-medium">
                                      · المصدر: {row.sourceFile}
                                      {row.sourceLocation ? ` (${row.sourceLocation})` : ''}
                                      {' — '}
                                      <strong
                                        className={
                                          row.confidence === 'verified'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-amber-600 dark:text-amber-400'
                                        }
                                      >
                                        {row.confidence === 'verified' ? 'مؤكد' : 'تقديري'}
                                      </strong>
                                    </span>
                                  )}
                                </div>

                                {row.extractionNotes && (
                                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                                    {row.extractionNotes}
                                  </p>
                                )}
                              </div>

                              {/* Quantity + Concrete m3 Helper */}
                              <div className="lg:col-span-2 flex items-center gap-1.5">
                                <div className="flex-1">
                                  <label className="block text-[10px] mb-0.5" style={{ color: 'var(--text-muted)' }}>
                                    الكمية ({row.unit})
                                  </label>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={row.quantity}
                                    onChange={(e) =>
                                      handleRowChange(row.code, {
                                        quantity: parseFloat(e.target.value) || 0,
                                      })
                                    }
                                    className="w-full h-8 px-2 rounded-md border font-mono tabular-nums font-bold text-center"
                                    style={{
                                      backgroundColor: 'var(--bg-canvas)',
                                      borderColor: 'var(--border-hairline)',
                                    }}
                                  />
                                </div>

                                {row.needsConcreteHelper && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConcreteCalcRowCode(isConcreteCalcOpen ? null : row.code);
                                      setCalcAreaInput(String(row.areaBasisM2 || 180));
                                      setCalcThicknessInput(
                                        String(row.thicknessOrHeightM || draft.defaultSlabThicknessM)
                                      );
                                    }}
                                    title="حساب حجم الخرسانة من المساحة × السماكة/الارتفاع"
                                    className="mt-4 h-8 w-8 rounded-md border flex items-center justify-center shrink-0 cursor-pointer"
                                    style={{
                                      backgroundColor: 'var(--bg-surface-subtle)',
                                      borderColor: 'var(--border-hairline)',
                                      color: 'var(--accent-cyan)',
                                    }}
                                  >
                                    <Calculator className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>

                              {/* Unit Rate (AED) */}
                              <div className="lg:col-span-2">
                                <label className="block text-[10px] mb-0.5" style={{ color: 'var(--text-muted)' }}>
                                  سعر الوحدة (AED)
                                </label>
                                <input
                                  type="number"
                                  min="0"
                                  step="0.5"
                                  disabled={row.isByOwner}
                                  value={row.isByOwner ? 0 : row.unitRate}
                                  onChange={(e) =>
                                    handleRowChange(row.code, {
                                      unitRate: parseFloat(e.target.value) || 0,
                                    })
                                  }
                                  className="w-full h-8 px-2 rounded-md border font-mono tabular-nums font-bold text-center disabled:opacity-50"
                                  style={{
                                    backgroundColor: 'var(--bg-canvas)',
                                    borderColor: 'var(--border-hairline)',
                                  }}
                                />
                              </div>

                              {/* Toggle: Priced <-> By Owner (0.00) */}
                              <div className="lg:col-span-2 flex flex-col items-stretch">
                                <span className="text-[10px] mb-0.5" style={{ color: 'var(--text-muted)' }}>
                                  التسعير
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleToggleByOwner(row)}
                                  className={`h-8 px-2 rounded-md border text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                                    row.isByOwner
                                      ? 'border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                      : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                  }`}
                                >
                                  {row.isByOwner ? 'من قبل المالك = 0.00' : 'مسعّر'}
                                </button>
                              </div>

                              {/* Live Row Total */}
                              <div className="lg:col-span-2 text-end">
                                <span className="block text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                  الإجمالي
                                </span>
                                <span className="font-mono tabular-nums font-black text-sm">
                                  {rowTotal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                            </div>

                            {/* Concrete m3 Quick Dimension Assistant Bar */}
                            {isConcreteCalcOpen && (
                              <div
                                className="p-2.5 rounded-lg border flex flex-wrap items-center gap-2 text-xs"
                                style={{
                                  backgroundColor: 'var(--bg-canvas)',
                                  borderColor: 'var(--border-hairline)',
                                }}
                              >
                                <span className="font-bold" style={{ color: 'var(--accent-cyan)' }}>
                                  حاسبة حجم الخرسانة ({row.code}):
                                </span>
                                <label className="flex items-center gap-1">
                                  <span>المساحة (م²):</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.5"
                                    value={calcAreaInput}
                                    onChange={(e) => setCalcAreaInput(e.target.value)}
                                    className="w-20 h-7 px-2 rounded border font-mono text-center"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor: 'var(--border-hairline)',
                                    }}
                                  />
                                </label>
                                <span>×</span>
                                <label className="flex items-center gap-1">
                                  <span>السماكة / الارتفاع (م):</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    value={calcThicknessInput}
                                    onChange={(e) => setCalcThicknessInput(e.target.value)}
                                    className="w-20 h-7 px-2 rounded border font-mono text-center"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor: 'var(--border-hairline)',
                                    }}
                                  />
                                </label>
                                <span className="font-mono font-bold">
                                  = {((parseFloat(calcAreaInput) || 0) * (parseFloat(calcThicknessInput) || 0)).toFixed(3)} m³
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleApplyConcreteHelper(row)}
                                  className="h-7 px-3 rounded text-white font-bold cursor-pointer"
                                  style={{ backgroundColor: 'var(--accent-cyan)' }}
                                >
                                  اعتماد الحجم
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Sticky Footer with Engineer/Admin Gate */}
        <div
          className="px-4 sm:px-6 py-3 border-t flex flex-wrap items-center justify-between gap-3 shrink-0"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div className="space-y-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
            {canPromote ? (
              <>
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>
                    مسودة المراجعة معزولة عن المقايسة المعتمدة ولن تُحفظ في المشروع أو السحابة إلا عند ضغط الترحيل.
                  </span>
                </div>
                <label className="flex items-center gap-2 text-[11px] font-semibold cursor-pointer ps-6" style={{ color: 'var(--text-secondary)' }}>
                  <input
                    type="checkbox"
                    checked={syncBudgetOnPromote}
                    onChange={(e) => setSyncBudgetOnPromote(e.target.checked)}
                    className="rounded accent-amber-600"
                  />
                  <span>
                    تحديث الميزانية المعتمدة للمشروع بإجمالي المقايسة شامل الضريبة ({kpis.grandTotalWithVat.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} AED)
                  </span>
                </label>
              </>
            ) : (
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-amber-600 dark:text-amber-400 font-semibold">
                  الترحيل إلى بنود المقايسة المعتمدة محصور على صلاحية المهندس أو مدير النظام فقط.
                </span>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={handleExportDraftExcel}
              className="h-9 px-3 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>تصدير Excel</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setNewProjectTitleInput(draft.customProjectName || '');
                setIsResetConfirmOpen(true);
              }}
              className="h-9 px-3 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-700 dark:text-rose-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>مشروع جديد / تصفير المسودة</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              حفظ كمسودة وإغلاق
            </button>

            <button
              type="button"
              disabled={!canPromote || conflictRows.length > 0}
              onClick={handlePromote}
              title={
                !canPromote
                  ? 'صلاحية الترحيل محصورة للمهندس أو الأدمن'
                  : conflictRows.length > 0
                    ? 'يرجى حسم التعارضات المحددة أعلاه قبل الترحيل'
                    : 'ترحيل البنود المعتمدة إلى جدول كميات المشروع'
              }
              className="h-9 px-4 rounded-lg text-xs font-extrabold text-white flex items-center gap-2 cursor-pointer transition-opacity hover:opacity-90 disabled:opacity-45 disabled:cursor-not-allowed"
              style={{ backgroundColor: 'var(--accent-gold)' }}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>ترحيل إلى بنود المقايسة المعتمدة</span>
            </button>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for New Project / Reset Draft */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 p-4">
          <div
            className="w-full max-w-md rounded-2xl border p-5 shadow-2xl space-y-4"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
              color: 'var(--text-primary)',
            }}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold">مشروع جديد / تصفير المسودة</h3>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  هل أنت متأكد من تصفير جميع الكميات والملفات المرفوعة لبدء مشروع جديد؟
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                اسم المشروع الجديد (اختياري):
              </label>
              <input
                type="text"
                value={newProjectTitleInput}
                onChange={(e) => setNewProjectTitleInput(e.target.value)}
                placeholder="مثال: فيلا سكنية جديدة - الشارقة"
                className="w-full h-9 px-3 rounded-lg border text-xs focus:outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-hairline)',
                }}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="h-9 px-4 rounded-lg border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--bg-surface-subtle)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={handleConfirmZeroReset}
                className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors"
              >
                تأكيد التصفير وبدء مشروع جديد
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
