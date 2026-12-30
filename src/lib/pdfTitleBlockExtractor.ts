/**
 * Fast, browser-local PDF Title Block reader (Page 1 only).
 * Avoids 504 Gateway Time-out errors caused by sending huge 40-80MB engineering PDFs
 * to slow server-side extraction endpoints.
 */
import * as pdfjsLib from 'pdfjs-dist';

// Reuse pdf.js worker configuration compatible with Vite
if (typeof window !== 'undefined' && !pdfjsLib.GlobalWorkerOptions.workerSrc) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdn.jsdelivr.net/npm/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;
}

export interface PdfTitleBlockMetadata {
  ownerName: string;
  consultantName: string;
  buildingDescription: string;
  plotNumber: string;
  fileName: string;
  pageCount: number;
  extractedAt: string;
  rawMatchedLines: string[];
  hadSelectableText: boolean;
}

function cleanValue(raw: string): string {
  return raw
    .replace(/^[:\-–—•|\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);
}

function matchField(lines: string[], patterns: RegExp[]): string {
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    for (const pat of patterns) {
      const m = line.match(pat);
      if (m) {
        const inline = cleanValue(m[1] || '');
        if (inline.length >= 2) return inline;
        // Look at the next line if the label is alone on its line
        const next = lines[i + 1];
        if (next && next.trim().length >= 2 && next.trim().length <= 120) {
          return cleanValue(next);
        }
      }
    }
  }
  return '';
}

/**
 * Extracts Owner Name, Consultant Name, Building Description, and Plot Number
 * strictly from Page 1 text content in the browser (typically < 150ms).
 */
export async function extractPdfTitleBlockFast(file: File): Promise<PdfTitleBlockMetadata> {
  const result: PdfTitleBlockMetadata = {
    ownerName: '',
    consultantName: '',
    buildingDescription: '',
    plotNumber: '',
    fileName: file.name,
    pageCount: 1,
    extractedAt: new Date().toISOString(),
    rawMatchedLines: [],
    hadSelectableText: false,
  };

  try {
    const buffer = await file.arrayBuffer();
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(buffer),
      // Only load minimal structure needed for page 1 text
      disableFontFace: true,
      useSystemFonts: true,
    });
    const pdf = await loadingTask.promise;
    result.pageCount = pdf.numPages || 1;

    const page = await pdf.getPage(1);
    const textContent = await page.getTextContent();
    const items = textContent.items as Array<{ str?: string; transform?: number[] }>;

    // Group text fragments roughly by Y coordinate (lines)
    const rowBuckets = new Map<number, Array<{ x: number; text: string }>>();
    for (const item of items) {
      const text = (item.str || '').trim();
      if (!text) continue;
      const y = Math.round(((item.transform?.[5] ?? 0) / 4)) * 4;
      const x = item.transform?.[4] ?? 0;
      const bucket = rowBuckets.get(y) || [];
      bucket.push({ x, text });
      rowBuckets.set(y, bucket);
    }

    const lines = Array.from(rowBuckets.entries())
      .sort((a, b) => b[0] - a[0])
      .map(([, cells]) =>
        cells
          .sort((a, b) => a.x - b.x)
          .map((c) => c.text)
          .join(' ')
          .replace(/\s+/g, ' ')
          .trim()
      )
      .filter((l) => l.length > 0);

    result.hadSelectableText = lines.length > 3;

    result.ownerName = matchField(lines, [
      /(?:owner(?:\s*name)?|client(?:\s*name)?|employer)\s*[:\-–]?\s*(.+)/i,
      /(?:اسم\s*المالك|المالك|صاحب\s*المشروع)\s*[:\-–]?\s*(.+)/i,
    ]);

    result.consultantName = matchField(lines, [
      /(?:consultant(?:\s*name)?|architect|engineering\s*office|design\s*consultant)\s*[:\-–]?\s*(.+)/i,
      /(?:اسم\s*الاستشاري|الاستشاري|المكتب\s*الاستشاري|المهندس\s*الاستشاري)\s*[:\-–]?\s*(.+)/i,
    ]);

    result.buildingDescription = matchField(lines, [
      /(?:project(?:\s*title|\s*name|\s*description)?|building\s*description|subject|title)\s*[:\-–]?\s*(.+)/i,
      /(?:وصف\s*المبنى|وصف\s*المشروع|نوع\s*المبنى|اسم\s*المشروع|الموضوع)\s*[:\-–]?\s*(.+)/i,
    ]);

    result.plotNumber = matchField(lines, [
      /(?:plot\s*(?:no\.?|number|#)?|parcel\s*(?:no\.?|id)?)\s*[:\-–]?\s*([A-Za-z0-9\-\/]+)/i,
      /(?:رقم\s*القطعة|رقم\s*الأرض|قطعة\s*رقم)\s*[:\-–]?\s*([A-Za-z0-9\-\/]+)/i,
    ]);

    // Save short preview of matching lines for transparency
    result.rawMatchedLines = lines
      .filter((l) =>
        /(owner|consultant|plot|project|building|المالك|الاستشاري|القطعة|المبنى|المشروع)/i.test(l)
      )
      .slice(0, 10);

    try {
      await loadingTask.destroy();
    } catch {
      // ignore destroy errors
    }
  } catch (err) {
    console.warn('Fast PDF title block extraction failed gracefully:', err);
  }

  return result;
}
