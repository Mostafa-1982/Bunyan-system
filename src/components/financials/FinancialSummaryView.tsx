import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Project } from '../../types';
import { Button, Card, DataTable, DataTableColumn, Input, Select, StatusIndicator, EmptyState, TableSkeleton } from '../ui';
import { Wallet, CheckCircle2, Search, FileDown, FileSpreadsheet, RotateCcw } from 'lucide-react';
import * as XLSX from 'xlsx';
import { ReportPdfService } from '../../services/reportPdfService';

export const FinancialSummaryView: React.FC = () => {
  const { t, language, projects, isProjectsLoading } = useApp();
  const isRtl = language === 'ar';

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [pdfFeedback, setPdfFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);

  const totals = useMemo(() => {
    const approvedBudget = projects.reduce((sum, p) => sum + (p.approvedBudget || 0), 0);
    const paidAmount = projects.reduce((sum, p) => sum + (p.paidAmount || 0), 0);
    return { approvedBudget, paidAmount };
  }, [projects]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return projects.filter((p) => {
      const matchQ =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        (p.ownerName || '').toLowerCase().includes(q);
      const matchS = statusFilter === 'all' || p.status === statusFilter;
      return matchQ && matchS;
    });
  }, [projects, query, statusFilter]);

  const handleExportFinancialPdf = async () => {
    setIsExportingPdf(true);
    setPdfFeedback(null);
    const res = await ReportPdfService.exportReportCanvasToPdfFile('printable-financial-summary', {
      filename: `Al-Bunyan_Financial_Extract_${new Date().toISOString().split('T')[0]}.pdf`,
      reportTitle: isRtl
        ? 'بيان قيم المشاريع المعتمدة والدفعات المستلمة - منصة البنيان'
        : 'AL BUNYAN - Approved Project Values & Payments Received Extract',
      paperSize: 'A4',
      orientation: 'portrait',
      verificationCode: `BNY-FIN-${projects.length}`,
    });
    setIsExportingPdf(false);
    if (res.success) {
      setPdfFeedback({
        tone: 'ok',
        text: isRtl ? 'تم توليد وتنزيل ملف PDF المعتمد بنجاح.' : 'Approved financial PDF generated.',
      });
    } else {
      setPdfFeedback({
        tone: 'err',
        text: res.error || (isRtl ? 'تعذر توليد ملف PDF' : 'Failed to export PDF'),
      });
    }
  };

  const handleExportFinancialExcel = () => {
    try {
      const statusLabel = (s: Project['status']) =>
        s === 'completed'
          ? t.statusCompleted
          : s === 'permitting'
          ? t.statusPermitting
          : s === 'suspended'
          ? t.statusSuspended
          : t.statusUnderConstruction;

      const rows = filtered.map((p) => {
        const budget = p.approvedBudget || 0;
        const paid = p.paidAmount || 0;
        const remaining = Math.max(0, budget - paid);
        const pct = budget > 0 ? Number(((paid / budget) * 100).toFixed(1)) : 0;
        return isRtl
          ? {
              'رمز المشروع': p.code,
              'اسم المشروع': p.name,
              'المالك': p.ownerName || '—',
              'الحالة': statusLabel(p.status),
              'القيمة المعتمدة (د.إ)': budget,
              'الدفعات المستلمة (د.إ)': paid,
              'المتبقي (د.إ)': remaining,
              'نسبة التحصيل (%)': pct,
            }
          : {
              'Project Code': p.code,
              'Project Name': p.nameEn || p.name,
              Owner: p.ownerName || '—',
              Status: statusLabel(p.status),
              'Approved Budget (AED)': budget,
              'Payments Received (AED)': paid,
              'Remaining (AED)': remaining,
              'Collection (%)': pct,
            };
      });

      const filteredBudget = filtered.reduce((s, p) => s + (p.approvedBudget || 0), 0);
      const filteredPaid = filtered.reduce((s, p) => s + (p.paidAmount || 0), 0);
      const filteredRemaining = Math.max(0, filteredBudget - filteredPaid);

      const summaryRows = isRtl
        ? [
            { 'البند': 'عدد المشاريع المصدرة', 'القيمة': filtered.length },
            { 'البند': 'إجمالي القيم المعتمدة (د.إ)', 'القيمة': filteredBudget },
            { 'البند': 'إجمالي الدفعات المستلمة (د.إ)', 'القيمة': filteredPaid },
            { 'البند': 'إجمالي المتبقي (د.إ)', 'القيمة': filteredRemaining },
            {
              'البند': 'نسبة التحصيل الكلية (%)',
              'القيمة': filteredBudget > 0 ? Number(((filteredPaid / filteredBudget) * 100).toFixed(1)) : 0,
            },
            { 'البند': 'تاريخ التصدير', 'القيمة': new Date().toISOString().split('T')[0] },
          ]
        : [
            { Metric: 'Exported Projects Count', Value: filtered.length },
            { Metric: 'Total Approved Budget (AED)', Value: filteredBudget },
            { Metric: 'Total Payments Received (AED)', Value: filteredPaid },
            { Metric: 'Total Remaining (AED)', Value: filteredRemaining },
            {
              Metric: 'Overall Collection (%)',
              Value: filteredBudget > 0 ? Number(((filteredPaid / filteredBudget) * 100).toFixed(1)) : 0,
            },
            { Metric: 'Export Date', Value: new Date().toISOString().split('T')[0] },
          ];

      const wb = XLSX.utils.book_new();
      const wsProjects = XLSX.utils.json_to_sheet(rows);
      wsProjects['!cols'] = [
        { wch: 16 },
        { wch: 36 },
        { wch: 24 },
        { wch: 18 },
        { wch: 20 },
        { wch: 20 },
        { wch: 18 },
        { wch: 16 },
      ];
      if (isRtl) wsProjects['!views'] = [{ RTL: true }];
      XLSX.utils.book_append_sheet(wb, wsProjects, isRtl ? 'البيان المالي' : 'Financial Extract');

      const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
      wsSummary['!cols'] = [{ wch: 30 }, { wch: 22 }];
      if (isRtl) wsSummary['!views'] = [{ RTL: true }];
      XLSX.utils.book_append_sheet(wb, wsSummary, isRtl ? 'الملخص' : 'Summary');

      const fileName = `Al-Bunyan_Financial_Extract_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, fileName);
      setPdfFeedback({
        tone: 'ok',
        text: isRtl ? 'تم تصدير البيان المالي إلى Excel (.xlsx) بنجاح.' : 'Financial summary exported to Excel (.xlsx).',
      });
    } catch (err) {
      console.error(err);
      setPdfFeedback({
        tone: 'err',
        text: isRtl ? 'تعذر تصدير ملف Excel — يرجى المحاولة مجدداً.' : 'Failed to export Excel workbook.',
      });
    }
  };

  const columns: DataTableColumn<Project>[] = [
    {
      key: 'project',
      header: isRtl ? 'المشروع' : 'Project',
      render: (p) => (
        <div>
          <span className="font-mono text-xs font-bold text-[#E11D48] dark:text-[#F43F5E]">{p.code}</span>
          <div className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-[260px]">
            {isRtl ? p.name : p.nameEn || p.name}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      header: isRtl ? 'حالة المشروع' : 'Status',
      render: (p) => {
        const label =
          p.status === 'completed'
            ? t.statusCompleted
            : p.status === 'permitting'
            ? t.statusPermitting
            : p.status === 'suspended'
            ? t.statusSuspended
            : t.statusUnderConstruction;
        const tone =
          p.status === 'completed'
            ? 'success'
            : p.status === 'suspended'
            ? 'warning'
            : p.status === 'permitting'
            ? 'info'
            : 'neutral';
        return <StatusIndicator tone={tone} label={label} />;
      },
    },
    {
      key: 'budget',
      header: isRtl ? 'قيمة المشروع المعتمدة (د.إ)' : 'Project Value (AED)',
      align: 'end',
      render: (p) => (
        <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
          {(p.approvedBudget || 0).toLocaleString()}
        </span>
      ),
    },
    {
      key: 'paid',
      header: isRtl ? 'إجمالي الدفعات المستلمة (د.إ)' : 'Payments Received (AED)',
      align: 'end',
      render: (p) => (
        <span className="font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
          {(p.paidAmount || 0).toLocaleString()}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <Card>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t.tabFinancials}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isRtl
                ? 'ملخص قيم المشاريع المعتمدة وإجمالي الدفعات المستلمة فقط (درهم إماراتي)'
                : 'Summary of approved project values and total payments received (AED)'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              icon={<FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
              disabled={filtered.length === 0}
              onClick={handleExportFinancialExcel}
            >
              {isRtl ? 'تصدير Excel (.xlsx)' : 'Export Excel (.xlsx)'}
            </Button>
            <button
              type="button"
              disabled={isExportingPdf}
              onClick={() => void handleExportFinancialPdf()}
              className="h-8.5 px-3.5 rounded-lg text-xs font-bold text-white bg-gradient-to-l from-[#E11D48] to-[#F43F5E] hover:opacity-95 shadow-sm shadow-rose-500/25 transition-all inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>
                {isExportingPdf
                  ? isRtl
                    ? 'جارٍ التصدير...'
                    : 'Exporting...'
                  : isRtl
                  ? 'تصدير PDF معتمد'
                  : 'Export Approved PDF'}
              </span>
            </button>
          </div>
        </div>
        {pdfFeedback && (
          <div
            role={pdfFeedback.tone === 'err' ? 'alert' : 'status'}
            className={`mt-3 text-xs px-3 py-2 rounded-lg border ${
              pdfFeedback.tone === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            }`}
          >
            {pdfFeedback.text}
          </div>
        )}
      </Card>

      <div id="printable-financial-summary" className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Card>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{isRtl ? 'إجمالي قيم المشاريع المعتمدة' : 'Total Project Values'}</span>
              <Wallet className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
            </div>
            <div className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {totals.approvedBudget.toLocaleString()} <span className="text-xs font-normal text-slate-500">AED</span>
            </div>
          </Card>

          <Card>
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>{isRtl ? 'إجمالي الدفعات المستلمة' : 'Total Payments Received'}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="mt-2.5 text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {totals.paidAmount.toLocaleString()} <span className="text-xs font-normal text-slate-500">AED</span>
            </div>
          </Card>
        </div>

        <Card padding="sm" className="no-print">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-8">
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                startIcon={<Search className="w-4 h-4" />}
              />
            </div>
            <div className="md:col-span-4">
              <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="all">{t.allStatuses}</option>
                <option value="under_construction">{t.statusUnderConstruction}</option>
                <option value="permitting">{t.statusPermitting}</option>
                <option value="completed">{t.statusCompleted}</option>
                <option value="suspended">{t.statusSuspended}</option>
              </Select>
            </div>
          </div>
        </Card>

        {isProjectsLoading && projects.length === 0 ? (
          <TableSkeleton rows={5} cols={4} />
        ) : (
          <DataTable
            columns={columns}
            data={filtered}
            rowKey={(p) => p.id}
            emptyState={
              <EmptyState
                icon={<Wallet className="w-6 h-6" />}
                title={isRtl ? 'لا توجد سجلات مالية مطابقة' : 'No matching financial records'}
                description={
                  isRtl
                    ? 'جرّب تعديل كلمات البحث أو إعادة ضبط فلتر الحالة لعرض ملخص جميع المشاريع.'
                    : 'Adjust your search query or reset status filter to view all project financials.'
                }
                action={
                  (query !== '' || statusFilter !== 'all') && (
                    <Button
                      variant="outline"
                      size="sm"
                      icon={<RotateCcw className="w-3.5 h-3.5" />}
                      onClick={() => {
                        setQuery('');
                        setStatusFilter('all');
                      }}
                    >
                      {isRtl ? 'إعادة ضبط الفلاتر' : 'Reset Filters'}
                    </Button>
                  )
                }
              />
            }
          />
        )}
      </div>
    </div>
  );
};
