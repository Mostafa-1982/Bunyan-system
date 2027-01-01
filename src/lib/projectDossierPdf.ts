import html2canvas from 'html2canvas-pro';
import { jsPDF } from 'jspdf';
import type { GovernmentTransaction, Project } from '../types';
import { getSavedBoqEstimatesForProject } from './boqEstimatesStorage';
import { computeTransactionSla, getPermitChecklistForProject } from './permitChecklistStorage';
import { getZoningInfo } from '../data/zoningData';
import { latLngToUTM } from '../utils/coordinateConversion';
import { buildParcelPolygonFromWgs84 } from '../modules/sharjah-gis/utils/parcelCornerParser';

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getStatusLabel(status: Project['status'], isRtl: boolean): string {
  switch (status) {
    case 'completed':
      return isRtl ? 'مكتمل' : 'Completed';
    case 'permitting':
      return isRtl ? 'قيد الترخيص' : 'Permitting';
    case 'suspended':
      return isRtl ? 'متوقف مؤقتاً' : 'Suspended';
    default:
      return isRtl ? 'قيد التنفيذ' : 'Under Construction';
  }
}

function getTxStatusLabel(status: GovernmentTransaction['status'], isRtl: boolean): string {
  switch (status) {
    case 'approved':
      return isRtl ? 'معتمد' : 'Approved';
    case 'action_required':
      return isRtl ? 'مطلوب إجراء' : 'Action Required';
    case 'pending_inspection':
      return isRtl ? 'بانتظار الفحص' : 'Pending Inspection';
    default:
      return isRtl ? 'قيد المراجعة' : 'In Review';
  }
}

/**
 * Exports a combined Plot + BOQ + Sharjah Permit A4 PDF dossier for a single project
 * using isolated DOM rasterization (html2canvas-pro + jsPDF) for crisp Arabic RTL rendering.
 */
export async function exportProjectDossierPdf(params: {
  project: Project;
  transactions: GovernmentTransaction[];
  language?: 'ar' | 'en';
}): Promise<{ success: boolean; error?: string }> {
  const { project, transactions, language = 'ar' } = params;
  const isRtl = language === 'ar';

  try {
    const projectTxs = transactions.filter((tx) => tx.projectId === project.id);
    const savedBoqs = getSavedBoqEstimatesForProject(project.id);
    const latestBoq = savedBoqs[0] || null;
    const checklist = getPermitChecklistForProject(project.id);
    const completedStages = checklist.filter((c) => c.completed).length;

    const gis = project.gisData;
    const hasCoords =
      typeof gis?.latitude === 'number' &&
      typeof gis?.longitude === 'number' &&
      Number.isFinite(gis.latitude) &&
      Number.isFinite(gis.longitude);
    const utm = hasCoords ? latLngToUTM(gis!.latitude, gis!.longitude) : null;

    const parsedPolygonResult =
      gis?.cornerCoordinates && gis.cornerCoordinates.length >= 3
        ? buildParcelPolygonFromWgs84(
            gis.cornerCoordinates.map((c) => ({ lat: c.lat, lng: c.lng, label: c.label })),
            gis.cornerSourceFormat || 'manual'
          )
        : null;
    const cornerPolygon = parsedPolygonResult?.ok ? parsedPolygonResult.polygon : null;

    const municipalityName = project.licensingAuthority || 'بلدية مدينة الشارقة';
    const communityName = gis?.sectorName || gis?.emirate || '';
    const zoning = getZoningInfo(municipalityName, communityName);

    const budget = project.approvedBudget || 0;
    const paid = project.paidAmount || 0;
    const remaining = Math.max(0, budget - paid);

    const wrapper = document.createElement('div');
    wrapper.setAttribute('dir', isRtl ? 'rtl' : 'ltr');
    wrapper.style.position = 'fixed';
    wrapper.style.left = '-9999px';
    wrapper.style.top = '0';
    wrapper.style.width = '794px';
    wrapper.style.background = '#ffffff';
    wrapper.style.color = '#0f172a';
    wrapper.style.fontFamily = "'Cairo', 'Tajawal', sans-serif";
    wrapper.style.padding = '28px';
    wrapper.style.boxSizing = 'border-box';

    const cornerRowsHtml = cornerPolygon
      ? cornerPolygon.corners
          .map(
            (c) => `
            <tr style="border-bottom:1px solid #e2e8f0;">
              <td style="padding:5px 6px;font-family:monospace;font-weight:700;color:#e11d48;">${escapeHtml(c.label)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${c.lat.toFixed(6)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${c.lng.toFixed(6)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${c.easting.toFixed(2)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${c.northing.toFixed(2)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${c.edgeLengthToNextM.toFixed(2)} m</td>
            </tr>`
          )
          .join('')
      : '';

    const boqRowsHtml = latestBoq
      ? latestBoq.rows
          .slice(0, 14)
          .map(
            (row, idx) => `
            <tr style="border-bottom:1px solid #e2e8f0;">
              <td style="padding:5px 6px;color:#64748b;">${idx + 1}</td>
              <td style="padding:5px 6px;font-weight:600;">${escapeHtml(isRtl ? row.labelAr : row.labelEn)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${escapeHtml(row.unit)}</td>
              <td style="padding:5px 6px;font-family:monospace;">${row.quantity.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
              <td style="padding:5px 6px;font-family:monospace;">${row.unitRateAed.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
              <td style="padding:5px 6px;font-family:monospace;font-weight:700;">${(row.quantity * row.unitRateAed).toLocaleString(undefined, { maximumFractionDigits: 0 })}</td>
            </tr>`
          )
          .join('')
      : '';

    const txRowsHtml = projectTxs
      .map((tx) => {
        const sla = computeTransactionSla(tx);
        const slaLabel =
          sla.status === 'approved'
            ? isRtl ? 'مكتمل' : 'Done'
            : sla.status === 'overdue'
            ? isRtl ? `متأخر ${Math.abs(sla.remainingDays)} يوم` : `Overdue ${Math.abs(sla.remainingDays)}d`
            : isRtl ? `متبقي ${sla.remainingDays} يوم` : `${sla.remainingDays}d left`;
        const slaColor =
          sla.status === 'approved'
            ? '#059669'
            : sla.status === 'overdue'
            ? '#e11d48'
            : sla.status === 'due_soon'
            ? '#d97706'
            : '#0284c7';
        return `
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:5px 6px;font-family:monospace;font-weight:700;color:#e11d48;">${escapeHtml(tx.transactionNumber)}</td>
            <td style="padding:5px 6px;">${escapeHtml(tx.serviceName)}</td>
            <td style="padding:5px 6px;">${escapeHtml(getTxStatusLabel(tx.status, isRtl))}</td>
            <td style="padding:5px 6px;font-family:monospace;">${escapeHtml(tx.submissionDate || '—')}</td>
            <td style="padding:5px 6px;font-weight:700;color:${slaColor};">${escapeHtml(slaLabel)}</td>
          </tr>`;
      })
      .join('');

    const checklistHtml = checklist
      .map(
        (stage) => `
        <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 8px;border-bottom:1px solid #f1f5f9;font-size:10.5px;">
          <span>${stage.completed ? '☑' : '☐'} ${escapeHtml(isRtl ? stage.titleAr : stage.titleEn)}</span>
          <span style="font-family:monospace;color:${stage.completed ? '#059669' : '#64748b'};font-weight:600;">
            ${stage.completed ? (stage.completedAt || (isRtl ? 'مكتمل' : 'Done')) : `${isRtl ? 'SLA:' : 'SLA:'} ${stage.targetSlaDays}d`}
          </span>
        </div>`
      )
      .join('');

    wrapper.innerHTML = `
      <div style="border:2px solid #0f172a;border-radius:10px;overflow:hidden;">
        <!-- Header -->
        <div style="background:linear-gradient(135deg,#040914 0%,#0a1324 70%,#1e1024 100%);color:#ffffff;padding:18px 22px;display:flex;justify-content:space-between;align-items:center;">
          <div>
            <div style="font-size:11px;color:#22d3ee;font-weight:700;letter-spacing:0.5px;">
              ${isRtl ? 'منظومة بنيان — الملف الهندسي الموحد للمشروع' : 'AL-BUNYAN PLATFORM — COMBINED PROJECT DOSSIER'}
            </div>
            <div style="font-size:19px;font-weight:800;margin-top:4px;">${escapeHtml(isRtl ? project.name : project.nameEn || project.name)}</div>
            <div style="font-size:11px;color:#cbd5e1;margin-top:2px;">
              ${escapeHtml(project.code)} · ${escapeHtml(getStatusLabel(project.status, isRtl))} · ${escapeHtml(municipalityName)}
            </div>
          </div>
          <div style="text-align:${isRtl ? 'left' : 'right'};font-size:10.5px;color:#e2e8f0;font-family:monospace;">
            <div style="color:#f43f5e;font-weight:700;">PLOT · BOQ · PERMITS</div>
            <div>${new Date().toISOString().split('T')[0]}</div>
          </div>
        </div>

        <div style="padding:18px 22px;font-size:11px;">
          <!-- Executive KPI Row -->
          <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px;">
            <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#f8fafc;">
              <div style="font-size:10px;color:#64748b;">${isRtl ? 'الميزانية المعتمدة' : 'Approved Budget'}</div>
              <div style="font-size:13px;font-weight:800;font-family:monospace;margin-top:3px;">${budget.toLocaleString()} AED</div>
            </div>
            <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#f0fdf4;">
              <div style="font-size:10px;color:#15803d;">${isRtl ? 'الدفعات المستلمة' : 'Payments Received'}</div>
              <div style="font-size:13px;font-weight:800;font-family:monospace;color:#15803d;margin-top:3px;">${paid.toLocaleString()} AED</div>
            </div>
            <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#fff1f2;">
              <div style="font-size:10px;color:#be123c;">${isRtl ? 'المتبقي للتحصيل' : 'Remaining Balance'}</div>
              <div style="font-size:13px;font-weight:800;font-family:monospace;color:#e11d48;margin-top:3px;">${remaining.toLocaleString()} AED</div>
            </div>
            <div style="border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#ecfeff;">
              <div style="font-size:10px;color:#0e7490;">${isRtl ? 'تقدم التراخيص' : 'Permit Progress'}</div>
              <div style="font-size:13px;font-weight:800;font-family:monospace;color:#0891b2;margin-top:3px;">${completedStages}/${checklist.length}</div>
            </div>
          </div>

          <!-- Project Metadata -->
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:16px;font-size:10.5px;border:1px solid #e2e8f0;border-radius:8px;padding:10px;background:#ffffff;">
            <div><strong>${isRtl ? 'المالك:' : 'Owner:'}</strong> ${escapeHtml(project.ownerName || '—')}</div>
            <div><strong>${isRtl ? 'الاستشاري:' : 'Consultant:'}</strong> ${escapeHtml(project.consultantOffice || '—')}</div>
            <div><strong>${isRtl ? 'المقاول:' : 'Contractor:'}</strong> ${escapeHtml(project.contractorBranch || '—')}</div>
            <div><strong>${isRtl ? 'نسبة الإنجاز:' : 'Progress:'}</strong> ${project.actualProgress || 0}%</div>
          </div>

          <!-- Section 1: Plot & Cadastral Survey -->
          <div style="margin-bottom:16px;">
            <div style="background:#0f172a;color:#ffffff;padding:6px 10px;border-radius:6px;font-weight:700;font-size:11.5px;display:flex;justify-content:space-between;">
              <span>${isRtl ? '1. بيانات قطعة الأرض والتنظيم المساحي (الشارقة)' : '1. Sharjah Plot & Cadastral Survey Data'}</span>
              <span style="color:#22d3ee;font-family:monospace;">${escapeHtml(gis?.plotNumber || '—')}</span>
            </div>
            <div style="padding:10px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 6px 6px;">
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;font-size:10.5px;margin-bottom:8px;">
                <div><strong>${isRtl ? 'البلدية / المنطقة:' : 'Municipality / Area:'}</strong> ${escapeHtml(municipalityName)} ${communityName ? `— ${escapeHtml(communityName)}` : ''}</div>
                <div><strong>${isRtl ? 'المساحة المساحية:' : 'Survey Area:'}</strong> ${cornerPolygon ? `${cornerPolygon.areaSqM.toFixed(2)} m² (${cornerPolygon.areaSqFt.toFixed(0)} ft²)` : gis?.plotAreaSqM ? `${gis.plotAreaSqM.toLocaleString()} m²` : '—'}</div>
                <div><strong>${isRtl ? 'WGS84:' : 'WGS84:'}</strong> ${hasCoords ? `${gis!.latitude.toFixed(6)}, ${gis!.longitude.toFixed(6)}` : '—'}</div>
                <div><strong>${isRtl ? 'UTM 40N:' : 'UTM 40N:'}</strong> ${utm ? `${utm.easting.toFixed(2)} E, ${utm.northing.toFixed(2)} N` : '—'}</div>
                ${zoning ? `<div style="grid-column:span 2;color:#334155;"><strong>${isRtl ? 'الاستعمال والارتدادات (استرشادي):' : 'Zoning & Setbacks (Indicative):'}</strong> ${escapeHtml(isRtl ? zoning.categoryAr : zoning.categoryEn)} · ${escapeHtml(isRtl ? zoning.heightPermitAr : zoning.heightPermitEn)} · ${escapeHtml(isRtl ? zoning.setbacksAr : zoning.setbacksEn)}</div>` : ''}
              </div>
              ${
                cornerPolygon
                  ? `<table style="width:100%;border-collapse:collapse;font-size:9.5px;text-align:${isRtl ? 'right' : 'left'};">
                      <thead>
                        <tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;">
                          <th style="padding:5px 6px;">${isRtl ? 'النقطة' : 'Pt'}</th>
                          <th style="padding:5px 6px;">Lat</th>
                          <th style="padding:5px 6px;">Lng</th>
                          <th style="padding:5px 6px;">Easting (E)</th>
                          <th style="padding:5px 6px;">Northing (N)</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الضلع' : 'Edge'}</th>
                        </tr>
                      </thead>
                      <tbody>${cornerRowsHtml}</tbody>
                    </table>`
                  : `<div style="font-size:10px;color:#64748b;">${isRtl ? 'لم يتم استيراد إحداثيات أركان مضلع القطعة بعد.' : 'No corner polygon coordinates imported yet.'}</div>`
              }
            </div>
          </div>

          <!-- Section 2: Saved BOQ Estimates -->
          <div style="margin-bottom:16px;">
            <div style="background:#0f172a;color:#ffffff;padding:6px 10px;border-radius:6px;font-weight:700;font-size:11.5px;display:flex;justify-content:space-between;">
              <span>${isRtl ? '2. ملخص مقايسات وحصر الكميات المحفوظة (BOQ)' : '2. Saved BOQ Estimates Summary'}</span>
              <span style="color:#f43f5e;font-family:monospace;">${savedBoqs.length} ${isRtl ? 'نسخ' : 'versions'}</span>
            </div>
            <div style="padding:10px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 6px 6px;">
              ${
                latestBoq
                  ? `
                    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;font-size:10.5px;">
                      <span><strong>${escapeHtml(latestBoq.title)}</strong> · ${new Date(latestBoq.savedAt).toISOString().split('T')[0]}</span>
                      <span style="font-family:monospace;font-weight:800;color:#e11d48;">${isRtl ? 'الإجمالي:' : 'Grand Total:'} ${latestBoq.grandTotal.toLocaleString(undefined, { maximumFractionDigits: 0 })} AED</span>
                    </div>
                    <table style="width:100%;border-collapse:collapse;font-size:9.5px;text-align:${isRtl ? 'right' : 'left'};">
                      <thead>
                        <tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;">
                          <th style="padding:5px 6px;">#</th>
                          <th style="padding:5px 6px;">${isRtl ? 'البند' : 'Description'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الوحدة' : 'Unit'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الكمية' : 'Qty'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'السعر' : 'Rate'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الإجمالي' : 'Total'}</th>
                        </tr>
                      </thead>
                      <tbody>${boqRowsHtml}</tbody>
                    </table>
                  `
                  : `<div style="font-size:10px;color:#64748b;">${isRtl ? 'لا توجد مقايسة BOQ محفوظة لهذا المشروع بعد.' : 'No saved BOQ estimate recorded for this project yet.'}</div>`
              }
            </div>
          </div>

          <!-- Section 3: Government Permits & SLA -->
          <div>
            <div style="background:#0f172a;color:#ffffff;padding:6px 10px;border-radius:6px;font-weight:700;font-size:11.5px;display:flex;justify-content:space-between;">
              <span>${isRtl ? '3. المعاملات الحكومية وقائمة التحقق والـ SLA' : '3. Sharjah Government Permits & SLA Checklist'}</span>
              <span style="color:#22d3ee;font-family:monospace;">${projectTxs.length} ${isRtl ? 'معاملات' : 'records'}</span>
            </div>
            <div style="padding:10px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 6px 6px;">
              <div style="border:1px solid #e2e8f0;border-radius:6px;margin-bottom:8px;overflow:hidden;">
                ${checklistHtml}
              </div>
              ${
                projectTxs.length > 0
                  ? `<table style="width:100%;border-collapse:collapse;font-size:9.5px;text-align:${isRtl ? 'right' : 'left'};">
                      <thead>
                        <tr style="background:#f1f5f9;border-bottom:1px solid #cbd5e1;">
                          <th style="padding:5px 6px;">${isRtl ? 'رقم المعاملة' : 'Ref #'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الخدمة' : 'Service'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'الحالة' : 'Status'}</th>
                          <th style="padding:5px 6px;">${isRtl ? 'التاريخ' : 'Submitted'}</th>
                          <th style="padding:5px 6px;">SLA</th>
                        </tr>
                      </thead>
                      <tbody>${txRowsHtml}</tbody>
                    </table>`
                  : `<div style="font-size:10px;color:#64748b;">${isRtl ? 'لا توجد معاملات حكومية مرتبطة بهذا المشروع حالياً.' : 'No government transactions linked to this project yet.'}</div>`
              }
            </div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(wrapper);
    try {
      const canvas = await html2canvas(wrapper, {
        scale: 2,
        useCORS: true,
        backgroundColor: '#ffffff',
      });
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfPageHeight = pdf.internal.pageSize.getHeight();
      const imgHeight = (canvas.height * pdfWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
      heightLeft -= pdfPageHeight;

      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, pdfWidth, imgHeight);
        heightLeft -= pdfPageHeight;
      }

      const safeCode = (project.code || 'PRJ').replace(/[^a-zA-Z0-9_-]/g, '_');
      pdf.save(`Al-Bunyan_Dossier_${safeCode}_${new Date().toISOString().split('T')[0]}.pdf`);
      return { success: true };
    } finally {
      document.body.removeChild(wrapper);
    }
  } catch (err) {
    console.error('Failed to generate combined project dossier PDF:', err);
    return {
      success: false,
      error: isRtl ? 'تعذر إنشاء ملف المشروع الشامل PDF' : 'Failed to generate combined project dossier PDF',
    };
  }
}
