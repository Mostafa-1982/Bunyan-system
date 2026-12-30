import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';

export async function exportResultCardToPdf(
  elementId: string,
  filename: string
): Promise<boolean> {
  const target = document.getElementById(elementId);
  if (!target) return false;

  try {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const canvas = await html2canvas(target, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
    });

    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const maxW = pageWidth - margin * 2;
    const maxH = pageHeight - margin * 2;

    const imgRatio = canvas.width / Math.max(1, canvas.height);
    let drawW = maxW;
    let drawH = drawW / imgRatio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * imgRatio;
    }

    const offsetX = (pageWidth - drawW) / 2;
    pdf.addImage(imgData, 'PNG', offsetX, margin, drawW, drawH);
    pdf.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
    return true;
  } catch (err) {
    console.error('Failed to export Sharjah Cadastral Statement PDF:', err);
    return false;
  }
}
