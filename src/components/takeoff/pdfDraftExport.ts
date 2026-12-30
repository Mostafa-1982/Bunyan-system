import * as XLSX from 'xlsx';
import {
  BLUEPRINT_DISCIPLINES,
  BOQ_16_CATEGORIES,
  PdfBoqDraftState,
  computeFourTakeoffKpis,
  computeRowTotalAed,
} from '../../lib/pdfTakeoffCatalog';

function sanitizeFileNamePart(raw: string): string {
  return raw
    .trim()
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 60) || 'project';
}

/**
 * Exports the 16-category PDF extraction review draft directly to an Arabic RTL Excel workbook (.xlsx)
 * with summary KPIs, full itemized BOQ sheet, and uploaded source files / conflicts sheet.
 */
export function exportPdfDraftToExcel(
  draft: PdfBoqDraftState,
  projectName: string,
  vatPct = 5
): void {
  const effectiveProject = (draft.customProjectName || projectName || 'مشروع بنيان').trim();
  const kpis = computeFourTakeoffKpis(draft.rows, vatPct);
  const generatedAt = new Date().toLocaleString('ar-AE');

  // Sheet 1: Executive Summary & 16-Category Subtotals
  const summaryRows: Array<Array<string | number>> = [
    ['منصة البنيان — ملخص مسودة حصر الكميات (16 فئة هندسية)'],
    ['المشروع', effectiveProject],
    ['تاريخ التصدير', generatedAt],
    ['عدد الملفات المقروءة', draft.uploadedFiles.length],
    [],
    ['المؤشر', 'القيمة (AED)'],
    ['إجمالي الكميات المستخلصة (قبل الضريبة)', kpis.totalExtractedCost],
    ['بنود تحتاج مراجعة وتوريد (PS/PC)', kpis.reviewAndSupplyCount],
    ['الإجمالي قبل الضريبة (Subtotal)', kpis.subtotalBeforeVat],
    [`ضريبة القيمة المضافة (${vatPct}% VAT)`, kpis.vatAmount],
    ['الإجمالي شامل الضريبة (Grand Total)', kpis.grandTotalWithVat],
    [],
    ['رقم الفئة', 'الفئة (عربي)', 'الفئة (إنجليزي)', 'بنود بكميات', 'إجمالي الفئة (AED)'],
  ];

  for (const cat of BOQ_16_CATEGORIES) {
    const catRows = draft.rows.filter((r) => r.categoryNumber === cat.number);
    const activeCount = catRows.filter((r) => r.quantity > 0).length;
    const catTotal = Number(
      catRows.reduce((sum, r) => sum + computeRowTotalAed(r), 0).toFixed(2)
    );
    summaryRows.push([cat.number, cat.titleAr, cat.titleEn, activeCount, catTotal]);
  }

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [{ wch: 24 }, { wch: 42 }, { wch: 36 }, { wch: 16 }, { wch: 22 }];

  // Sheet 2: Itemized 16-Category BOQ Draft
  const itemHeader = [
    'الكود',
    'الفئة',
    'البند (عربي)',
    'البند (إنجليزي)',
    'الوحدة',
    'الكمية',
    'سعر الوحدة (AED)',
    'نوع التسعير',
    'الإجمالي (AED)',
    'سعر مرجعي PS/PC',
    'درجة الثقة',
    'حالة التعارض',
    'الملف المصدر',
    'الصفحة / الجدول',
    'ملاحظات',
  ];

  const itemRows: Array<Array<string | number>> = [itemHeader];
  for (const row of draft.rows) {
    const confidenceLabel =
      row.confidence === 'verified'
        ? 'مؤكد'
        : row.confidence === 'estimated'
          ? 'تقديري'
          : row.confidence === 'manual'
            ? 'يدوي'
            : '-';

    itemRows.push([
      row.code,
      row.categoryNumber,
      row.titleAr,
      row.titleEn,
      row.unit,
      row.quantity,
      row.isByOwner ? 0 : row.unitRate,
      row.isByOwner ? 'من قبل المالك' : 'مسعّر',
      computeRowTotalAed(row),
      row.psAllowance ?? '',
      confidenceLabel,
      row.hasConflict ? 'تعارض يحتاج حسم' : 'سليم',
      row.sourceFile || '',
      row.sourceLocation || '',
      row.extractionNotes || '',
    ]);
  }

  const wsItems = XLSX.utils.aoa_to_sheet(itemRows);
  wsItems['!cols'] = [
    { wch: 9 },
    { wch: 7 },
    { wch: 40 },
    { wch: 34 },
    { wch: 9 },
    { wch: 12 },
    { wch: 16 },
    { wch: 15 },
    { wch: 16 },
    { wch: 15 },
    { wch: 12 },
    { wch: 16 },
    { wch: 24 },
    { wch: 24 },
    { wch: 36 },
  ];

  // Sheet 3: Uploaded Files & Cross-Sheet Conflicts
  const sourceRows: Array<Array<string | number>> = [
    ['الملفات المقروءة في المسودة'],
    ['اسم الملف', 'التخصص', 'عدد البنود المستخلصة', 'عدد التعارضات', 'ملخص اللوحة', 'تاريخ القراءة'],
  ];

  for (const f of draft.uploadedFiles) {
    sourceRows.push([
      f.fileName,
      BLUEPRINT_DISCIPLINES[f.discipline]?.labelAr || f.discipline,
      f.extractedCount,
      f.conflictCount,
      f.sheetSummaryAr || '',
      f.uploadedAt,
    ]);
  }

  const conflicts = draft.rows.filter((r) => r.hasConflict);
  if (conflicts.length > 0) {
    sourceRows.push([]);
    sourceRows.push(['التعارضات عبر اللوحات']);
    sourceRows.push(['الكود', 'البند', 'سبب التعارض']);
    for (const c of conflicts) {
      sourceRows.push([c.code, c.titleAr, c.conflictReason || '']);
    }
  }

  const wsSources = XLSX.utils.aoa_to_sheet(sourceRows);
  wsSources['!cols'] = [
    { wch: 28 },
    { wch: 24 },
    { wch: 20 },
    { wch: 16 },
    { wch: 48 },
    { wch: 24 },
  ];

  // Apply RTL sheet views
  for (const ws of [wsSummary, wsItems, wsSources]) {
    ws['!views'] = [{ rightToLeft: true }];
  }

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsSummary, 'ملخص المقايسة');
  XLSX.utils.book_append_sheet(wb, wsItems, 'بنود 16 فئة');
  XLSX.utils.book_append_sheet(wb, wsSources, 'الملفات والتعارضات');

  const dateTag = new Date().toISOString().slice(0, 10);
  const fileName = `AlBunyan_BOQ_Draft_${sanitizeFileNamePart(effectiveProject)}_${dateTag}.xlsx`;
  XLSX.writeFile(wb, fileName);
}
