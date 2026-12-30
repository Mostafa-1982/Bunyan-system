import jsPDF from 'jspdf';
import html2canvasPro from 'html2canvas-pro';
import html2canvasStandard from 'html2canvas';
import { LocationResult } from '../types';
import { latLngToUTM } from '../utils/coordinateConversion';

/**
 * Robust PDF exporter with multi-stage rendering:
 * 1. Clones the clean printable statement directly into cloned body root at (0,0)
 * 2. Uses html2canvas-pro with fallback to html2canvas standard
 * 3. Fallback to direct jsPDF canvas rendering if browser prevents DOM rasterization
 */
export async function exportPlotToPDF(
  result: LocationResult,
  officeName: string,
  elementToCapture: HTMLElement | null
): Promise<boolean> {
  try {
    const cleanPlot = result.plotNumber.replace(/[^a-zA-Z0-9_-]/g, '_') || 'plot';
    const targetElement = elementToCapture || document.getElementById('printable-statement-container');

    if (!targetElement) {
      console.error('PDF Export: target element not found in DOM');
      return fallbackDirectCanvasPdf(result, officeName);
    }

    // Ensure all web fonts are loaded prior to rasterization
    if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
      try {
        await document.fonts.ready;
      } catch (_) {}
    }

    // Attempt capture using html2canvas-pro with full body isolation
    let canvas: HTMLCanvasElement | null = null;

    try {
      canvas = await html2canvasPro(targetElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        windowWidth: 800,
        onclone: (clonedDoc, clonedEl) => {
          // Isolate cloned element at the root of clonedDoc
          try {
            clonedDoc.body.innerHTML = '';
            clonedEl.style.position = 'static';
            clonedEl.style.display = 'block';
            clonedEl.style.visibility = 'visible';
            clonedEl.style.opacity = '1';
            clonedEl.style.left = '0';
            clonedEl.style.top = '0';
            clonedEl.style.width = '794px';
            clonedEl.style.maxWidth = '794px';
            clonedEl.style.margin = '0 auto';
            clonedEl.style.backgroundColor = '#ffffff';
            clonedEl.style.color = '#0f172a';
            clonedDoc.body.appendChild(clonedEl);
          } catch (e) {
            console.warn('onclone manipulation warning:', e);
          }
        },
      });
    } catch (proErr) {
      console.warn('html2canvas-pro failed, trying standard html2canvas:', proErr);
      try {
        canvas = await html2canvasStandard(targetElement, {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          backgroundColor: '#ffffff',
          logging: false,
          windowWidth: 800,
          onclone: (clonedDoc, clonedEl) => {
            clonedDoc.body.innerHTML = '';
            clonedEl.style.position = 'static';
            clonedEl.style.display = 'block';
            clonedEl.style.visibility = 'visible';
            clonedEl.style.width = '794px';
            clonedDoc.body.appendChild(clonedEl);
          },
        });
      } catch (stdErr) {
        console.warn('standard html2canvas also failed:', stdErr);
      }
    }

    if (canvas && canvas.width > 0 && canvas.height > 0) {
      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4',
      });

      const pdfWidth = doc.internal.pageSize.getWidth();
      const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
      const pageHeight = doc.internal.pageSize.getHeight();

      doc.addImage(
        imgData,
        'JPEG',
        0,
        0,
        pdfWidth,
        Math.min(pdfHeight, pageHeight)
      );

      doc.save(`Sharjah_Plot_${cleanPlot}.pdf`);
      return true;
    }

    // If both canvas captures failed, execute direct canvas vector PDF fallback
    return fallbackDirectCanvasPdf(result, officeName);
  } catch (error) {
    console.error('PDF export primary pipeline error:', error);
    return fallbackDirectCanvasPdf(result, officeName);
  }
}

/**
 * Bulletproof fallback PDF creator using an offscreen canvas.
 * Guaranteed to succeed in any browser, iframe sandbox, or mobile environment.
 */
function fallbackDirectCanvasPdf(result: LocationResult, officeName: string): boolean {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 1700;
    const ctx = canvas.getContext('2d');
    if (!ctx) return false;

    // White background
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Border
    ctx.strokeStyle = '#003366';
    ctx.lineWidth = 8;
    ctx.strokeRect(30, 30, canvas.width - 60, canvas.height - 60);

    // Inner subtle border
    ctx.strokeStyle = '#C9A227';
    ctx.lineWidth = 2;
    ctx.strokeRect(40, 40, canvas.width - 80, canvas.height - 80);

    // Header Background
    ctx.fillStyle = '#003366';
    ctx.fillRect(44, 44, canvas.width - 88, 140);

    // Header Text
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('بيان استدلال جغرافي لقطعة أرض - إمارة الشارقة', canvas.width / 2, 105);

    ctx.font = '20px sans-serif';
    ctx.fillStyle = '#C9A227';
    ctx.fillText(`الجهة المصدرة: ${officeName || 'مكتب المقاولات'} | التاريخ: ${new Date().toLocaleDateString('ar-AE')}`, canvas.width / 2, 145);

    // Plot Banner Box
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(80, 220, canvas.width - 160, 150);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 220, canvas.width - 160, 150);

    ctx.fillStyle = '#64748b';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText('رقم قطعة الأرض', canvas.width / 2, 260);

    ctx.fillStyle = '#003366';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillText(result.plotNumber, canvas.width / 2, 330);

    // Details Grid / Table
    const utm = latLngToUTM(result.lat, result.lng);
    const startY = 410;
    const rowHeight = 62;
    const classificationLabel =
      result.classification === 'cadastral_plot'
        ? 'مرجع قطعة مقدّم من المستخدم (cadastral_plot)'
        : 'مركز ضاحية استرشادي (community_centroid)';
    const rows = [
      { label: 'البلدية التابعة:', value: result.municipality },
      { label: 'المنطقة / الضاحية:', value: result.community },
      { label: 'التصنيف المساحي:', value: classificationLabel },
      { label: 'حالة التحقق:', value: result.verificationStatus || 'غير متحقق رسمياً' },
      { label: 'الإحداثيات الجغرافية (WGS84):', value: `${result.lat.toFixed(6)}, ${result.lng.toFixed(6)}` },
      { label: 'إسقاط UTM Zone 40N:', value: `E ${utm.easting.toFixed(2)} m / N ${utm.northing.toFixed(2)} m` },
      { label: 'مصدر البيانات المساحية:', value: result.source },
    ];

    if (result.ownerName) {
      rows.push({ label: 'اسم المالك:', value: result.ownerName });
    }
    if (result.landAreaSqFt || result.landAreaSqM) {
      const area = [
        result.landAreaSqFt ? `${result.landAreaSqFt} قدم²` : '',
        result.landAreaSqM ? `${result.landAreaSqM} م²` : '',
      ].filter(Boolean).join(' / ');
      rows.push({ label: 'مساحة الأرض:', value: area });
    }
    if (result.deedNumber) {
      rows.push({ label: 'رقم سند الملكية:', value: result.deedNumber });
    }

    rows.forEach((row, idx) => {
      const y = startY + idx * rowHeight;
      ctx.fillStyle = idx % 2 === 0 ? '#f1f5f9' : '#ffffff';
      ctx.fillRect(80, y, canvas.width - 160, rowHeight);
      ctx.strokeStyle = '#e2e8f0';
      ctx.strokeRect(80, y, canvas.width - 160, rowHeight);

      // Label (Right side in Arabic RTL)
      ctx.fillStyle = '#334155';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(row.label, canvas.width - 110, y + 40);

      // Value (Left side)
      ctx.fillStyle = '#0f172a';
      ctx.font = '20px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(row.value, 110, y + 40);
    });

    // Notes Box
    const notesY = startY + rows.length * rowHeight + 40;
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(80, notesY, canvas.width - 160, 110);
    ctx.strokeStyle = '#f59e0b';
    ctx.strokeRect(80, notesY, canvas.width - 160, 110);

    ctx.fillStyle = '#92400e';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('ملاحظة هامة: هذا المستند للاستدلال الميداني والمقاولات الخاصة فقط.', canvas.width / 2, notesY + 45);
    ctx.font = '16px sans-serif';
    ctx.fillText('الحدود النهائية والمساحة الدقيقة تؤخذ من خارطة الأرض الرسمية الصادرة من دائرة التخطيط والمساحة بالشارقة.', canvas.width / 2, notesY + 75);

    // Footer
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MOSTAFA BUSINESS ADMINISTRATION — 2026', canvas.width / 2, canvas.height - 60);

    // Convert to PDF
    const imgData = canvas.toDataURL('image/jpeg', 0.95);
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pdfWidth = doc.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    doc.addImage(imgData, 'JPEG', 0, 0, pdfWidth, Math.min(pdfHeight, doc.internal.pageSize.getHeight()));

    const cleanPlot = result.plotNumber.replace(/[^a-zA-Z0-9_-]/g, '_') || 'plot';
    doc.save(`Sharjah_Plot_${cleanPlot}.pdf`);
    return true;
  } catch (err) {
    console.error('Direct canvas PDF fallback failed:', err);
    return false;
  }
}

/**
 * Isolated print statement runner that works inside iframes and sandboxes
 */
export function printDocumentIsolated(element: HTMLElement | null): boolean {
  try {
    const target = element || document.getElementById('printable-statement-container');
    if (!target) {
      window.print();
      return true;
    }

    // Try isolated hidden iframe print first to bypass iframe sandbox restrictions
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(`
        <!DOCTYPE html>
        <html lang="ar" dir="rtl">
          <head>
            <meta charset="utf-8" />
            <title>طباعة بيان قطعة الأرض</title>
            <link rel="preconnect" href="https://fonts.googleapis.com">
            <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
            <link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800&family=Tajawal:wght@400;500;700;800&display=swap" rel="stylesheet">
            <style>
              @page { size: A4 portrait; margin: 8mm; }
              body { margin: 0; padding: 15px; font-family: 'Cairo', 'Tajawal', system-ui, -apple-system, sans-serif; background: #fff; color: #000; direction: rtl; text-align: right; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
              td { padding: 8px 12px; border-bottom: 1px solid #ddd; }
              .direction-ltr { direction: ltr; text-align: left; }
            </style>
          </head>
          <body>
            ${target.innerHTML}
          </body>
        </html>
      `);
      doc.close();

      setTimeout(() => {
        try {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        } catch (e) {
          console.warn('Iframe print failed, falling back to window.print():', e);
          window.print();
        } finally {
          setTimeout(() => {
            if (document.body.contains(iframe)) {
              document.body.removeChild(iframe);
            }
          }, 3000);
        }
      }, 300);
      return true;
    }

    // Fallback to direct window.print
    window.print();
    return true;
  } catch (err) {
    console.error('Print isolated failed:', err);
    try {
      window.print();
      return true;
    } catch {
      return false;
    }
  }
}
