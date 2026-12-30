import { ReportPdfService, ReportPaperSize } from '../services/reportPdfService';
import { escapeHtmlText } from './integrationStore';

export interface ExportPdfOptions {
  filename?: string;
  reportTitle?: string;
  author?: string;
  paperSize?: ReportPaperSize;
  orientation?: 'portrait' | 'landscape';
}

/**
 * Robust cross-iframe printing utility that prints a clean, isolated document.
 */
export function triggerPrint(
  elementId: string,
  docTitle: string = 'Document',
  paperSize: ReportPaperSize = 'A4',
  orientation: 'portrait' | 'landscape' = 'portrait'
): boolean {
  const safeDocTitle = escapeHtmlText(docTitle);
  const element = document.getElementById(elementId);
  if (!element) {
    console.warn(`Print failed: Element with ID "${elementId}" not found. Falling back to window.print()`);
    try {
      window.print();
      return true;
    } catch (e) {
      console.error('window.print() failed:', e);
      return false;
    }
  }

  // Collect active style tags and font links
  let stylesAndLinks = '';
  document.querySelectorAll('style, link[rel="stylesheet"]').forEach(el => {
    stylesAndLinks += el.outerHTML;
  });

  const customPrintStyles = `
    <style>
      @page {
        size: ${paperSize} ${orientation};
        margin: 10mm;
      }
      * {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
        box-sizing: border-box !important;
      }
      html, body {
        background: #ffffff !important;
        color: #0f172a !important;
        margin: 0 !important;
        padding: 0 !important;
        font-family: 'Cairo', 'Tajawal', sans-serif !important;
        letter-spacing: 0px !important;
      }
      .no-print {
        display: none !important;
      }
      .print-page {
        box-shadow: none !important;
        border: none !important;
        width: 100% !important;
        max-width: 100% !important;
        padding: 0 !important;
        margin: 0 !important;
      }
      #printable-pdf-boq, #printable-pdf-boq * {
        background-color: transparent !important;
        color: #0f172a !important;
        border-color: #cbd5e1 !important;
        box-shadow: none !important;
      }
      #printable-pdf-boq {
        background-color: #ffffff !important;
        overflow: visible !important;
      }
      #printable-pdf-boq .hidden {
        display: block !important;
      }
      #printable-pdf-boq thead tr {
        background-color: #f1f5f9 !important;
      }
    </style>
  `;

  try {
    // Remove any previous print iframes
    const oldIframe = document.getElementById('bunyan-print-frame');
    if (oldIframe) {
      oldIframe.remove();
    }

    const iframe = document.createElement('iframe');
    iframe.id = 'bunyan-print-frame';
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const frameDoc = iframe.contentWindow?.document;
    if (frameDoc) {
      frameDoc.open();
      frameDoc.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
          <head>
            <meta charset="utf-8">
            <title>${safeDocTitle}</title>
            ${stylesAndLinks}
            ${customPrintStyles}
          </head>
          <body>
            ${element.outerHTML}
          </body>
        </html>
      `);
      frameDoc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (iframeErr) {
          console.warn('Iframe print restricted by browser, triggering window.print():', iframeErr);
          window.print();
        }
      }, 400);

      return true;
    }
  } catch (err) {
    console.warn('Dedicated print frame error, falling back to window.print():', err);
  }

  // Fallback
  try {
    window.print();
    return true;
  } catch (e) {
    console.error('All print methods failed:', e);
    return false;
  }
}

/**
 * Generates an authentic, 100% valid, uncorrupted binary PDF using html2canvas & jsPDF
 * with font readiness, Arabic shaping protection, and row-safe pagination.
 */
export async function exportElementToPdf(
  elementId: string,
  options: ExportPdfOptions = {}
): Promise<{ success: boolean; error?: string }> {
  return ReportPdfService.exportReportCanvasToPdfFile(elementId, {
    filename: options.filename,
    reportTitle: options.reportTitle,
    author: options.author,
    paperSize: options.paperSize || 'A4',
    orientation: options.orientation || 'portrait',
  });
}
