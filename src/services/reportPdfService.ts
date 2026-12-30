import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export type ReportPaperSize = 'A4' | 'A3' | 'A2' | 'A1';

export interface ReportPdfOptions {
  filename?: string;
  reportTitle?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  elementId?: string;
  orientation?: 'portrait' | 'landscape';
  paperSize?: ReportPaperSize;
  verificationCode?: string;
}

/**
 * Converts an OKLCH color string (used by Tailwind CSS v4) into standard rgb() or rgba().
 * html2canvas only supports rgb/rgba/hsl/hex and crashes on oklch.
 */
export function convertOklchToRgb(oklchStr: string): string {
  try {
    const inner = oklchStr.slice(6, -1).trim();
    const parts = inner.split('/');
    const alphaPart = parts[1] ? parts[1].trim() : '1';
    let alpha = alphaPart.endsWith('%') ? parseFloat(alphaPart) / 100 : parseFloat(alphaPart);
    if (isNaN(alpha)) alpha = 1;

    const components = parts[0].trim().split(/\s+/);
    if (components.length < 3) return 'rgba(15, 23, 42, 1)';

    let l = components[0].endsWith('%') ? parseFloat(components[0]) / 100 : parseFloat(components[0]);
    let c = components[1].endsWith('%') ? (parseFloat(components[1]) / 100) * 0.4 : parseFloat(components[1]);
    let h = parseFloat(components[2]);

    if (isNaN(l)) l = 0;
    if (isNaN(c)) c = 0;
    if (isNaN(h)) h = 0;

    const hRad = (h * Math.PI) / 180;
    const a = c * Math.cos(hRad);
    const b = c * Math.sin(hRad);

    const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

    const l3 = l_ * l_ * l_;
    const m3 = m_ * m_ * m_;
    const s3 = s_ * s_ * s_;

    const rLinear = +4.0767434036 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    const gLinear = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    const bLinear = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

    const toSrgb = (v: number) => {
      if (v <= 0) return 0;
      if (v >= 1) return 255;
      const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      return Math.round(Math.min(255, Math.max(0, s * 255)));
    };

    const r = toSrgb(rLinear);
    const g = toSrgb(gLinear);
    const bSrgb = toSrgb(bLinear);

    return alpha < 1 ? `rgba(${r}, ${g}, ${bSrgb}, ${alpha})` : `rgb(${r}, ${g}, ${bSrgb})`;
  } catch {
    return 'rgb(15, 23, 42)';
  }
}

export function convertOklabToRgb(oklabStr: string): string {
  try {
    const inner = oklabStr.slice(6, -1).trim();
    const parts = inner.split('/');
    const alphaPart = parts[1] ? parts[1].trim() : '1';
    let alpha = alphaPart.endsWith('%') ? parseFloat(alphaPart) / 100 : parseFloat(alphaPart);
    if (isNaN(alpha)) alpha = 1;

    const components = parts[0].trim().split(/\s+/);
    if (components.length < 3) return 'rgba(15, 23, 42, 1)';

    let l = components[0].endsWith('%') ? parseFloat(components[0]) / 100 : parseFloat(components[0]);
    let a = components[1].endsWith('%') ? (parseFloat(components[1]) / 100) * 0.4 : parseFloat(components[1]);
    let b = components[2].endsWith('%') ? (parseFloat(components[2]) / 100) * 0.4 : parseFloat(components[2]);

    if (isNaN(l)) l = 0;
    if (isNaN(a)) a = 0;
    if (isNaN(b)) b = 0;

    const l_ = l + 0.3963377774 * a + 0.2158037573 * b;
    const m_ = l - 0.1055613458 * a - 0.0638541728 * b;
    const s_ = l - 0.0894841775 * a - 1.2914855480 * b;

    const l3 = l_ * l_ * l_;
    const m3 = m_ * m_ * m_;
    const s3 = s_ * s_ * s_;

    const rLinear = +4.0767434036 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
    const gLinear = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
    const bLinear = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.7076147010 * s3;

    const toSrgb = (v: number) => {
      if (v <= 0) return 0;
      if (v >= 1) return 255;
      const s = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      return Math.round(Math.min(255, Math.max(0, s * 255)));
    };

    const r = toSrgb(rLinear);
    const g = toSrgb(gLinear);
    const bSrgb = toSrgb(bLinear);

    return alpha < 1 ? `rgba(${r}, ${g}, ${bSrgb}, ${alpha})` : `rgb(${r}, ${g}, ${bSrgb})`;
  } catch {
    return 'rgb(15, 23, 42)';
  }
}

function sanitizeModernCssColors(cssText: string): string {
  if (!cssText) return cssText;
  let result = cssText;
  if (result.includes('oklch(')) {
    result = result.replace(/oklch\([^()]*\)/gi, (match) => convertOklchToRgb(match));
  }
  if (result.includes('oklab(')) {
    result = result.replace(/oklab\([^()]*\)/gi, (match) => convertOklabToRgb(match));
  }
  // Replace nested color-mix(...) expressions safely (multiple passes for nested parens)
  for (let pass = 0; pass < 3; pass++) {
    if (!result.includes('color-mix(')) break;
    result = result.replace(/color-mix\([^()]*\)/gi, 'rgba(15, 23, 42, 0.2)');
  }
  if (/\b(?:lch|lab)\(/i.test(result)) {
    result = result.replace(/\b(?:lch|lab)\([^()]*\)/gi, 'rgb(15, 23, 42)');
  }
  return result;
}

export const PAPER_SIZES_MM: Record<ReportPaperSize, { width: number; height: number }> = {
  A4: { width: 210, height: 297 },
  A3: { width: 297, height: 420 },
  A2: { width: 420, height: 594 },
  A1: { width: 594, height: 841 },
};

const PAPER_WIDTH_PX: Record<ReportPaperSize, { portrait: number; landscape: number }> = {
  A4: { portrait: 794, landscape: 1123 },
  A3: { portrait: 1020, landscape: 1380 },
  A2: { portrait: 1200, landscape: 1580 },
  A1: { portrait: 1360, landscape: 1760 },
};

/**
 * Ensures web fonts (Cairo / Tajawal) are loaded and settled before html2canvas rasterizes Arabic text.
 */
export async function waitForDocumentFonts(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document) || !document.fonts) return;
  try {
    await Promise.allSettled([
      document.fonts.load("400 14px 'Cairo'"),
      document.fonts.load("600 14px 'Cairo'"),
      document.fonts.load("700 14px 'Cairo'"),
      document.fonts.load("800 14px 'Cairo'"),
      document.fonts.load("400 14px 'Tajawal'"),
      document.fonts.load("700 14px 'Tajawal'"),
    ]);
  } catch {
    // Ignore offline font pre-load errors and still await fonts.ready
  }
  await document.fonts.ready;
}

/**
 * Forced CSS rules applied to PDF export containers so browsers connect Arabic ligatures properly
 * and neutralize Tailwind tracking-* utilities (letter-spacing) that break Arabic glyphs in html2canvas.
 */
export function buildExportContainerCss(rootClassName: string, isRtl: boolean = true): string {
  return `
    .${rootClassName},
    .${rootClassName} * {
      ${isRtl ? 'direction: rtl !important;' : ''}
      letter-spacing: 0px !important;
      font-family: 'Cairo', 'Tajawal', sans-serif !important;
      font-feature-settings: normal !important;
      word-spacing: normal !important;
      font-variant-ligatures: normal !important;
      box-sizing: border-box !important;
    }
    .${rootClassName} {
      background-color: #ffffff !important;
      color: #0f172a !important;
    }
    .${rootClassName} [dir="ltr"] {
      unicode-bidi: isolate !important;
    }
    .${rootClassName} table {
      width: 100% !important;
      border-collapse: collapse !important;
    }
    .${rootClassName} tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  `;
}

/**
 * Pure row pagination planner: distributes table row heights across pages
 * accounting for repeated table header height on every page, never splitting a row in half.
 */
export function packRowsIntoPages(
  rowHeights: number[],
  firstPageAvailableHeight: number,
  nextPageAvailableHeight: number,
  headerHeight: number
): number[][] {
  if (rowHeights.length === 0) return [];
  const pages: number[][] = [];
  const safeNextCap = Math.max(80, nextPageAvailableHeight);
  let currentCap = Math.max(0, firstPageAvailableHeight);

  // If first page cannot fit header + first row, start table on a fresh page immediately
  const firstRowNeed = headerHeight + Math.max(18, rowHeights[0] || 0);
  if (currentCap < firstRowNeed) {
    currentCap = safeNextCap;
  }

  let idx = 0;
  while (idx < rowHeights.length) {
    const chunk: number[] = [];
    let used = headerHeight;
    while (idx < rowHeights.length) {
      const h = Math.max(12, rowHeights[idx] || 0);
      if (chunk.length > 0 && used + h > currentCap) {
        break;
      }
      chunk.push(idx);
      used += h;
      idx++;
    }
    pages.push(chunk);
    currentCap = safeNextCap;
  }

  return pages;
}

/**
 * Fallback safe Y-cut calculator when slicing a tall canvas without table DOM splitting:
 * chooses break offsets strictly along element/row bottom boundaries <= pageMaxHeight.
 */
export function computeSafeSliceBreaks(
  totalHeight: number,
  pageMaxHeight: number,
  rowBottoms: number[]
): number[] {
  if (totalHeight <= 0 || pageMaxHeight <= 0) return [0, Math.max(1, totalHeight)];
  const sortedBottoms = Array.from(
    new Set(rowBottoms.filter((y) => y > 0 && y <= totalHeight))
  ).sort((a, b) => a - b);

  const breaks: number[] = [0];
  let cursor = 0;

  while (cursor + pageMaxHeight < totalHeight) {
    const limit = cursor + pageMaxHeight;
    let bestCut = -1;
    for (let i = sortedBottoms.length - 1; i >= 0; i--) {
      const candidate = sortedBottoms[i];
      if (candidate > cursor + 24 && candidate <= limit) {
        bestCut = candidate;
        break;
      }
    }
    const nextStart = bestCut > cursor ? bestCut : limit;
    if (nextStart <= cursor) break;
    breaks.push(nextStart);
    cursor = nextStart;
  }

  if (breaks[breaks.length - 1] < totalHeight) {
    breaks.push(totalHeight);
  }
  return breaks;
}

/**
 * Sanitizes all stylesheets and inline styles in the cloned document so html2canvas never sees oklch/oklab/color-mix,
 * and enforces connected Arabic typography (Cairo/Tajawal, letter-spacing: 0px, RTL direction).
 */
export function sanitizeClonedDocForHtml2Canvas(clonedDoc: Document, targetElementId: string) {
  // 1. Sanitize all <style> text in cloned document
  const styleTags = clonedDoc.querySelectorAll('style');
  styleTags.forEach((styleTag) => {
    if (styleTag.textContent && /(oklch|oklab|color-mix|\blch\(|\blab\()/i.test(styleTag.textContent)) {
      styleTag.textContent = sanitizeModernCssColors(styleTag.textContent);
    }
  });

  // 2. Sanitize inline style attributes on all cloned elements
  const allElements = clonedDoc.querySelectorAll('*');
  allElements.forEach((el) => {
    const styleAttr = el.getAttribute('style');
    if (styleAttr && /(oklch|oklab|color-mix|\blch\(|\blab\()/i.test(styleAttr)) {
      el.setAttribute('style', sanitizeModernCssColors(styleAttr));
    }
  });

  // 3. Ensure the target canvas has a solid white background, clear text color, and Arabic shaping protection
  const targetEl = clonedDoc.getElementById(targetElementId);
  if (targetEl) {
    targetEl.style.backgroundColor = '#ffffff';
    targetEl.style.color = '#0f172a';
    targetEl.style.boxShadow = 'none';
    const isRtl = targetEl.getAttribute('dir') !== 'ltr';
    if (!targetEl.classList.contains('bunyan-pdf-export-root')) {
      targetEl.classList.add('bunyan-pdf-export-root');
    }
    if (isRtl && !targetEl.classList.contains('bunyan-pdf-export-rtl')) {
      targetEl.classList.add('bunyan-pdf-export-rtl');
    }
    const existingInject = clonedDoc.getElementById('bunyan-cloned-pdf-typography-css');
    if (!existingInject) {
      const styleNode = clonedDoc.createElement('style');
      styleNode.id = 'bunyan-cloned-pdf-typography-css';
      styleNode.textContent = buildExportContainerCss(
        isRtl ? 'bunyan-pdf-export-rtl' : 'bunyan-pdf-export-root',
        isRtl
      );
      clonedDoc.head.appendChild(styleNode);
    }
  }
}

function buildPaginatedExportHost(
  sourceElement: HTMLElement,
  exportWidthPx: number,
  usablePageHeightPx: number,
  isRtl: boolean
): { stagingRoot: HTMLDivElement; styleEl: HTMLStyleElement; pages: HTMLDivElement[] } {
  const styleEl = document.createElement('style');
  styleEl.id = 'bunyan-pdf-export-css';
  styleEl.textContent = buildExportContainerCss('bunyan-pdf-export-staging', isRtl);
  document.head.appendChild(styleEl);

  const stagingRoot = document.createElement('div');
  stagingRoot.className = `bunyan-pdf-export-staging bunyan-pdf-export-root ${isRtl ? 'bunyan-pdf-export-rtl' : ''}`;
  stagingRoot.dir = isRtl ? 'rtl' : 'ltr';
  stagingRoot.style.position = 'fixed';
  stagingRoot.style.left = '-20000px';
  stagingRoot.style.top = '0';
  stagingRoot.style.width = `${exportWidthPx}px`;
  stagingRoot.style.backgroundColor = '#ffffff';
  stagingRoot.style.color = '#0f172a';
  stagingRoot.style.zIndex = '-1';
  stagingRoot.style.pointerEvents = 'none';

  // Hidden measurement clone at final PDF width and Cairo/Tajawal metrics
  const measureWrap = document.createElement('div');
  measureWrap.style.width = `${exportWidthPx}px`;
  measureWrap.style.padding = '24px 28px';
  measureWrap.style.backgroundColor = '#ffffff';

  const measureClone = sourceElement.cloneNode(true) as HTMLElement;
  measureClone.removeAttribute('id');
  measureClone.style.width = '100%';
  measureClone.style.maxWidth = '100%';
  measureClone.style.zoom = '1';
  measureClone.style.transform = 'none';
  measureClone.style.boxShadow = 'none';
  measureClone.style.border = 'none';
  measureClone.style.padding = '0';
  measureClone.style.margin = '0';
  measureClone.querySelectorAll('[data-pdf-omit="true"], .pdf-export-omit').forEach((node) => node.remove());

  measureWrap.appendChild(measureClone);
  stagingRoot.appendChild(measureWrap);
  document.body.appendChild(stagingRoot);

  const pagePadY = 48; // 24px top + 24px bottom
  const innerPageMaxHeight = Math.max(240, usablePageHeightPx - pagePadY);
  const blockGapPx = 16;

  const flowRoot =
    (measureClone.querySelector('[data-pdf-flow-root="true"]') as HTMLElement | null) || measureClone;
  const blocks = Array.from(flowRoot.children) as HTMLElement[];

  const pages: HTMLDivElement[] = [];

  const createPageContainer = (pageNum: number): { pageEl: HTMLDivElement; flowEl: HTMLDivElement } => {
    const pageEl = document.createElement('div');
    pageEl.id = `bunyan-pdf-page-${pageNum}`;
    pageEl.dir = isRtl ? 'rtl' : 'ltr';
    pageEl.className = `bunyan-pdf-export-staging bunyan-pdf-export-root ${isRtl ? 'bunyan-pdf-export-rtl' : ''}`;
    pageEl.style.width = `${exportWidthPx}px`;
    pageEl.style.backgroundColor = '#ffffff';
    pageEl.style.color = '#0f172a';
    pageEl.style.padding = '24px 28px';
    pageEl.style.margin = '0';

    const flowEl = document.createElement('div');
    flowEl.style.display = 'flex';
    flowEl.style.flexDirection = 'column';
    flowEl.style.gap = `${blockGapPx}px`;
    flowEl.style.width = '100%';
    pageEl.appendChild(flowEl);
    stagingRoot.appendChild(pageEl);
    pages.push(pageEl);
    return { pageEl, flowEl };
  };

  let current = createPageContainer(1);
  let usedHeight = 0;

  const startNewPage = () => {
    current = createPageContainer(pages.length + 1);
    usedHeight = 0;
  };

  for (const block of blocks) {
    const blockRect = block.getBoundingClientRect();
    const blockH = Math.ceil(blockRect.height);
    const gapBefore = current.flowEl.childElementCount > 0 ? blockGapPx : 0;

    // Look for a data table inside the block that may need row-safe multi-page splitting
    const tableEl = (block.tagName === 'TABLE' ? block : block.querySelector('table')) as HTMLTableElement | null;
    const tbody = tableEl?.querySelector('tbody');

    if (tableEl && tbody && tbody.rows.length > 0 && usedHeight + gapBefore + blockH > innerPageMaxHeight) {
      const thead = tableEl.querySelector('thead');
      const headerH = thead ? Math.ceil(thead.getBoundingClientRect().height) : 0;
      const allRows = Array.from(tbody.rows);
      const rowHeights = allRows.map((tr) => Math.ceil(tr.getBoundingClientRect().height));

      const firstPageAvail =
        current.flowEl.childElementCount > 0
          ? innerPageMaxHeight - (usedHeight + gapBefore)
          : innerPageMaxHeight;

      const rowChunks = packRowsIntoPages(rowHeights, firstPageAvail, innerPageMaxHeight, headerH);

      // If packRowsIntoPages decided the first chunk needs full next-page capacity, advance page first
      const firstChunkHeight =
        headerH + rowChunks[0].reduce((sum, rIdx) => sum + Math.max(12, rowHeights[rIdx] || 0), 0);
      if (current.flowEl.childElementCount > 0 && firstPageAvail < firstChunkHeight) {
        startNewPage();
      }

      rowChunks.forEach((rowIdxList, chunkIdx) => {
        if (chunkIdx > 0) {
          startNewPage();
        }
        const tableChunkWrapper = block.cloneNode(false) as HTMLElement;
        const clonedTable = tableEl.cloneNode(false) as HTMLTableElement;
        if (thead) {
          clonedTable.appendChild(thead.cloneNode(true));
        }
        const chunkBody = tbody.cloneNode(false) as HTMLTableSectionElement;
        for (const rIdx of rowIdxList) {
          chunkBody.appendChild(allRows[rIdx].cloneNode(true));
        }
        clonedTable.appendChild(chunkBody);
        if (block === tableEl) {
          current.flowEl.appendChild(clonedTable);
        } else {
          tableChunkWrapper.appendChild(clonedTable);
          current.flowEl.appendChild(tableChunkWrapper);
        }
        const chunkH =
          headerH + rowIdxList.reduce((sum, rIdx) => sum + Math.max(12, rowHeights[rIdx] || 0), 0);
        usedHeight += (current.flowEl.childElementCount > 1 ? blockGapPx : 0) + chunkH;
      });
      continue;
    }

    // Standard block placement: move cleanly to next page if it overflows remaining space
    if (current.flowEl.childElementCount > 0 && usedHeight + gapBefore + blockH > innerPageMaxHeight) {
      startNewPage();
    }

    current.flowEl.appendChild(block.cloneNode(true));
    usedHeight += (current.flowEl.childElementCount > 1 ? blockGapPx : 0) + blockH;
  }

  // Fallback if sourceElement had no child blocks
  if (pages.length === 1 && current.flowEl.childElementCount === 0) {
    current.flowEl.appendChild(measureClone.cloneNode(true));
  }

  // Remove measurement wrapper before html2canvas captures individual pages
  measureWrap.remove();

  return { stagingRoot, styleEl, pages };
}

/**
 * Service to handle PDF generation and browser printing for ReportsEngine.
 */
export class ReportPdfService {
  private static defaultElementId = 'printable-report-canvas';

  /**
   * Browser Print-to-PDF:
   * Uses browser native print targeting the #printable-report-canvas element.
   * Prints the isolated report cleanly on white A4 paper with dual signatures and stamps.
   */
  public static async printReportToPdf(
    elementId: string = ReportPdfService.defaultElementId,
    documentTitle: string = 'تقرير_منظومة_بنيان_المعتمد'
  ): Promise<boolean> {
    const element = document.getElementById(elementId);
    if (!element) {
      console.warn(`ReportPdfService: Element #${elementId} not found.`);
      try {
        window.print();
        return true;
      } catch {
        return false;
      }
    }

    const originalTitle = document.title;
    document.title = documentTitle;

    // Add active printing class for media print rules
    document.body.classList.add('is-printing-report');

    try {
      await waitForDocumentFonts();
      window.print();
      return true;
    } catch (printErr) {
      console.warn('Native window.print() restricted in iframe, triggering PDF export fallback:', printErr);
      await ReportPdfService.exportReportCanvasToPdfFile(elementId, {
        filename: `${documentTitle}.pdf`,
        reportTitle: documentTitle,
        orientation: 'landscape',
        paperSize: 'A4',
      });
      return true;
    } finally {
      setTimeout(() => {
        document.title = originalTitle;
        document.body.classList.remove('is-printing-report');
      }, 500);
    }
  }

  /**
   * Generates a 100% valid, uncorrupted binary PDF file for direct download via jsPDF & html2canvas,
   * waiting for browser fonts, forcing Arabic RTL + letter-spacing: 0px + Cairo/Tajawal,
   * and paginating long tables cleanly across A4 Landscape (or configured) pages without cutting rows.
   */
  public static async exportReportCanvasToPdfFile(
    elementId: string = ReportPdfService.defaultElementId,
    options: ReportPdfOptions = {}
  ): Promise<{ success: boolean; error?: string }> {
    const element = document.getElementById(elementId);
    if (!element) {
      return { success: false, error: `عنصر التقرير (${elementId}) غير متوفر في الصفحة.` };
    }

    const filename = options.filename || `Bunyan_Report_${new Date().toISOString().split('T')[0]}.pdf`;
    const paperSize: ReportPaperSize = options.paperSize || 'A4';
    const orientation: 'portrait' | 'landscape' = options.orientation || 'landscape';
    const paperFormat = paperSize.toLowerCase() as 'a4' | 'a3' | 'a2' | 'a1';
    const isRtl = element.getAttribute('dir') !== 'ltr';

    let stagingCleanup: { stagingRoot: HTMLDivElement; styleEl: HTMLStyleElement } | null = null;

    try {
      // Step 3: Wait for all web fonts (Cairo / Tajawal) to be downloaded and ready before html2canvas
      await waitForDocumentFonts();

      const pdf = new jsPDF({
        orientation,
        unit: 'mm',
        format: paperFormat,
        compress: true,
      });

      const pdfPageWidth = pdf.internal.pageSize.getWidth();
      const pdfPageHeight = pdf.internal.pageSize.getHeight();
      const marginMm = 7;
      const footerReserveMm = 9;
      const usableWidthMm = pdfPageWidth - marginMm * 2;
      const usableHeightMm = pdfPageHeight - marginMm - footerReserveMm;

      const exportWidthPx = PAPER_WIDTH_PX[paperSize][orientation];
      const usablePageHeightPx = Math.floor(exportWidthPx * (usableHeightMm / usableWidthMm));

      // Step 1 & 2 & 4: Render into isolated hidden HTML pages with forced RTL/Cairo CSS and row-safe pagination
      const { stagingRoot, styleEl, pages } = buildPaginatedExportHost(
        element,
        exportWidthPx,
        usablePageHeightPx,
        isRtl
      );
      stagingCleanup = { stagingRoot, styleEl };

      let pdfPageCount = 0;

      for (const pageNode of pages) {
        const rowBottoms = Array.from(pageNode.querySelectorAll('tr, .print-avoid-break')).map((node) => {
          const rect = node.getBoundingClientRect();
          const rootRect = pageNode.getBoundingClientRect();
          return Math.ceil(rect.bottom - rootRect.top);
        });

        const canvas = await html2canvas(pageNode, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
          width: exportWidthPx,
          windowWidth: exportWidthPx,
          onclone: (clonedDoc) => {
            sanitizeClonedDocForHtml2Canvas(clonedDoc, pageNode.id);
          },
        });

        if (!canvas || canvas.width === 0 || canvas.height === 0) continue;

        const renderedHeightMm = (usableWidthMm * canvas.height) / canvas.width;

        if (renderedHeightMm <= usableHeightMm + 2) {
          if (pdfPageCount > 0) pdf.addPage();
          const fitScale = renderedHeightMm > usableHeightMm ? usableHeightMm / renderedHeightMm : 1;
          const drawW = usableWidthMm * fitScale;
          const drawH = renderedHeightMm * fitScale;
          const xOffset = marginMm + (usableWidthMm - drawW) / 2;
          const imgData = canvas.toDataURL('image/jpeg', 0.95);
          pdf.addImage(imgData, 'JPEG', xOffset, marginMm, drawW, drawH);
          pdfPageCount++;
        } else {
          // Safe slice fallback along DOM row boundaries if a single page block exceeded height
          const pxPerMm = canvas.width / usableWidthMm;
          const maxSlicePx = Math.floor(usableHeightMm * pxPerMm);
          const scaledBottoms = rowBottoms.map((y) => Math.round(y * 2));
          const sliceBounds = computeSafeSliceBreaks(canvas.height, maxSlicePx, scaledBottoms);

          for (let sIdx = 0; sIdx < sliceBounds.length - 1; sIdx++) {
            const yStart = sliceBounds[sIdx];
            const yEnd = sliceBounds[sIdx + 1];
            const sliceH = yEnd - yStart;
            if (sliceH <= 4) continue;

            const sliceCanvas = document.createElement('canvas');
            sliceCanvas.width = canvas.width;
            sliceCanvas.height = sliceH;
            const ctx = sliceCanvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
              ctx.drawImage(canvas, 0, yStart, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
            }

            if (pdfPageCount > 0) pdf.addPage();
            const sliceHeightMm = (usableWidthMm * sliceH) / canvas.width;
            pdf.addImage(
              sliceCanvas.toDataURL('image/jpeg', 0.95),
              'JPEG',
              marginMm,
              marginMm,
              usableWidthMm,
              sliceHeightMm
            );
            pdfPageCount++;
          }
        }
      }

      if (pdfPageCount === 0) {
        return { success: false, error: 'تعذر تصوير محتوى التقرير (أبعاد فارغة)' };
      }

      // Stamp crisp footer (Page i / N + AL BUNYAN platform attribution) on every page
      const totalPages = pdf.getNumberOfPages();
      const codeLabel = options.verificationCode ? ` | ${options.verificationCode}` : '';
      const dateStr = new Date().toISOString().split('T')[0];
      for (let pageIdx = 1; pageIdx <= totalPages; pageIdx++) {
        pdf.setPage(pageIdx);
        pdf.setFillColor(255, 255, 255);
        pdf.rect(0, pdfPageHeight - footerReserveMm, pdfPageWidth, footerReserveMm, 'F');
        pdf.setDrawColor(203, 213, 225);
        pdf.line(marginMm, pdfPageHeight - footerReserveMm, pdfPageWidth - marginMm, pdfPageHeight - footerReserveMm);
        pdf.setFontSize(8);
        pdf.setTextColor(71, 85, 105);
        pdf.text(
          `AL BUNYAN Engineering Platform (${paperFormat.toUpperCase()} ${orientation.toUpperCase()})${codeLabel} · ${dateStr}`,
          marginMm,
          pdfPageHeight - 3.5
        );
        pdf.text(
          `Page ${pageIdx} / ${totalPages}`,
          pdfPageWidth - marginMm,
          pdfPageHeight - 3.5,
          { align: 'right' }
        );
      }

      // Metadata
      pdf.setProperties({
        title: options.reportTitle || 'AL BUNYAN Report',
        subject: options.subject || 'AL BUNYAN Construction Management Platform',
        author: options.author || 'AL BUNYAN Engineering Platform',
        keywords: options.keywords || 'construction, bunyan, engineering, uae, sharjah, reports',
        creator: options.creator || 'AL BUNYAN Construction Management Platform',
      });

      // Native Blob download
      const pdfBlob = pdf.output('blob');
      const blobUrl = URL.createObjectURL(pdfBlob);

      const downloadLink = document.createElement('a');
      downloadLink.href = blobUrl;
      downloadLink.download = filename;
      downloadLink.target = '_blank';
      document.body.appendChild(downloadLink);
      downloadLink.click();

      setTimeout(() => {
        document.body.removeChild(downloadLink);
        URL.revokeObjectURL(blobUrl);
      }, 500);

      return { success: true };
    } catch (err: any) {
      console.error('ReportPdfService PDF file generation error:', err);
      return { success: false, error: err?.message || 'تعذر تصدير ملف الـ PDF' };
    } finally {
      if (stagingCleanup) {
        stagingCleanup.stagingRoot.remove();
        stagingCleanup.styleEl.remove();
      }
    }
  }
}
