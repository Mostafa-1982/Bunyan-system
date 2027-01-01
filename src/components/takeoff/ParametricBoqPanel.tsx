import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileText,
  Download,
  Calculator,
  X,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Building2,
  User,
  Briefcase,
  MapPin,
  Save,
  Trash2,
  FolderOpen,
  FileDown,
} from 'lucide-react';
import {
  extractPdfTitleBlockFast,
  PdfTitleBlockMetadata,
} from '../../lib/pdfTitleBlockExtractor';
import {
  SavedBoqEstimate,
  deleteSavedBoqEstimate,
  exportParametricBoqToPdf,
  getSavedBoqEstimatesForProject,
  saveBoqEstimate,
} from '../../lib/boqEstimatesStorage';

export interface BoqOfficialHeader {
  ownerName: string;
  consultantName: string;
  buildingDescription: string;
  plotNumber: string;
  projectName: string;
  issueDate: string;
}

export interface ParametricBoqRow {
  id: string;
  itemCode: string;
  labelAr: string;
  labelEn: string;
  unit: string;
  formulaHint: string;
  quantity: number;
  unitRateAed: number;
}

interface ParametricBoqPanelProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  officialHeader: BoqOfficialHeader;
  onChangeOfficialHeader: (next: BoqOfficialHeader) => void;
  vatPct?: number;
  onOpenPdfViewer?: () => void;
}

function round2(n: number): number {
  return Number((Number.isFinite(n) ? n : 0).toFixed(2));
}

function computeDefaultRows(params: {
  builtUpAreaPerFloor: number;
  floorsCount: number;
  slabThicknessM: number;
  foundationConcreteRatio: number;
  rebarKgPerM3: number;
  blockworkAreaRatio: number;
  plasterSides: number;
  paintCoats: number;
}): ParametricBoqRow[] {
  const totalBua = Math.max(0, params.builtUpAreaPerFloor * params.floorsCount);
  const slabConcrete = params.builtUpAreaPerFloor * params.floorsCount * params.slabThicknessM;
  const colsBeamsConcrete = totalBua * 0.14;
  const foundationConcrete = params.builtUpAreaPerFloor * params.foundationConcreteRatio;
  const totalConcreteM3 = round2(slabConcrete + colsBeamsConcrete + foundationConcrete);

  const totalRebarTon = round2((totalConcreteM3 * params.rebarKgPerM3) / 1000);
  const blockworkM2 = round2(totalBua * params.blockworkAreaRatio);
  const plasterM2 = round2(blockworkM2 * params.plasterSides);
  const paintM2 = round2(plasterM2 * (params.paintCoats >= 2 ? 1.0 : 0.75));

  return [
    {
      id: 'concrete',
      itemCode: 'BOQ-01',
      labelAr: 'أعمال الخرسانة المسلحة (قواعد + أعمدة + كمرات + بلاطات)',
      labelEn: 'Reinforced Concrete Works',
      unit: 'm³',
      formulaHint: 'مساحة البناء × معامل القواعد والسماكة والأعمدة',
      quantity: totalConcreteM3,
      unitRateAed: 380,
    },
    {
      id: 'rebar',
      itemCode: 'BOQ-02',
      labelAr: 'حديد التسليح المقطوع والمربوط',
      labelEn: 'Deformed Steel Rebar',
      unit: 'ton',
      formulaHint: `${params.rebarKgPerM3} كجم لكل متر مكعب خرسانة`,
      quantity: totalRebarTon,
      unitRateAed: 2850,
    },
    {
      id: 'blockwork',
      itemCode: 'BOQ-03',
      labelAr: 'أعمال المباني والطابوق (خارجي وداخلي)',
      labelEn: 'CMU Blockwork Masonry',
      unit: 'm²',
      formulaHint: `مساحة البناء الإجمالية × ${params.blockworkAreaRatio}`,
      quantity: blockworkM2,
      unitRateAed: 95,
    },
    {
      id: 'plaster',
      itemCode: 'BOQ-04',
      labelAr: 'أعمال اللياسة / البلاستر (داخلي وخارجي)',
      labelEn: 'Cement Sand Plaster',
      unit: 'm²',
      formulaHint: `مساحة الطابوق × ${params.plasterSides} أوجه`,
      quantity: plasterM2,
      unitRateAed: 36,
    },
    {
      id: 'paint',
      itemCode: 'BOQ-05',
      labelAr: 'أعمال الأصباغ والدهانات النهائية',
      labelEn: 'Interior & Exterior Paint',
      unit: 'm²',
      formulaHint: `أساس + معجون + ${params.paintCoats} أوجه`,
      quantity: paintM2,
      unitRateAed: 24,
    },
  ];
}

export const ParametricBoqPanel: React.FC<ParametricBoqPanelProps> = ({
  isOpen,
  onClose,
  projectId,
  officialHeader,
  onChangeOfficialHeader,
  vatPct = 5,
  onOpenPdfViewer,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Parametric inputs
  const [builtUpAreaPerFloor, setBuiltUpAreaPerFloor] = useState<number>(280);
  const [floorsCount, setFloorsCount] = useState<number>(1);
  const [slabThicknessM, setSlabThicknessM] = useState<number>(0.22);
  const [foundationConcreteRatio, setFoundationConcreteRatio] = useState<number>(0.28);
  const [rebarKgPerM3, setRebarKgPerM3] = useState<number>(115);
  const [blockworkAreaRatio, setBlockworkAreaRatio] = useState<number>(1.35);
  const [plasterSides, setPlasterSides] = useState<number>(2);
  const [paintCoats, setPaintCoats] = useState<number>(2);

  // Editable BOQ rows
  const [manualOverrides, setManualOverrides] = useState<
    Record<string, { quantity?: number; unitRateAed?: number }>
  >({});

  // Saved BOQ estimates per project
  const [estimateTitle, setEstimateTitle] = useState<string>('');
  const [activeEstimateId, setActiveEstimateId] = useState<string | null>(null);
  const [savedEstimates, setSavedEstimates] = useState<SavedBoqEstimate[]>([]);
  const [isExportingPdf, setIsExportingPdf] = useState<boolean>(false);

  // Fast PDF title-block state
  const [isReadingPdf, setIsReadingPdf] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<{
    type: 'success' | 'info';
    text: string;
    meta?: PdfTitleBlockMetadata;
  } | null>(null);

  useEffect(() => {
    if (isOpen && projectId) {
      setSavedEstimates(getSavedBoqEstimatesForProject(projectId));
    }
  }, [isOpen, projectId]);

  const rows = useMemo<ParametricBoqRow[]>(() => {
    const base = computeDefaultRows({
      builtUpAreaPerFloor,
      floorsCount,
      slabThicknessM,
      foundationConcreteRatio,
      rebarKgPerM3,
      blockworkAreaRatio,
      plasterSides,
      paintCoats,
    });
    return base.map((r) => ({
      ...r,
      quantity:
        manualOverrides[r.id]?.quantity !== undefined
          ? manualOverrides[r.id]!.quantity!
          : r.quantity,
      unitRateAed:
        manualOverrides[r.id]?.unitRateAed !== undefined
          ? manualOverrides[r.id]!.unitRateAed!
          : r.unitRateAed,
    }));
  }, [
    builtUpAreaPerFloor,
    floorsCount,
    slabThicknessM,
    foundationConcreteRatio,
    rebarKgPerM3,
    blockworkAreaRatio,
    plasterSides,
    paintCoats,
    manualOverrides,
  ]);

  const subtotal = useMemo(
    () => round2(rows.reduce((sum, r) => sum + r.quantity * r.unitRateAed, 0)),
    [rows]
  );
  const vatAmount = useMemo(() => round2((subtotal * vatPct) / 100), [subtotal, vatPct]);
  const grandTotal = useMemo(() => round2(subtotal + vatAmount), [subtotal, vatAmount]);

  if (!isOpen) return null;

  const handleSaveEstimate = () => {
    const cleanTitle =
      estimateTitle.trim() ||
      `تقدير BOQ — ${officialHeader.plotNumber ? `قطعة ${officialHeader.plotNumber}` : new Date().toLocaleDateString('ar-AE')}`;
    const id = activeEstimateId || `boq-${Date.now()}`;
    const record: SavedBoqEstimate = {
      id,
      projectId,
      title: cleanTitle,
      savedAt: new Date().toISOString(),
      officialHeader: { ...officialHeader },
      params: {
        builtUpAreaPerFloor,
        floorsCount,
        slabThicknessM,
        foundationConcreteRatio,
        rebarKgPerM3,
        blockworkAreaRatio,
        plasterSides,
        paintCoats,
      },
      rows,
      vatPct,
      subtotal,
      vatAmount,
      grandTotal,
    };
    const nextList = saveBoqEstimate(record);
    setSavedEstimates(nextList);
    setActiveEstimateId(id);
    setEstimateTitle(cleanTitle);
    setPdfNotice({
      type: 'success',
      text: `تم حفظ التقدير "${cleanTitle}" داخل سجل هذا المشروع بنجاح (${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED).`,
    });
  };

  const handleLoadEstimate = (est: SavedBoqEstimate) => {
    setActiveEstimateId(est.id);
    setEstimateTitle(est.title);
    onChangeOfficialHeader(est.officialHeader);
    setBuiltUpAreaPerFloor(est.params.builtUpAreaPerFloor);
    setFloorsCount(est.params.floorsCount);
    setSlabThicknessM(est.params.slabThicknessM);
    setFoundationConcreteRatio(est.params.foundationConcreteRatio);
    setRebarKgPerM3(est.params.rebarKgPerM3);
    setBlockworkAreaRatio(est.params.blockworkAreaRatio);
    setPlasterSides(est.params.plasterSides);
    setPaintCoats(est.params.paintCoats);
    const nextOverrides: Record<string, { quantity?: number; unitRateAed?: number }> = {};
    est.rows.forEach((r) => {
      nextOverrides[r.id] = { quantity: r.quantity, unitRateAed: r.unitRateAed };
    });
    setManualOverrides(nextOverrides);
    setPdfNotice({
      type: 'info',
      text: `تم تحميل التقدير المحفوظ "${est.title}".`,
    });
  };

  const handleDeleteEstimate = (estId: string) => {
    const nextList = deleteSavedBoqEstimate(projectId, estId);
    setSavedEstimates(nextList);
    if (activeEstimateId === estId) {
      setActiveEstimateId(null);
      setEstimateTitle('');
    }
  };

  const handleFastPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsReadingPdf(true);
    setPdfNotice(null);
    try {
      const meta = await extractPdfTitleBlockFast(file);
      const foundAny = Boolean(
        meta.ownerName || meta.consultantName || meta.buildingDescription || meta.plotNumber
      );

      onChangeOfficialHeader({
        ...officialHeader,
        ownerName: meta.ownerName || officialHeader.ownerName,
        consultantName: meta.consultantName || officialHeader.consultantName,
        buildingDescription: meta.buildingDescription || officialHeader.buildingDescription,
        plotNumber: meta.plotNumber || officialHeader.plotNumber,
      });

      setPdfNotice({
        type: foundAny ? 'success' : 'info',
        text: foundAny
          ? `تمت قراءة ترويسة المخطط محلياً في المتصفح (الصفحة 1 من ${meta.pageCount}) دون أي مهلة خادم.`
          : `تم فتح الملف (${meta.pageCount} صفحات) لكن لم يُعثر على نص قابل للقراءة في الترويسة — يمكنك تعديل الحقول يدوياً أعلاه.`,
        meta,
      });
    } finally {
      setIsReadingPdf(false);
      e.target.value = '';
    }
  };

  const handleExportExcel = () => {
    const sheetData: Array<Array<string | number>> = [
      ['منظومة بنيان — جدول الكميات الذكي (Smart BOQ)', '', '', '', '', ''],
      ['اسم المشروع', officialHeader.projectName || '-', '', 'تاريخ الإصدار', officialHeader.issueDate, ''],
      ['اسم المالك (Owner)', officialHeader.ownerName || '-', '', 'رقم القطعة (Plot No.)', officialHeader.plotNumber || '-', ''],
      ['اسم الاستشاري (Consultant)', officialHeader.consultantName || '-', '', 'وصف المبنى (Description)', officialHeader.buildingDescription || '-', ''],
      ['مساحة الدور (م²)', builtUpAreaPerFloor, 'عدد الطوابق', floorsCount, 'إجمالي مساحة البناء (م²)', round2(builtUpAreaPerFloor * floorsCount)],
      [],
      ['الكود', 'البند الهندسي', 'الوحدة', 'الكمية', 'سعر الوحدة (AED)', 'الإجمالي (AED)'],
      ...rows.map((r) => [
        r.itemCode,
        r.labelAr,
        r.unit,
        r.quantity,
        r.unitRateAed,
        round2(r.quantity * r.unitRateAed),
      ]),
      [],
      ['', '', '', '', 'المجموع قبل الضريبة (AED)', subtotal],
      ['', '', '', '', `ضريبة القيمة المضافة (${vatPct}%)`, vatAmount],
      ['', '', '', '', 'الإجمالي النهائي شامل الضريبة (AED)', grandTotal],
    ];

    const ws = XLSX.utils.aoa_to_sheet(sheetData);
    ws['!cols'] = [
      { wch: 12 },
      { wch: 46 },
      { wch: 10 },
      { wch: 14 },
      { wch: 22 },
      { wch: 20 },
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Smart BOQ');
    const safePlot = (officialHeader.plotNumber || 'project').replace(/[^\w\-]/g, '_');
    XLSX.writeFile(wb, `AlBunyan_Smart_BOQ_${safePlot}.xlsx`);
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportParametricBoqToPdf({
        title: estimateTitle || officialHeader.projectName || 'تقدير حصر الكميات BOQ',
        officialHeader,
        builtUpAreaPerFloor,
        floorsCount,
        rows,
        vatPct,
        subtotal,
        vatAmount,
        grandTotal,
      });
    } finally {
      setIsExportingPdf(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="حاسبة BOQ الذكية وترويسة المخطط"
    >
      <div className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-2xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-slate-900 dark:text-slate-100 shadow-2xl overflow-hidden">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914]">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-xl bg-rose-500/12 border border-rose-500/30 text-[#E11D48] dark:text-[#F43F5E] flex items-center justify-center">
              <Calculator className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold">
                حاسبة BOQ الذكية + حفظ التقديرات وتصدير Excel / PDF
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                تعمل محلياً داخل المتصفح مع حفظ نسخ متعددة لكل مشروع
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/pdf"
              onChange={(e) => void handleFastPdfUpload(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isReadingPdf}
              className="h-8.5 px-3 rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE] hover:bg-cyan-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isReadingPdf ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <FileText className="h-3.5 w-3.5" />
              )}
              <span>قراءة ترويسة PDF</span>
            </button>

            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={isExportingPdf}
              className="h-8.5 px-3 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[#E11D48] dark:text-[#F43F5E] hover:bg-rose-500/20 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              {isExportingPdf ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileDown className="h-3.5 w-3.5" />}
              <span>تصدير PDF</span>
            </button>

            <button
              type="button"
              onClick={handleExportExcel}
              className="h-8.5 px-3.5 rounded-lg bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-sm shadow-rose-500/25 transition-all cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>تصدير Excel</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="h-8.5 w-8.5 rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] hover:text-rose-500 flex items-center justify-center cursor-pointer"
              aria-label="إغلاق"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {pdfNotice && (
            <div
              className={`rounded-xl border px-3.5 py-2.5 text-xs flex items-center justify-between gap-3 ${
                pdfNotice.type === 'success'
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                  : 'border-cyan-500/35 bg-cyan-500/10 text-cyan-800 dark:text-cyan-200'
              }`}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{pdfNotice.text}</span>
              </div>
              {onOpenPdfViewer && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPdfViewer();
                  }}
                  className="shrink-0 underline font-semibold cursor-pointer"
                >
                  فتح للقياس اليدوي بالماوس
                </button>
              )}
            </div>
          )}

          {/* Save & Version Strip for Active Project */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#040914]/70 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                type="text"
                value={estimateTitle}
                onChange={(e) => setEstimateTitle(e.target.value)}
                placeholder="اسم التقدير لحفظه في المشروع (مثال: تسعير الهيكل الأولي — النسخة 1)"
                className="flex-1 min-w-[220px] h-9 px-3 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-xs focus:outline-none focus:border-[#22D3EE]"
              />
              <button
                type="button"
                onClick={handleSaveEstimate}
                className="h-9 px-4 rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/20 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{activeEstimateId ? 'تحديث النسخة المحفوظة' : 'حفظ التقدير للمشروع'}</span>
              </button>
              {activeEstimateId && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveEstimateId(null);
                    setEstimateTitle('');
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-[#1E2E4A] text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  + نسخة جديدة
                </button>
              )}
            </div>

            {savedEstimates.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <FolderOpen className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>التقديرات المحفوظة لهذا المشروع ({savedEstimates.length})</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {savedEstimates.map((est) => {
                    const isSelected = activeEstimateId === est.id;
                    return (
                      <div
                        key={est.id}
                        className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-[11px] ${
                          isSelected
                            ? 'border-[#F43F5E] bg-rose-500/10 text-[#E11D48] dark:text-[#F43F5E]'
                            : 'border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleLoadEstimate(est)}
                          className="font-bold hover:underline cursor-pointer"
                        >
                          {est.title}
                        </button>
                        <span className="font-mono text-[10px] opacity-80">
                          {est.grandTotal.toLocaleString('en-US', { maximumFractionDigits: 0 })} AED
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDeleteEstimate(est.id)}
                          className="text-slate-400 hover:text-[#F43F5E] cursor-pointer"
                          title="حذف التقدير"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 1. Official Header Card */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#040914]/70 p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-xs font-extrabold text-slate-800 dark:text-white flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-[#E11D48] dark:text-[#F43F5E]" />
                <span>الترويسة الرسمية للمشروع (تُصدَّر تلقائياً في Excel و PDF)</span>
              </h3>
              <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                {officialHeader.issueDate}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <User className="h-3 w-3 text-[#22D3EE]" /> اسم المالك
                </span>
                <input
                  type="text"
                  value={officialHeader.ownerName}
                  onChange={(e) =>
                    onChangeOfficialHeader({ ...officialHeader, ownerName: e.target.value })
                  }
                  placeholder="يُستخرج من ترويسة PDF أو أدخله يدوياً"
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-xs focus:outline-none focus:border-[#F43F5E]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Briefcase className="h-3 w-3 text-[#22D3EE]" /> اسم الاستشاري
                </span>
                <input
                  type="text"
                  value={officialHeader.consultantName}
                  onChange={(e) =>
                    onChangeOfficialHeader({ ...officialHeader, consultantName: e.target.value })
                  }
                  placeholder="المكتب الاستشاري"
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-xs focus:outline-none focus:border-[#F43F5E]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <Building2 className="h-3 w-3 text-[#22D3EE]" /> وصف المبنى
                </span>
                <input
                  type="text"
                  value={officialHeader.buildingDescription}
                  onChange={(e) =>
                    onChangeOfficialHeader({
                      ...officialHeader,
                      buildingDescription: e.target.value,
                    })
                  }
                  placeholder="مثال: محلات أرضي / فيلا سكنية G+1"
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-xs focus:outline-none focus:border-[#F43F5E]"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1">
                  <MapPin className="h-3 w-3 text-[#22D3EE]" /> رقم القطعة
                </span>
                <input
                  type="text"
                  value={officialHeader.plotNumber}
                  onChange={(e) =>
                    onChangeOfficialHeader({ ...officialHeader, plotNumber: e.target.value })
                  }
                  placeholder="مثال: 783"
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] text-xs font-mono focus:outline-none focus:border-[#F43F5E]"
                />
              </label>
            </div>
          </div>

          {/* 2. Parametric Inputs */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white dark:bg-[#0A1324] p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-extrabold text-slate-800 dark:text-white">
                مدخلات الحصر البارامتري (يمكن تعديل أي بند مباشرة في الجدول أدناه)
              </h3>
              <button
                type="button"
                onClick={() => setManualOverrides({})}
                className="text-[11px] font-semibold text-[#0891B2] dark:text-[#22D3EE] hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" /> إعادة الحساب من المعادلات
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">مساحة الدور الواحد (م²)</span>
                <input
                  type="number"
                  min={1}
                  value={builtUpAreaPerFloor}
                  onChange={(e) => setBuiltUpAreaPerFloor(Math.max(0, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">عدد الطوابق</span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={floorsCount}
                  onChange={(e) => setFloorsCount(Math.max(1, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">سماكة البلاطة (م)</span>
                <input
                  type="number"
                  step="0.01"
                  min={0.1}
                  value={slabThicknessM}
                  onChange={(e) => setSlabThicknessM(Math.max(0.05, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">معامل خرسانة القواعد</span>
                <input
                  type="number"
                  step="0.02"
                  min={0.1}
                  value={foundationConcreteRatio}
                  onChange={(e) => setFoundationConcreteRatio(Math.max(0.05, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">كثافة الحديد (كجم/م³)</span>
                <input
                  type="number"
                  min={50}
                  max={250}
                  value={rebarKgPerM3}
                  onChange={(e) => setRebarKgPerM3(Math.max(40, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">معامل مساحة الطابوق</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.5}
                  value={blockworkAreaRatio}
                  onChange={(e) => setBlockworkAreaRatio(Math.max(0.2, Number(e.target.value)))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                />
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">أوجه البلاستر</span>
                <select
                  value={plasterSides}
                  onChange={(e) => setPlasterSides(Number(e.target.value))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] focus:outline-none focus:border-[#22D3EE]"
                >
                  <option value={1}>وجه واحد</option>
                  <option value={2}>وجهان (داخلي + خارجي)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">أوجه الأصباغ</span>
                <select
                  value={paintCoats}
                  onChange={(e) => setPaintCoats(Number(e.target.value))}
                  className="w-full h-8.5 px-2.5 rounded-lg border border-slate-300 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] focus:outline-none focus:border-[#22D3EE]"
                >
                  <option value={1}>أساس + وجه واحد</option>
                  <option value={2}>أساس + معجون + وجهان</option>
                  <option value={3}>نظام فاخر 3 أوجه</option>
                </select>
              </label>
            </div>
          </div>

          {/* 3. Editable BOQ Table */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] overflow-x-auto">
            <table className="w-full text-xs text-right">
              <thead className="bg-slate-100 dark:bg-[#040914] text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-[#1E2E4A]">
                <tr>
                  <th className="py-2.5 px-3 font-bold">الكود</th>
                  <th className="py-2.5 px-3 font-bold">البند الرئيسي</th>
                  <th className="py-2.5 px-3 font-bold text-center">الوحدة</th>
                  <th className="py-2.5 px-3 font-bold text-center">الكمية (قابل للتعديل)</th>
                  <th className="py-2.5 px-3 font-bold text-center">السعر AED</th>
                  <th className="py-2.5 px-3 font-bold text-left">الإجمالي AED</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-[#1E2E4A]">
                {rows.map((row) => {
                  const lineTotal = round2(row.quantity * row.unitRateAed);
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50 dark:hover:bg-[#040914]/50 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-mono font-bold text-[#0891B2] dark:text-[#22D3EE]">
                        {row.itemCode}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 dark:text-white">{row.labelAr}</div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">{row.formulaHint}</div>
                      </td>
                      <td className="py-2.5 px-3 text-center font-mono">{row.unit}</td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          step="0.01"
                          value={row.quantity}
                          onChange={(e) =>
                            setManualOverrides((prev) => ({
                              ...prev,
                              [row.id]: {
                                ...prev[row.id],
                                quantity: Math.max(0, Number(e.target.value)),
                              },
                            }))
                          }
                          className="w-24 h-7.5 px-2 rounded-md border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#040914] text-center font-mono tabular-nums font-bold focus:outline-none focus:border-[#F43F5E]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="number"
                          step="1"
                          value={row.unitRateAed}
                          onChange={(e) =>
                            setManualOverrides((prev) => ({
                              ...prev,
                              [row.id]: {
                                ...prev[row.id],
                                unitRateAed: Math.max(0, Number(e.target.value)),
                              },
                            }))
                          }
                          className="w-24 h-7.5 px-2 rounded-md border border-slate-300 dark:border-[#1E2E4A] bg-white dark:bg-[#040914] text-center font-mono tabular-nums focus:outline-none focus:border-[#22D3EE]"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-left font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {lineTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Totals Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] p-3.5">
              <div className="text-[11px] text-slate-500 dark:text-slate-400">المجموع قبل الضريبة</div>
              <div className="text-lg font-mono tabular-nums font-extrabold text-slate-900 dark:text-white mt-0.5">
                {subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED
              </div>
            </div>
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3.5">
              <div className="text-[11px] text-[#0891B2] dark:text-[#22D3EE]">
                ضريبة القيمة المضافة ({vatPct}%)
              </div>
              <div className="text-lg font-mono tabular-nums font-extrabold text-[#0891B2] dark:text-[#22D3EE] mt-0.5">
                {vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED
              </div>
            </div>
            <div className="rounded-xl border border-rose-500/35 bg-gradient-to-l from-[#E11D48]/15 to-[#F43F5E]/10 p-3.5">
              <div className="text-[11px] text-[#E11D48] dark:text-[#F43F5E] font-bold">
                الإجمالي النهائي شامل الضريبة
              </div>
              <div className="text-lg font-mono tabular-nums font-extrabold text-[#E11D48] dark:text-[#F43F5E] mt-0.5">
                {grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
