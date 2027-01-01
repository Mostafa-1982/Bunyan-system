import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type { BoqOfficialHeader, ParametricBoqRow } from '../components/takeoff/ParametricBoqPanel';

export interface SavedBoqEstimate {
  id: string;
  projectId: string;
  title: string;
  savedAt: string;
  officialHeader: BoqOfficialHeader;
  params: {
    builtUpAreaPerFloor: number;
    floorsCount: number;
    slabThicknessM: number;
    foundationConcreteRatio: number;
    rebarKgPerM3: number;
    blockworkAreaRatio: number;
    plasterSides: number;
    paintCoats: number;
  };
  rows: ParametricBoqRow[];
  vatPct: number;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
}

const STORAGE_KEY_BOQ_ESTIMATES = 'bunyan_saved_boq_estimates_v1';

export function readAllSavedBoqEstimates(): SavedBoqEstimate[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BOQ_ESTIMATES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function getSavedBoqEstimatesForProject(projectId: string): SavedBoqEstimate[] {
  return readAllSavedBoqEstimates()
    .filter((item) => item.projectId === projectId)
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

export function saveBoqEstimate(estimate: SavedBoqEstimate): SavedBoqEstimate[] {
  const all = readAllSavedBoqEstimates();
  const idx = all.findIndex((item) => item.id === estimate.id);
  const next = idx >= 0
    ? all.map((item, i) => (i === idx ? estimate : item))
    : [estimate, ...all];
  try {
    localStorage.setItem(STORAGE_KEY_BOQ_ESTIMATES, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next
    .filter((item) => item.projectId === estimate.projectId)
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

export function deleteSavedBoqEstimate(projectId: string, estimateId: string): SavedBoqEstimate[] {
  const next = readAllSavedBoqEstimates().filter((item) => item.id !== estimateId);
  try {
    localStorage.setItem(STORAGE_KEY_BOQ_ESTIMATES, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next
    .filter((item) => item.projectId === projectId)
    .sort((a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime());
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Exports a crisp, Arabic-safe A4 PDF BOQ statement using isolated DOM rasterization (html2canvas-pro + jsPDF).
 */
export async function exportParametricBoqToPdf(params: {
  title?: string;
  officialHeader: BoqOfficialHeader;
  builtUpAreaPerFloor: number;
  floorsCount: number;
  rows: ParametricBoqRow[];
  vatPct: number;
  subtotal: number;
  vatAmount: number;
  grandTotal: number;
}): Promise<boolean> {
  const {
    title,
    officialHeader,
    builtUpAreaPerFloor,
    floorsCount,
    rows,
    vatPct,
    subtotal,
    vatAmount,
    grandTotal,
  } = params;

  const wrapper = document.createElement('div');
  wrapper.setAttribute('dir', 'rtl');
  wrapper.style.position = 'fixed';
  wrapper.style.left = '-9999px';
  wrapper.style.top = '0';
  wrapper.style.width = '794px';
  wrapper.style.background = '#ffffff';
  wrapper.style.color = '#0f172a';
  wrapper.style.fontFamily = "'Cairo', 'Tajawal', sans-serif";
  wrapper.style.padding = '32px';
  wrapper.style.boxSizing = 'border-box';

  const totalBua = (builtUpAreaPerFloor * floorsCount).toFixed(2);
  const rowsHtml = rows
    .map((r) => {
      const lineTotal = (r.quantity * r.unitRateAed).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
      return `
        <tr>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;font-family:monospace;color:#0891b2;font-weight:700;">${escapeHtml(r.itemCode)}</td>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;">
            <div style="font-weight:700;color:#0f172a;">${escapeHtml(r.labelAr)}</div>
            <div style="font-size:10px;color:#64748b;margin-top:2px;">${escapeHtml(r.formulaHint)}</div>
          </td>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;text-align:center;font-family:monospace;">${escapeHtml(r.unit)}</td>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;text-align:center;font-family:monospace;font-weight:700;">${r.quantity.toFixed(2)}</td>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;text-align:center;font-family:monospace;">${r.unitRateAed.toLocaleString('en-US')}</td>
          <td style="padding:10px 8px;border:1px solid #cbd5e1;text-align:left;font-family:monospace;font-weight:700;">${lineTotal}</td>
        </tr>
      `;
    })
    .join('');

  wrapper.innerHTML = `
    <div style="border-bottom:3px solid #040914;padding-bottom:14px;margin-bottom:20px;display:flex;justify-content:space-between;align-items:flex-start;">
      <div>
        <div style="font-size:11px;font-weight:800;color:#e11d48;letter-spacing:0.3px;">منظومة بنيان · جدول الكميات والتقدير المالي (BOQ)</div>
        <h1 style="margin:4px 0 0;font-size:20px;font-weight:800;color:#040914;">${escapeHtml(title || officialHeader.projectName || 'تقدير حصر الكميات')}</h1>
      </div>
      <div style="text-align:left;font-family:monospace;font-size:11px;color:#475569;">
        <div>${escapeHtml(officialHeader.issueDate)}</div>
        <div>Plot: ${escapeHtml(officialHeader.plotNumber || '—')}</div>
      </div>
    </div>

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:18px;font-size:12px;">
      <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:10px;">
        <div style="color:#64748b;font-size:10px;">المالك (Owner)</div>
        <div style="font-weight:700;margin-top:2px;">${escapeHtml(officialHeader.ownerName || '—')}</div>
      </div>
      <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:10px;">
        <div style="color:#64748b;font-size:10px;">الاستشاري (Consultant)</div>
        <div style="font-weight:700;margin-top:2px;">${escapeHtml(officialHeader.consultantName || '—')}</div>
      </div>
      <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:10px;">
        <div style="color:#64748b;font-size:10px;">وصف المبنى</div>
        <div style="font-weight:700;margin-top:2px;">${escapeHtml(officialHeader.buildingDescription || '—')}</div>
      </div>
      <div style="border:1px solid #e2e8f0;background:#f8fafc;border-radius:8px;padding:10px;">
        <div style="color:#64748b;font-size:10px;">مساحة البناء</div>
        <div style="font-weight:700;font-family:monospace;margin-top:2px;">${builtUpAreaPerFloor} m² × ${floorsCount} = ${totalBua} m²</div>
      </div>
    </div>

    <table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:20px;">
      <thead>
        <tr style="background:#040914;color:#ffffff;">
          <th style="padding:10px 8px;border:1px solid #040914;text-align:right;">الكود</th>
          <th style="padding:10px 8px;border:1px solid #040914;text-align:right;">البند الهندسي</th>
          <th style="padding:10px 8px;border:1px solid #040914;text-align:center;">الوحدة</th>
          <th style="padding:10px 8px;border:1px solid #040914;text-align:center;">الكمية</th>
          <th style="padding:10px 8px;border:1px solid #040914;text-align:center;">السعر AED</th>
          <th style="padding:10px 8px;border:1px solid #040914;text-align:left;">الإجمالي AED</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px;">
      <div style="border:1px solid #cbd5e1;background:#f8fafc;border-radius:8px;padding:12px;">
        <div style="font-size:10px;color:#475569;">المجموع قبل الضريبة</div>
        <div style="font-size:15px;font-family:monospace;font-weight:800;margin-top:4px;">${subtotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED</div>
      </div>
      <div style="border:1px solid #0891b2;background:#ecfeff;border-radius:8px;padding:12px;">
        <div style="font-size:10px;color:#0891b2;">ضريبة القيمة المضافة (${vatPct}%)</div>
        <div style="font-size:15px;font-family:monospace;font-weight:800;color:#0891b2;margin-top:4px;">${vatAmount.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED</div>
      </div>
      <div style="border:1px solid #e11d48;background:#fff1f2;border-radius:8px;padding:12px;">
        <div style="font-size:10px;color:#e11d48;font-weight:700;">الإجمالي النهائي شامل الضريبة</div>
        <div style="font-size:15px;font-family:monospace;font-weight:800;color:#e11d48;margin-top:4px;">${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })} AED</div>
      </div>
    </div>

    <div style="margin-top:24px;padding-top:10px;border-top:1px solid #e2e8f0;font-size:10px;color:#64748b;display:flex;justify-content:space-between;">
      <span>تقدير أولي استرشادي — يُعتمد نهائياً بعد المراجعة الهندسية وتصديق الاستشاري.</span>
      <span>Al-Bunyan Platform</span>
    </div>
  `;

  document.body.appendChild(wrapper);
  try {
    if (document.fonts?.ready) {
      await document.fonts.ready;
    }
    const canvas = await html2canvas(wrapper, {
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
    const pageW = pdf.internal.pageSize.getWidth();
    const pageH = pdf.internal.pageSize.getHeight();
    const margin = 10;
    const maxW = pageW - margin * 2;
    const maxH = pageH - margin * 2;
    const ratio = canvas.width / Math.max(1, canvas.height);
    let drawW = maxW;
    let drawH = drawW / ratio;
    if (drawH > maxH) {
      drawH = maxH;
      drawW = drawH * ratio;
    }
    pdf.addImage(imgData, 'PNG', (pageW - drawW) / 2, margin, drawW, drawH);
    const safePlot = (officialHeader.plotNumber || 'project').replace(/[^\w\-]/g, '_');
    pdf.save(`AlBunyan_BOQ_${safePlot}.pdf`);
    return true;
  } catch (err) {
    console.error('Failed to export BOQ PDF:', err);
    return false;
  } finally {
    wrapper.remove();
  }
}
