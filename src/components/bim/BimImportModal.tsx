import React, { useState } from 'react';
import {
  UploadCloud,
  Image,
  CheckCircle2,
  RefreshCw,
  AlertTriangle,
  Sliders,
  FileCheck,
  FileText,
  Layers,
} from 'lucide-react';
import { analyzeDrawingFile, recalibrateBimModel, FileParseResult } from './drawingAnalyzer';
import { BimElement, DrawingAnalysisReport } from './types';
import type { Project, ProjectDocument } from '../../types';
import { extractIdbDocId, loadDocumentBytes } from '../../lib/documentStorage';
import { ensurePdfWorker } from '../../lib/pdfWorkerConfig';
import { getModelVerificationBadgeStyle } from './BimAuditModal';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface PdfPagePreview {
  pageNumber: number;
  dataUrl: string;
  widthMm: number;
  heightMm: number;
  aspectRatio: number;
}

interface BimImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (elements: BimElement[], report: DrawingAnalysisReport) => void;
  project?: Project | null;
}

export const BimImportModal: React.FC<BimImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
  project,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedPreset, setSelectedPreset] = useState<string>('autocad_rcc');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [pendingParseResult, setPendingParseResult] = useState<FileParseResult | null>(null);

  // Interactive calibration fields for PDF / Images / DWG
  const [calLength, setCalLength] = useState<string>('16');
  const [calWidth, setCalWidth] = useState<string>('12');
  const [calFloors, setCalFloors] = useState<string>('1');
  const [calHeight, setCalHeight] = useState<string>('3.5');

  // Multi-page PDF sheet selector state
  const [pdfTotalPages, setPdfTotalPages] = useState<number>(0);
  const [pdfPages, setPdfPages] = useState<PdfPagePreview[]>([]);
  const [selectedPdfPage, setSelectedPdfPage] = useState<number>(1);
  const [isRenderingPdfPages, setIsRenderingPdfPages] = useState<boolean>(false);

  if (!isOpen) return null;

  const sampleDrawings = [
    {
      id: 'autocad_rcc',
      title: 'مخطط الهيكل الخرساني المرجعي (AutoCAD 3D RCC Isometric)',
      file: '/assets/aistudio/5c288acb8dbaff327b8540d1766fd77e72d6b2ab6fb27ca7342c06bb63a21865_65aa9513.jpg',
      specs: '24.0m × 12.0m · 4 طوابق · مناسيب -1.2m إلى +12.0m · محاور 1-5 و A-C',
      type: 'Reference Structural CAD (4 Storeys)',
    },
    {
      id: 'revit_structure',
      title: 'المجسم الإنشائي المرجعي وفتحة الدرج (Revit 3D Structure)',
      file: '/assets/aistudio/e545a336f931be61be345ff2106834e2b429898fd0d6a6d16839eb34777a79a9_2de26311.jpg',
      specs: 'أعمدة وجسور وقواعد مع تفصيلة بيت الدرج والمصعد بالبلاطة',
      type: 'Reference Revit Structural Model',
    },
    {
      id: 'mep_section',
      title: 'قطاع مرجعي معماري وكهروميكانيكي (MEP & Architectural Section)',
      file: '/assets/aistudio/0339403fc0b6d2c04154acd5d0359e4158325e8125c7c419729c0b0257af2873_1e179de4.jpg',
      specs: 'مجاري تكييف HVAC، مواسير صحية، واجهات زجاجية، وسلالم',
      type: 'Reference Integrated Section',
    },
    {
      id: 'revit_browser',
      title: 'نموذج ريفيت مرجعي كامل (Revit Project Browser View)',
      file: '/assets/aistudio/0497f4ff4cb33b2c47a2b97396967caf29db43dfb3e0d1ac4963adc7289f7100_6a4646c6.jpg',
      specs: 'شجرة العناصر، المناسيب، وجداول الحصر الإنشائية',
      type: 'Reference Master Dataset',
    },
  ];

  const handleClose = () => {
    setPendingParseResult(null);
    setPdfPages([]);
    setPdfTotalPages(0);
    setSelectedPdfPage(1);
    onClose();
  };

  const renderPdfSheetPreviews = async (file: File) => {
    setIsRenderingPdfPages(true);
    setPdfPages([]);
    setPdfTotalPages(0);
    setSelectedPdfPage(1);
    try {
      const pdfjs = await ensurePdfWorker();
      const buffer = await file.arrayBuffer();
      const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
      const pdfDoc = await loadingTask.promise;
      const total = pdfDoc.numPages || 1;
      setPdfTotalPages(total);
      const limit = Math.min(total, 8);
      const previews: PdfPagePreview[] = [];

      for (let pageNum = 1; pageNum <= limit; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const baseViewport = page.getViewport({ scale: 1 });
        // PDF points are 1/72 inch => 25.4 / 72 mm
        const ptToMm = 25.4 / 72;
        const widthMm = Math.round(baseViewport.width * ptToMm);
        const heightMm = Math.round(baseViewport.height * ptToMm);
        const maxSide = 720;
        const scale = Math.min(1.3, maxSide / Math.max(baseViewport.width, baseViewport.height, 1));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.floor(viewport.width));
        canvas.height = Math.max(1, Math.floor(viewport.height));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          await page.render({ canvasContext: ctx, viewport, canvas }).promise;
          previews.push({
            pageNumber: pageNum,
            dataUrl: canvas.toDataURL('image/jpeg', 0.82),
            widthMm,
            heightMm,
            aspectRatio: baseViewport.width / Math.max(1, baseViewport.height),
          });
        }
      }
      setPdfPages(previews);
      await loadingTask.destroy();
    } catch (err) {
      console.warn('PDF sheet preview skipped:', err);
    } finally {
      setIsRenderingPdfPages(false);
    }
  };

  const applyParsedResult = (result: FileParseResult) => {
    const needsReviewStep =
      result.report.modelVerificationStatus === 'CALIBRATION REQUIRED' ||
      result.report.modelVerificationStatus === 'HUMAN REVIEW REQUIRED' ||
      result.report.calibration?.requiresUserCalibration;

    if (needsReviewStep) {
      setPendingParseResult(result);
      setCalLength(String(result.report.overallDimensions.length || 16));
      setCalWidth(String(result.report.overallDimensions.width || 12));
      setCalFloors(String(result.report.storeysCount || 1));
      setCalHeight(String(result.report.calibration?.storeyHeightM || 3.5));
      setIsProcessing(false);
      setStatusMessage('تم فحص الملف — يرجى تأكيد أو معايرة الأبعاد وعدد الطوابق أدناه قبل البناء النهائي.');
      return;
    }

    setIsProcessing(false);
    setPendingParseResult(null);
    onImportComplete(result.generatedElements, result.report);
    onClose();
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setPendingParseResult(null);
    setPdfPages([]);
    setPdfTotalPages(0);
    setSelectedPdfPage(1);
    setStatusMessage(`جاري قراءة واستخراج البيانات الهندسية الفعلية من ${file.name}...`);

    try {
      const isPdf = file.name.toLowerCase().endsWith('.pdf') || file.type === 'application/pdf';
      const [result] = await Promise.all([
        analyzeDrawingFile(file),
        isPdf ? renderPdfSheetPreviews(file) : Promise.resolve(),
      ]);
      applyParsedResult(result);
    } catch (err) {
      console.error(err);
      setIsProcessing(false);
      setStatusMessage('تعذر تحليل الملف — تأكد من سلامة صيغة IFC / DXF / PDF / الصورة.');
    }
  };

  const handleImportProjectDocument = async (docItem: ProjectDocument) => {
    setIsProcessing(true);
    setPendingParseResult(null);
    setStatusMessage(`جاري تحميل وثيقة المشروع: ${docItem.fileName || docItem.title}...`);

    try {
      let fileForAnalysis: File | null = null;
      const targetUrl = docItem.url || docItem.storageKey || '';
      const idbId =
        extractIdbDocId(targetUrl) ||
        extractIdbDocId(docItem.id) ||
        (docItem.storageKey?.startsWith('idb://') ? docItem.storageKey.replace('idb://', '') : null);

      if (idbId) {
        const bytes = await loadDocumentBytes(idbId);
        if (bytes && bytes.length > 0) {
          fileForAnalysis = new File([bytes.slice()], docItem.fileName || `${docItem.title}.pdf`, {
            type: 'application/pdf',
          });
        }
      } else if (docItem.url && !docItem.url.startsWith('idb://')) {
        const res = await fetch(docItem.url);
        if (res.ok) {
          const blob = await res.blob();
          fileForAnalysis = new File([blob], docItem.fileName || docItem.title, { type: blob.type });
        }
      }

      if (!fileForAnalysis) {
        setIsProcessing(false);
        setStatusMessage(
          `ملف الوثيقة "${docItem.fileName}" مسجل كبيانات وصفية فقط — ارفع ملف المصدر مباشرة من جهازك للتحليل الهندسي.`
        );
        return;
      }

      const isPdf = fileForAnalysis.name.toLowerCase().endsWith('.pdf') || fileForAnalysis.type === 'application/pdf';
      const [result] = await Promise.all([
        analyzeDrawingFile(fileForAnalysis),
        isPdf ? renderPdfSheetPreviews(fileForAnalysis) : Promise.resolve(),
      ]);
      applyParsedResult(result);
    } catch (err) {
      console.error(err);
      setIsProcessing(false);
      setStatusMessage('تعذر قراءة ملف الوثيقة من التخزين المحلي.');
    }
  };

  const handleConfirmCalibrationAndBuild = () => {
    if (!pendingParseResult) return;
    const lengthM = Math.max(3, parseFloat(calLength) || 14);
    const widthM = Math.max(3, parseFloat(calWidth) || 12);
    const floorCount = Math.max(1, Math.min(20, Math.round(parseFloat(calFloors) || 1)));
    const storeyHeightM = Math.max(2.6, Math.min(8, parseFloat(calHeight) || 3.5));
    const activePdfPreview = pdfPages.find((p) => p.pageNumber === selectedPdfPage);

    const recalibrated = recalibrateBimModel({
      fileName: pendingParseResult.fileName,
      sourceType: pendingParseResult.report.sourceType,
      lengthM,
      widthM,
      floorCount,
      storeyHeightM,
      typology: pendingParseResult.report.buildingTypology,
      projectId: project?.id,
      projectName: project?.name,
      existingElements: pendingParseResult.generatedElements,
      imagePreviewDataUrl:
        activePdfPreview?.dataUrl || pendingParseResult.report.calibration?.imagePreviewDataUrl,
      imageAspectRatio:
        activePdfPreview?.aspectRatio || pendingParseResult.report.calibration?.imageAspectRatio,
    });

    setPendingParseResult(null);
    setPdfPages([]);
    setPdfTotalPages(0);
    onImportComplete(recalibrated.elements, recalibrated.report);
    onClose();
  };

  const handleAcceptUnconfirmedAsDraft = () => {
    if (!pendingParseResult) return;
    const result = pendingParseResult;
    setPendingParseResult(null);
    onImportComplete(result.generatedElements, result.report);
    onClose();
  };

  const handleLoadPreset = async (presetId: string) => {
    const preset = sampleDrawings.find((d) => d.id === presetId) || sampleDrawings[0];
    setIsProcessing(true);
    setStatusMessage(`جاري تحميل النموذج المرجعي: ${preset.title}...`);

    try {
      const presetFileName = preset.file.split('/').pop() || `${preset.id}.jpg`;
      const fileForAnalysis = new File(['reference'], presetFileName, { type: 'image/jpeg' });
      const result = await analyzeDrawingFile(fileForAnalysis, { loadReferencePreset: true });
      result.report.drawingTitle = preset.title;
      result.report.sourceFile = `${preset.title} (${preset.type})`;

      setIsProcessing(false);
      onImportComplete(result.generatedElements, result.report);
      onClose();
    } catch (err) {
      console.error(err);
      setIsProcessing(false);
      setStatusMessage('حدث خطأ أثناء تحميل النموذج المرجعي.');
    }
  };

  const projectDrawingDocs = (project?.documents || []).filter((d) =>
    ['architectural', 'structural', 'mep'].includes(d.category)
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      maxWidth="2xl"
      bodyClassName="p-5 space-y-4 text-xs"
      icon={<UploadCloud className="w-5 h-5" />}
      title="استيراد المخططات الهندسية ونماذج BIM (IFC / DXF / PDF / CAD / Image)"
      subtitle="محرك استخراج مطابق للأصل (Source Drawing = BIM Model) بدون افتراض طوابق وهمية"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            النظام يلتزم بقاعدة SOURCE DRAWING = BIM MODEL بالمقياس المتري
          </span>

          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={handleClose}>
              إلغاء
            </Button>
            <Button
              variant="gold"
              size="sm"
              loading={isProcessing}
              onClick={() => void handleLoadPreset(selectedPreset)}
              icon={<CheckCircle2 className="w-4 h-4" />}
            >
              تحميل اللوحة المرجعية المختارة
            </Button>
          </div>
        </div>
      }
    >
      {/* File Upload Drop Zone */}
      <label className="border-2 border-dashed border-slate-300 dark:border-[#324464] hover:border-[#B48A3E] dark:hover:border-[#C9A24D] rounded-xl p-5 flex flex-col items-center justify-center text-center cursor-pointer bg-slate-50/70 dark:bg-[#0E1729] hover:bg-slate-100/70 dark:hover:bg-[#141E33] transition-colors group">
        <UploadCloud className="w-9 h-9 text-[#B48A3E] dark:text-[#C9A24D] group-hover:scale-105 transition-transform mb-2" />
        <span className="font-bold text-slate-900 dark:text-white text-sm">
          انقر لرفع مخطط IFC أو DXF أو PDF أو صورة مخطط
        </span>
        <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 max-w-md">
          IFC (استخراج كامل للعناصر والمناسيب) · DXF (استخراج المحاور والجدران) · Vector/Scanned PDF · صور PNG/JPG
        </span>
        <input
          type="file"
          accept=".pdf,.dwg,.dxf,.ifc,.obj,.gltf,.glb,.png,.jpg,.jpeg"
          onChange={handleFileUpload}
          className="hidden"
        />
      </label>

      {/* Calibration / Review Panel when uploaded file needs scale or storeys confirmation */}
      {pendingParseResult && (
        <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-300 dark:border-amber-700/60 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-amber-800 dark:text-amber-300 font-bold">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>نتيجة تحليل: {pendingParseResult.fileName}</span>
            </div>
            <span
              className={`px-2 py-0.5 rounded font-mono text-[10px] font-bold border ${getModelVerificationBadgeStyle(
                pendingParseResult.report.modelVerificationStatus
              )}`}
            >
              {pendingParseResult.report.modelVerificationStatus}
            </span>
          </div>

          <ul className="space-y-1 text-[11px] text-slate-700 dark:text-slate-300 list-disc pr-4">
            {pendingParseResult.extractedText.map((txt, idx) => (
              <li key={idx}>{txt}</li>
            ))}
          </ul>

          {/* Multi-Page PDF Sheet Selector */}
          {(isRenderingPdfPages || pdfPages.length > 0) && (
            <div className="p-3 rounded-lg bg-white dark:bg-[#0A1324] border border-cyan-300/60 dark:border-cyan-500/30 space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#0891B2] dark:text-[#22D3EE]" />
                  <span>
                    اختر لوحة PDF المرجعية للمعايرة والعرض الجانبي في الـ 3D
                    {pdfTotalPages > 0 ? ` (${pdfTotalPages} صفحة)` : ''}
                  </span>
                </span>
                {pdfPages.find((p) => p.pageNumber === selectedPdfPage) && (
                  <span className="font-mono text-[10px] text-[#0891B2] dark:text-[#22D3EE]">
                    {pdfPages.find((p) => p.pageNumber === selectedPdfPage)?.widthMm}×
                    {pdfPages.find((p) => p.pageNumber === selectedPdfPage)?.heightMm} mm
                  </span>
                )}
              </div>

              {isRenderingPdfPages ? (
                <div className="py-3 flex items-center justify-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#22D3EE]" />
                  <span>جاري توليد معاينات صفحات PDF...</span>
                </div>
              ) : (
                <>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {pdfPages.map((pg) => {
                      const active = pg.pageNumber === selectedPdfPage;
                      return (
                        <button
                          key={pg.pageNumber}
                          type="button"
                          onClick={() => setSelectedPdfPage(pg.pageNumber)}
                          className={`shrink-0 w-24 rounded-lg border p-1 transition-all cursor-pointer ${
                            active
                              ? 'border-[#F43F5E] ring-2 ring-[#F43F5E]/30 bg-rose-50/40 dark:bg-rose-500/10'
                              : 'border-slate-200 dark:border-[#1E2E4A] hover:border-cyan-400/60 bg-slate-50 dark:bg-[#040914]'
                          }`}
                        >
                          <img
                            src={pg.dataUrl}
                            alt={`Page ${pg.pageNumber}`}
                            className="w-full h-14 object-contain bg-white rounded"
                          />
                          <div className="mt-1 flex items-center justify-between text-[10px] font-mono">
                            <span className={active ? 'font-bold text-[#E11D48] dark:text-[#F43F5E]' : 'text-slate-600 dark:text-slate-300'}>
                              P{pg.pageNumber}
                            </span>
                            {active && <CheckCircle2 className="w-3 h-3 text-[#F43F5E]" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {pdfPages.find((p) => p.pageNumber === selectedPdfPage) && (
                    <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2E4A] bg-white max-h-48 flex items-center justify-center">
                      <img
                        src={pdfPages.find((p) => p.pageNumber === selectedPdfPage)!.dataUrl}
                        alt={`Selected Sheet P${selectedPdfPage}`}
                        className="max-h-48 object-contain"
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {pdfPages.length === 0 && pendingParseResult.report.calibration?.imagePreviewDataUrl && (
            <div className="rounded-lg overflow-hidden border border-slate-200 dark:border-[#223049] bg-white dark:bg-[#0B1220] max-h-40 flex items-center justify-center">
              <img
                src={pendingParseResult.report.calibration.imagePreviewDataUrl}
                alt={pendingParseResult.fileName}
                referrerPolicy="no-referrer"
                className="max-h-40 object-contain"
              />
            </div>
          )}

          <div className="p-3 rounded-lg bg-white dark:bg-[#111A2E] border border-slate-200 dark:border-[#223049] space-y-2.5">
            <div className="flex items-center gap-1.5 text-slate-900 dark:text-white font-bold text-xs">
              <FileText className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#F43F5E]" />
              <span>معايرة المقياس وعدد الأدوار لتوليد النموذج المطابق</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              <Input
                label="الطول الإجمالي (م)"
                type="number"
                step="0.5"
                min="3"
                value={calLength}
                onChange={(e) => setCalLength(e.target.value)}
                className="font-mono tabular-nums text-xs h-8"
              />
              <Input
                label="العرض الإجمالي (م)"
                type="number"
                step="0.5"
                min="3"
                value={calWidth}
                onChange={(e) => setCalWidth(e.target.value)}
                className="font-mono tabular-nums text-xs h-8"
              />
              <Input
                label="عدد الطوابق"
                type="number"
                step="1"
                min="1"
                max="20"
                value={calFloors}
                onChange={(e) => setCalFloors(e.target.value)}
                className="font-mono tabular-nums text-xs h-8"
              />
              <Input
                label="ارتفاع الطابق (م)"
                type="number"
                step="0.1"
                min="2.6"
                max="8"
                value={calHeight}
                onChange={(e) => setCalHeight(e.target.value)}
                className="font-mono tabular-nums text-xs h-8"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button
                variant="emerald"
                size="sm"
                className="flex-1"
                onClick={handleConfirmCalibrationAndBuild}
                icon={<CheckCircle2 className="w-4 h-4" />}
              >
                معايرة المقياس وبناء مسودة النموذج ({calFloors} طابق — بانتظار المراجعة)
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleAcceptUnconfirmedAsDraft}
                className="border-amber-300 text-amber-800 dark:border-amber-700/60 dark:text-amber-300"
              >
                عرض كمسودة غير مؤكدة
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Active Project Attached Drawing Documents */}
      {projectDrawingDocs.length > 0 && (
        <div className="space-y-1.5">
          <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
            <FileCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>مخططات المشروع الحالي ({project?.code}):</span>
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-[#223049] rounded-xl border border-slate-200 dark:border-[#223049] overflow-hidden">
            {projectDrawingDocs.map((docItem) => (
              <button
                key={docItem.id}
                type="button"
                onClick={() => void handleImportProjectDocument(docItem)}
                className="w-full p-2.5 bg-white dark:bg-[#0E1729] hover:bg-slate-50 dark:hover:bg-[#162033] flex items-center justify-between text-right transition-colors cursor-pointer"
              >
                <div className="truncate">
                  <span className="font-bold text-slate-900 dark:text-slate-100 block truncate">{docItem.title}</span>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                    {docItem.fileName} · {docItem.category.toUpperCase()}
                  </span>
                </div>
                <span className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-[#1B263B] text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-[#2B3B58] text-[10px] font-bold shrink-0 whitespace-nowrap">
                  تحليل وبناء
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Reference Blueprint Presets */}
      <div className="space-y-2">
        <h3 className="font-bold text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1.5">
          <Image className="w-4 h-4 text-[#B48A3E] dark:text-[#C9A24D]" />
          <span>لوحات مرجعية جاهزة للاختبار والمقارنة (Reference Samples)</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {sampleDrawings.map((drawing) => (
            <button
              key={drawing.id}
              type="button"
              onClick={() => setSelectedPreset(drawing.id)}
              className={`p-3 rounded-xl border text-right cursor-pointer transition-all ${
                selectedPreset === drawing.id
                  ? 'bg-amber-50/70 dark:bg-[#1B263B] border-[#B48A3E] dark:border-[#C9A24D]'
                  : 'bg-white dark:bg-[#0E1729] border-slate-200 dark:border-[#223049] hover:border-slate-300 dark:hover:border-[#324464]'
              }`}
            >
              <div className="flex items-center justify-between pb-1.5 mb-2 border-b border-slate-200 dark:border-[#223049]">
                <span className="font-mono text-[10px] text-slate-600 dark:text-slate-400 font-semibold">
                  {drawing.type}
                </span>
                {selectedPreset === drawing.id && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#B48A3E] dark:text-[#C9A24D] shrink-0" />
                )}
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-12 h-12 rounded-lg border border-slate-200 dark:border-[#223049] bg-slate-100 dark:bg-[#111A2E] overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={drawing.file}
                    alt={drawing.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-slate-900 dark:text-white text-xs leading-snug">{drawing.title}</h4>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 tabular-nums">{drawing.specs}</p>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {statusMessage && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
            isProcessing
              ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200 dark:border-sky-800/60 text-sky-800 dark:text-sky-200'
              : 'bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800/60 text-amber-800 dark:text-amber-300'
          }`}
        >
          {isProcessing && <RefreshCw className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400 shrink-0" />}
          <span>{statusMessage}</span>
        </div>
      )}
    </Modal>
  );
};
