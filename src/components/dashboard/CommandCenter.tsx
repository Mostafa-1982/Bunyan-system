import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { COMPANY_PROFILE } from '../../translations';
import { buildRealEngineeringNotifications } from '../../lib/notificationsHelper';
import {
  projectMatchesSearch,
  WAHA_CONTRACTOR_BRANCH,
  BENAA_CONTRACTOR_BRANCH,
} from '../../lib/integrationStore';
import { Button, Card, CardHeader, Drawer, EmptyState } from '../ui';
import { MetallicLogo } from '../common/MetallicLogo';
import {
  Building2,
  TrendingUp,
  Wallet,
  AlertTriangle,
  Plus,
  FileCode,
  Box,
  MapPin,
  FileText,
  CheckCircle2,
  ArrowLeft,
  ArrowRight,
  SlidersHorizontal,
  Calculator,
  FolderOpen,
  Search,
  Clock,
  ChevronUp,
  ChevronDown,
  ShieldCheck,
  BarChart3,
  Bell,
} from 'lucide-react';

interface CommandCenterProps {
  onOpenAddModal: () => void;
  onOpenJsonImportModal: () => void;
  onOpenBackupModal?: () => void;
}

type WidgetId = 'shortcutsBar' | 'charts' | 'recentProjects' | 'activityAlerts' | 'recentFiles';

interface WidgetPrefs {
  order: WidgetId[];
  hidden: WidgetId[];
}

const WIDGET_PREFS_KEY = 'bunyan_dashboard_widgets_v2';
const DEFAULT_WIDGET_ORDER: WidgetId[] = [
  'shortcutsBar',
  'charts',
  'recentProjects',
  'activityAlerts',
  'recentFiles',
];

function loadWidgetPrefs(): WidgetPrefs {
  try {
    const raw = localStorage.getItem(WIDGET_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed?.order) && Array.isArray(parsed?.hidden)) {
        const mergedOrder = [
          ...parsed.order.filter((id: WidgetId) => DEFAULT_WIDGET_ORDER.includes(id)),
          ...DEFAULT_WIDGET_ORDER.filter((id) => !parsed.order.includes(id)),
        ];
        return { order: mergedOrder, hidden: parsed.hidden };
      }
    }
  } catch {
    // ignore storage errors
  }
  return { order: DEFAULT_WIDGET_ORDER, hidden: [] };
}

export const CommandCenter: React.FC<CommandCenterProps> = ({
  onOpenAddModal,
  onOpenJsonImportModal,
}) => {
  const {
    t,
    language,
    projects,
    governmentTransactions,
    setActiveTab,
    setSelectedProject,
    seedAllOngoingProjectsFromBackup,
    currentUser,
    syncStatus,
    pendingSyncCount,
  } = useApp();

  const isRtl = language === 'ar';
  const ArrowIcon = isRtl ? ArrowLeft : ArrowRight;

  const [widgetPrefs, setWidgetPrefs] = useState<WidgetPrefs>(loadWidgetPrefs);
  const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [quickFilter, setQuickFilter] = useState('');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [activeFeedTab, setActiveFeedTab] = useState<'alerts' | 'activity'>('alerts');

  const persistWidgetPrefs = (next: WidgetPrefs) => {
    setWidgetPrefs(next);
    try {
      localStorage.setItem(WIDGET_PREFS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const toggleWidgetVisibility = (id: WidgetId) => {
    const hidden = widgetPrefs.hidden.includes(id)
      ? widgetPrefs.hidden.filter((x) => x !== id)
      : [...widgetPrefs.hidden, id];
    persistWidgetPrefs({ ...widgetPrefs, hidden });
  };

  const moveWidget = (id: WidgetId, dir: -1 | 1) => {
    const idx = widgetPrefs.order.indexOf(id);
    if (idx < 0) return;
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= widgetPrefs.order.length) return;
    const order = [...widgetPrefs.order];
    [order[idx], order[nextIdx]] = [order[nextIdx], order[idx]];
    persistWidgetPrefs({ ...widgetPrefs, order });
  };

  const scopedProjects = useMemo(() => {
    if (selectedBranch === 'all') return projects;
    return projects.filter((p) => (p.contractorBranch || '') === selectedBranch);
  }, [projects, selectedBranch]);

  const totalProjects = scopedProjects.length;
  const activeProjects = scopedProjects.filter((p) => p.status === 'under_construction').length;
  const completedProjects = scopedProjects.filter((p) => p.status === 'completed').length;
  const permittingProjects = scopedProjects.filter((p) => p.status === 'permitting').length;
  const suspendedProjects = scopedProjects.filter((p) => p.status === 'suspended').length;

  const totalBudget = scopedProjects.reduce((acc, p) => acc + (p.approvedBudget || 0), 0);
  const totalInvoiced = scopedProjects.reduce((acc, p) => acc + (p.invoicedAmount || 0), 0);
  const totalPaid = scopedProjects.reduce((acc, p) => acc + (p.paidAmount || 0), 0);
  const avgProgress =
    totalProjects > 0
      ? Math.round(scopedProjects.reduce((acc, p) => acc + (p.actualProgress || 0), 0) / totalProjects)
      : 0;

  const notifications = useMemo(
    () =>
      buildRealEngineeringNotifications({
        projects: scopedProjects,
        governmentTransactions,
        syncStatus,
        pendingSyncCount,
      }),
    [scopedProjects, governmentTransactions, syncStatus, pendingSyncCount]
  );

  // Top 3 projects only for a clean, uncluttered executive overview
  const displayedProjects = useMemo(() => {
    const q = quickFilter.trim();
    const list = q ? scopedProjects.filter((p) => projectMatchesSearch(p, q)) : scopedProjects;
    return list.slice(0, 3);
  }, [scopedProjects, quickFilter]);

  // Top 5 projects for vertical Financial Cashflow grouped column chart (Budget vs Paid IPCs)
  const cashflowProjects = useMemo(() => {
    return [...scopedProjects]
      .filter((p) => (p.approvedBudget || 0) > 0 || (p.paidAmount || 0) > 0)
      .sort((a, b) => (b.approvedBudget || 0) - (a.approvedBudget || 0))
      .slice(0, 5);
  }, [scopedProjects]);

  const maxCashflowValue = Math.max(
    1,
    ...cashflowProjects.map((p) => Math.max(p.approvedBudget || 0, p.paidAmount || 0))
  );

  const formatCompactAed = (value?: number) => {
    const num = value || 0;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `${Math.round(num / 1_000)}K`;
    return `${num}`;
  };

  const getPermitStatusMeta = (permitNumber?: string, permitExpiryDate?: string) => {
    if (!permitNumber) {
      return {
        label: isRtl ? 'قيد الإصدار' : 'Pending',
        className:
          'border-slate-300/80 bg-slate-100 text-slate-700 dark:border-[#2D4266] dark:bg-[#101C33] dark:text-[#CBD5E1]',
      };
    }
    if (permitExpiryDate) {
      const daysLeft = Math.ceil(
        (new Date(permitExpiryDate).getTime() - Date.now()) / (1000 * 60 * 60 * 24)
      );
      if (daysLeft < 0) {
        return {
          label: isRtl ? 'رخصة منتهية' : 'Expired',
          className:
            'border-rose-300 bg-rose-50 text-rose-700 dark:border-[#F43F5E]/45 dark:bg-[#F43F5E]/15 dark:text-[#FDA4AF]',
        };
      }
      if (daysLeft <= 45) {
        return {
          label: isRtl ? 'قاربت على الانتهاء' : 'Expiring Soon',
          className:
            'border-rose-300/80 bg-rose-50/80 text-rose-800 dark:border-[#FB7185]/40 dark:bg-[#F43F5E]/12 dark:text-[#FECDD3]',
        };
      }
    }
    return {
      label: isRtl ? 'رخصة سارية' : 'Active Permit',
      className:
        'border-cyan-300/80 bg-cyan-50 text-cyan-800 dark:border-[#22D3EE]/35 dark:bg-[#22D3EE]/12 dark:text-[#67E8F9]',
    };
  };

  // Recent attached files/drawings (trimmed to 3 for clean balance)
  const recentFiles = useMemo(() => {
    return scopedProjects
      .flatMap((p) =>
        (p.documents || []).map((doc) => ({
          project: p,
          doc,
        }))
      )
      .sort((a, b) => new Date(b.doc.uploadDate || 0).getTime() - new Date(a.doc.uploadDate || 0).getTime())
      .slice(0, 3);
  }, [scopedProjects]);

  // Real activity timeline derived from gov transactions & project updates
  const recentActivities = useMemo(() => {
    const govItems = governmentTransactions.map((tx) => ({
      id: `ACT-GOV-${tx.id}`,
      date: tx.lastUpdateDate || tx.submissionDate,
      title: tx.serviceName,
      subtitle: `${tx.projectCode} · ${tx.reviewEngineer}`,
      type: 'government' as const,
      targetTab: 'government' as const,
    }));

    const projItems = scopedProjects.slice(0, 5).map((p) => ({
      id: `ACT-PRJ-${p.id}`,
      date: (p.updatedAt || p.startDate || '').split('T')[0],
      title: isRtl ? p.name : p.nameEn || p.name,
      subtitle: `${p.code} · ${isRtl ? `نسبة الإنجاز ${p.actualProgress}%` : `Progress ${p.actualProgress}%`}`,
      type: 'project' as const,
      targetTab: 'projects' as const,
    }));

    return [...govItems, ...projItems]
      .sort((a, b) => new Date(b.date || 0).getTime() - new Date(a.date || 0).getTime())
      .slice(0, 3);
  }, [governmentTransactions, scopedProjects, isRtl]);

  const widgetLabels: Record<WidgetId, string> = {
    shortcutsBar: isRtl ? 'شريط الإجراءات السريعة' : 'Quick Actions Strip',
    charts: isRtl ? 'التدفقات المالية وتوزيع الحالات' : 'Financial Cashflow & Portfolio Mix',
    recentProjects: isRtl ? 'معدل التقدم الميداني (أهم 3 مشاريع)' : 'Top 3 Projects Progress',
    activityAlerts: isRtl ? 'التنبيهات وسجل النشاط (مدمجة بتبويبات)' : 'Alerts & Activity (Tabbed)',
    recentFiles: isRtl ? 'أحدث الملفات والمخططات' : 'Recent Files & Drawings',
  };

  const quickActions = [
    {
      tab: 'takeoff' as const,
      title: isRtl ? 'حصر الكميات PlanSwift' : 'PlanSwift Takeoff',
      icon: Calculator,
      iconBox:
        'bg-rose-500/12 border-rose-500/30 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:border-[#F43F5E]/40 dark:text-[#F43F5E]',
    },
    {
      tab: 'bim3d' as const,
      title: isRtl ? 'عارض BIM ثلاثي الأبعاد' : '3D BIM Viewer',
      icon: Box,
      iconBox:
        'bg-cyan-500/12 border-cyan-500/30 text-[#0891B2] dark:bg-[#22D3EE]/15 dark:border-[#22D3EE]/40 dark:text-[#22D3EE]',
    },
    {
      tab: 'gis' as const,
      title: isRtl ? 'مستكشف التوأم الرقمي وقطع الأراضي' : 'Digital Twin & Land Plot Explorer',
      icon: MapPin,
      iconBox:
        'bg-emerald-500/12 border-emerald-500/30 text-emerald-700 dark:bg-emerald-400/15 dark:border-emerald-400/35 dark:text-emerald-300',
    },
    {
      tab: 'reports' as const,
      title: isRtl ? 'المستندات والتقارير التنفيذية' : 'Documents & Reports',
      icon: FileText,
      iconBox:
        'bg-rose-500/12 border-rose-500/30 text-[#E11D48] dark:bg-[#F43F5E]/15 dark:border-[#F43F5E]/40 dark:text-[#FB7185]',
    },
  ];

  const renderWidget = (id: WidgetId) => {
    if (widgetPrefs.hidden.includes(id)) return null;

    switch (id) {
      case 'shortcutsBar':
        return (
          <div
            key={id}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
            aria-label={t.quickActions}
          >
            {quickActions.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.tab}
                  type="button"
                  onClick={() => setActiveTab(item.tab)}
                  className="group h-12 px-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-white hover:bg-rose-50/40 dark:bg-[#0A1324] dark:hover:bg-[#101C33] hover:border-[#F43F5E]/75 dark:hover:border-[#F43F5E]/80 hover:shadow-[0_0_20px_-5px_rgba(244,63,94,0.48)] flex items-center justify-between gap-2.5 transition-all duration-200 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105 ${item.iconBox}`}
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <span className="text-xs sm:text-[13px] font-bold text-slate-800 dark:text-slate-100 truncate">
                      {item.title}
                    </span>
                  </span>
                  <ArrowIcon
                    className={`w-4 h-4 shrink-0 text-slate-400 dark:text-[#CBD5E1] group-hover:text-[#E11D48] dark:group-hover:text-[#F43F5E] transition-all duration-200 ${
                      isRtl ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        );

      case 'charts':
        return (
          <div key={id} className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Compact Financial Cashflow Chart (Rose Red vs Turquoise vertical gradient columns) */}
            <Card className="lg:col-span-7 flex flex-col justify-between">
              <CardHeader
                title={
                  <span className="inline-flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
                    <span>{isRtl ? 'التدفقات المالية' : 'Financial Cashflow'}</span>
                  </span>
                }
                subtitle={
                  isRtl
                    ? 'الميزانيات المعتمدة مقابل المستخلصات المصروفة لأكبر المشاريع'
                    : 'Approved budgets vs. disbursed payment certificates'
                }
                action={
                  <Button
                    variant="ghost"
                    size="xs"
                    className="text-[#E11D48] dark:text-[#F43F5E] hover:bg-rose-50 dark:hover:bg-[#F43F5E]/10"
                    onClick={() => setActiveTab('financials')}
                    iconEnd={<ArrowIcon className="w-3.5 h-3.5" />}
                  >
                    {isRtl ? 'التفاصيل المالية' : 'Financials'}
                  </Button>
                }
              />

              {/* Summary Strip + Legend */}
              <div className="mt-3.5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="rounded-lg border border-rose-200/80 dark:border-[#F43F5E]/35 bg-rose-50/70 dark:bg-[#F43F5E]/10 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#BE123C] dark:text-[#FDA4AF]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-[#E11D48] to-[#F43F5E] shrink-0" />
                    <span className="truncate">{isRtl ? 'الميزانية المعتمدة' : 'Approved Budget'}</span>
                  </div>
                  <div className="font-mono font-bold tabular-nums text-sm text-slate-900 dark:text-white mt-0.5">
                    {formatCompactAed(totalBudget)}{' '}
                    <span className="text-[10px] font-sans font-normal text-slate-500 dark:text-[#CBD5E1]">
                      {isRtl ? 'د.إ' : 'AED'}
                    </span>
                  </div>
                </div>

                <div className="rounded-lg border border-cyan-200/80 dark:border-[#22D3EE]/35 bg-cyan-50/70 dark:bg-[#22D3EE]/10 px-3 py-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#0E7490] dark:text-[#67E8F9]">
                    <span className="w-2.5 h-2.5 rounded-xs bg-gradient-to-t from-[#0891B2] to-[#22D3EE] shrink-0" />
                    <span className="truncate">{isRtl ? 'المستخلصات المصروفة' : 'Paid IPCs'}</span>
                  </div>
                  <div className="font-mono font-bold tabular-nums text-sm text-slate-900 dark:text-white mt-0.5">
                    {formatCompactAed(totalPaid)}{' '}
                    <span className="text-[10px] font-sans font-normal text-slate-500 dark:text-[#CBD5E1]">
                      {isRtl ? 'د.إ' : 'AED'}
                    </span>
                  </div>
                </div>

                <div className="hidden sm:block rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] px-3 py-2">
                  <div className="text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1] truncate">
                    {isRtl ? 'نسبة الصرف' : 'Disbursement'}
                  </div>
                  <div className="font-mono font-bold tabular-nums text-sm text-[#0891B2] dark:text-[#22D3EE] mt-0.5">
                    {totalBudget > 0 ? Math.round((totalPaid / totalBudget) * 100) : 0}%
                  </div>
                </div>
              </div>

              {cashflowProjects.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 dark:text-[#CBD5E1]">
                  {isRtl
                    ? 'أضف مشاريع بميزانيات معتمدة لعرض الرسم البياني المالي.'
                    : 'Add projects with approved budgets to display the cashflow chart.'}
                </div>
              ) : (
                <div className="mt-4 relative pt-2">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-2 bottom-6 flex flex-col justify-between"
                  >
                    <div className="border-t border-dashed border-slate-200 dark:border-[#1E2E4A]" />
                    <div className="border-t border-dashed border-slate-200 dark:border-[#1E2E4A]" />
                    <div className="border-t border-dashed border-slate-200 dark:border-[#1E2E4A]" />
                    <div className="border-t border-slate-200 dark:border-[#2D4266]" />
                  </div>

                  <div className="relative flex items-end justify-around gap-2 sm:gap-4 h-36 sm:h-40 px-1">
                    {cashflowProjects.map((project) => {
                      const budgetHeight = Math.max(
                        10,
                        Math.round(((project.approvedBudget || 0) / maxCashflowValue) * 100)
                      );
                      const paidHeight = Math.max(
                        project.paidAmount ? 7 : 2,
                        Math.round(((project.paidAmount || 0) / maxCashflowValue) * 100)
                      );

                      return (
                        <button
                          key={project.id}
                          type="button"
                          onClick={() => {
                            setSelectedProject(project);
                            setActiveTab('financials');
                          }}
                          title={`${isRtl ? project.name : project.nameEn || project.name} — ${
                            isRtl ? 'المعتمد' : 'Budget'
                          }: ${formatCompactAed(project.approvedBudget)} | ${
                            isRtl ? 'المصروف' : 'Paid'
                          }: ${formatCompactAed(project.paidAmount)}`}
                          className="group flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5 cursor-pointer"
                        >
                          <div className="w-full flex-1 flex items-end justify-center gap-1.5 pt-1">
                            <div
                              className="w-3.5 sm:w-5 md:w-6 rounded-t-md bg-gradient-to-t from-[#BE123C] via-[#E11D48] to-[#F43F5E] transition-all duration-300 group-hover:brightness-110 shadow-[0_0_14px_-4px_rgba(244,63,94,0.5)]"
                              style={{ height: `${budgetHeight}%` }}
                            />
                            <div
                              className="w-3.5 sm:w-5 md:w-6 rounded-t-md bg-gradient-to-t from-[#0E7490] via-[#06B6D4] to-[#22D3EE] transition-all duration-300 group-hover:brightness-110 shadow-[0_0_14px_-4px_rgba(34,211,238,0.5)]"
                              style={{ height: `${paidHeight}%` }}
                            />
                          </div>
                          <span className="font-mono text-[10px] sm:text-[11px] font-semibold text-slate-600 dark:text-[#CBD5E1] group-hover:text-[#E11D48] dark:group-hover:text-[#22D3EE] truncate max-w-full">
                            {project.code}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </Card>

            {/* Portfolio Status Donut Breakdown */}
            <Card className="lg:col-span-5 flex flex-col justify-between">
              <CardHeader
                title={isRtl ? 'توزيع حالات المشاريع' : 'Portfolio Status Mix'}
                subtitle={isRtl ? 'التصنيف التنفيذي الفعلي للمحفظة' : 'Live portfolio distribution'}
              />

              <div className="my-4 flex items-center justify-center">
                {(() => {
                  const total = Math.max(1, totalProjects);
                  const r = 46;
                  const circ = 2 * Math.PI * r;
                  const segments = [
                    { label: t.statusUnderConstruction, count: activeProjects, color: '#22D3EE' },
                    { label: t.statusCompleted, count: completedProjects, color: '#10B981' },
                    { label: t.statusPermitting, count: permittingProjects, color: '#F43F5E' },
                    { label: t.statusSuspended, count: suspendedProjects, color: '#64748B' },
                  ];
                  let offset = 0;

                  return (
                    <div className="flex flex-col sm:flex-row items-center gap-5 w-full justify-center">
                      <svg viewBox="0 0 120 120" className="w-28 h-28 sm:w-32 sm:h-32 shrink-0">
                        <circle
                          cx="60"
                          cy="60"
                          r={r}
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="14"
                          className="text-slate-100 dark:text-[#101C33]"
                        />
                        {totalProjects > 0 &&
                          segments.map((seg) => {
                            const len = (seg.count / total) * circ;
                            const el = (
                              <circle
                                key={seg.label}
                                cx="60"
                                cy="60"
                                r={r}
                                fill="none"
                                stroke={seg.color}
                                strokeWidth="14"
                                strokeDasharray={`${len} ${circ - len}`}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 60 60)"
                              />
                            );
                            offset += len;
                            return el;
                          })}
                        <text
                          x="60"
                          y="58"
                          textAnchor="middle"
                          className="fill-slate-900 dark:fill-white font-mono text-xl font-bold"
                        >
                          {totalProjects}
                        </text>
                        <text
                          x="60"
                          y="73"
                          textAnchor="middle"
                          className="fill-slate-500 dark:fill-[#CBD5E1] text-[9px] font-semibold"
                        >
                          {isRtl ? 'مشروع' : 'Projects'}
                        </text>
                      </svg>

                      <div className="space-y-2 w-full">
                        {segments.map((seg) => (
                          <div key={seg.label} className="flex items-center justify-between text-xs">
                            <span className="flex items-center gap-2 text-slate-700 dark:text-[#CBD5E1]">
                              <span
                                className="w-2.5 h-2.5 rounded-xs shrink-0"
                                style={{ backgroundColor: seg.color }}
                              />
                              <span className="truncate">{seg.label}</span>
                            </span>
                            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                              {seg.count}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-[#1E2E4A] flex items-center justify-between text-xs text-slate-600 dark:text-[#CBD5E1]">
                <span>{t.kpiAvgProgress}</span>
                <span className="font-mono font-bold tabular-nums text-[#E11D48] dark:text-[#22D3EE]">
                  {avgProgress}%
                </span>
              </div>
            </Card>
          </div>
        );

      case 'recentProjects':
        return (
          <Card key={id}>
            <CardHeader
              title={t.projectCompletionOverview}
              subtitle={
                isRtl
                  ? 'أبرز 3 مشاريع قيد المتابعة مع نسب الإنجاز الميداني وقيمة العقود'
                  : 'Top 3 active projects with progress, contract value, and permit status'
              }
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute top-2.5 start-2.5" />
                    <input
                      type="text"
                      value={quickFilter}
                      onChange={(e) => setQuickFilter(e.target.value)}
                      placeholder={isRtl ? 'تصفية سريعة...' : 'Quick filter...'}
                      className="h-8 w-36 sm:w-44 rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] ps-8 pe-2.5 text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:border-[#F43F5E]"
                    />
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setActiveTab('projects')}
                    iconEnd={<ArrowIcon className="w-3.5 h-3.5" />}
                    className="hover:border-[#F43F5E]/60 hover:text-[#E11D48] dark:hover:border-[#F43F5E]/60 dark:hover:text-[#F43F5E]"
                  >
                    {isRtl ? `عرض الكل (${scopedProjects.length})` : `View All (${scopedProjects.length})`}
                  </Button>
                </div>
              }
            />

            <div className="mt-3">
              {projects.length === 0 ? (
                <EmptyState
                  icon={<Building2 className="w-6 h-6" />}
                  title={t.noProjectsYet}
                  description={t.noProjectsDesc}
                  action={
                    <>
                      <Button variant="gold" size="sm" onClick={onOpenAddModal} icon={<Plus className="w-3.5 h-3.5" />}>
                        {t.addFirstProject}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        loading={isSeeding}
                        onClick={async () => {
                          setIsSeeding(true);
                          await seedAllOngoingProjectsFromBackup();
                          setIsSeeding(false);
                        }}
                      >
                        {isRtl ? 'مزامنة سجل الـ 70 مشروعاً' : 'Sync 70 Projects'}
                      </Button>
                    </>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                  {displayedProjects.map((project) => {
                    const permitMeta = getPermitStatusMeta(project.permitNumber, project.permitExpiryDate);
                    const isComplete = (project.actualProgress || 0) >= 100;
                    const clampedProgress = Math.max(0, Math.min(100, project.actualProgress || 0));

                    return (
                      <div
                        key={project.id}
                        className="py-3.5 px-2.5 -mx-1 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-3 hover:bg-slate-50/90 dark:hover:bg-[#101C33]/75 transition-colors"
                      >
                        {/* Project Identity & High-Contrast Secondary Metadata */}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 text-[13px] sm:text-sm">
                            <span className="font-mono font-bold text-[#E11D48] dark:text-[#F43F5E] shrink-0">
                              {project.code}
                            </span>
                            <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                              ·
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedProject(project);
                                setActiveTab('projects');
                              }}
                              className="font-bold text-slate-900 dark:text-white hover:text-[#E11D48] dark:hover:text-[#22D3EE] hover:underline truncate cursor-pointer text-start transition-colors"
                            >
                              {isRtl ? project.name : project.nameEn || project.name}
                            </button>
                          </div>
                          <div className="text-xs sm:text-[13px] text-slate-600 dark:text-[#CBD5E1] mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5">
                            <span>{project.ownerName || (isRtl ? 'المالك غير محدد' : 'Owner TBD')}</span>
                            {project.gisData?.sectorName && (
                              <>
                                <span aria-hidden="true" className="text-slate-300 dark:text-[#2D4266]">
                                  ·
                                </span>
                                <span>{project.gisData.sectorName}</span>
                              </>
                            )}
                            {project.gisData?.plotNumber && (
                              <>
                                <span aria-hidden="true" className="text-slate-300 dark:text-[#2D4266]">
                                  ·
                                </span>
                                <span className="font-mono text-slate-700 dark:text-[#E2E8F0]">
                                  #{project.gisData.plotNumber}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {/* Middle Compact Summary: Contract Value & Permit Status */}
                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] text-xs">
                            <Wallet className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#F43F5E] shrink-0" />
                            <span className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                              {formatCompactAed(project.approvedBudget)}{' '}
                              <span className="text-[10px] font-sans font-semibold text-slate-500 dark:text-[#CBD5E1]">
                                {isRtl ? 'د.إ' : 'AED'}
                              </span>
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap ${permitMeta.className}`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                            <span>{permitMeta.label}</span>
                          </span>
                        </div>

                        {/* Right Zone: 8px Progress Bar (Turquoise -> Rose Red at 100%) + Quick Icons */}
                        <div className="flex items-center justify-between lg:justify-end gap-3 shrink-0">
                          <div className="flex-1 sm:flex-none sm:w-44">
                            <div className="flex items-center justify-between text-xs mb-1">
                              <span className="text-slate-600 dark:text-[#CBD5E1] font-medium">
                                {t.actualProgress}
                              </span>
                              <span
                                className={`font-mono font-bold tabular-nums ${
                                  isComplete
                                    ? 'text-[#E11D48] dark:text-[#F43F5E]'
                                    : 'text-[#0891B2] dark:text-[#22D3EE]'
                                }`}
                              >
                                {clampedProgress}%
                              </span>
                            </div>
                            <div className="h-2 rounded-full bg-slate-200 dark:bg-[#14223D] overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-300 ${
                                  isComplete
                                    ? 'bg-gradient-to-l from-[#F43F5E] to-[#E11D48] shadow-[0_0_10px_rgba(244,63,94,0.5)]'
                                    : 'bg-gradient-to-l from-[#22D3EE] to-[#06B6D4] shadow-[0_0_10px_rgba(34,211,238,0.4)]'
                                }`}
                                style={{ width: `${clampedProgress}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              variant="ghost"
                              size="xs"
                              title={t.tabBim3D}
                              className="dark:hover:bg-[#14223D] text-[#0891B2] dark:text-[#22D3EE]"
                              onClick={() => {
                                setSelectedProject(project);
                                setActiveTab('bim3d');
                              }}
                              icon={<Box className="w-3.5 h-3.5" />}
                            />
                            <Button
                              variant="ghost"
                              size="xs"
                              title={t.tabGis}
                              className="dark:hover:bg-[#14223D] text-[#E11D48] dark:text-[#F43F5E]"
                              onClick={() => {
                                setSelectedProject(project);
                                setActiveTab('gis');
                              }}
                              icon={<MapPin className="w-3.5 h-3.5" />}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        );

      case 'activityAlerts':
        return (
          <Card key={id}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-[#1E2E4A]">
              {/* Tab Switcher */}
              <div
                role="tablist"
                aria-label={isRtl ? 'التنبيهات وسجل النشاط' : 'Alerts and Activity'}
                className="inline-flex items-center p-1 rounded-xl bg-slate-100 dark:bg-[#040914] border border-slate-200 dark:border-[#1E2E4A] gap-1 self-start"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFeedTab === 'alerts'}
                  onClick={() => setActiveFeedTab('alerts')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                    activeFeedTab === 'alerts'
                      ? 'bg-gradient-to-l from-[#F43F5E] to-[#E11D48] text-white shadow-[0_0_12px_-3px_rgba(244,63,94,0.45)]'
                      : 'text-slate-600 dark:text-[#CBD5E1] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'التنبيهات والإشعارات الهندسية' : 'Engineering Alerts'}</span>
                  <span
                    className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-md ${
                      activeFeedTab === 'alerts'
                        ? 'bg-white/20 text-white'
                        : 'bg-slate-200 dark:bg-[#101C33] text-slate-700 dark:text-[#CBD5E1]'
                    }`}
                  >
                    {notifications.length}
                  </span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeFeedTab === 'activity'}
                  onClick={() => setActiveFeedTab('activity')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer ${
                    activeFeedTab === 'activity'
                      ? 'bg-gradient-to-l from-[#06B6D4] to-[#0891B2] text-white shadow-[0_0_12px_-3px_rgba(34,211,238,0.45)]'
                      : 'text-slate-600 dark:text-[#CBD5E1] hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isRtl ? 'سجل النشاط الميداني والمالي' : 'Field & Financial Activity'}</span>
                </button>
              </div>

              <Button
                variant="ghost"
                size="xs"
                onClick={() =>
                  setActiveTab(activeFeedTab === 'alerts' ? 'notifications' : 'government')
                }
                iconEnd={<ArrowIcon className="w-3.5 h-3.5" />}
                className="self-start sm:self-auto text-[#E11D48] dark:text-[#F43F5E]"
              >
                {activeFeedTab === 'alerts'
                  ? isRtl
                    ? 'مركز التنبيهات'
                    : 'All Alerts'
                  : isRtl
                  ? 'المعاملات الكاملة'
                  : 'All Transactions'}
              </Button>
            </div>

            {activeFeedTab === 'alerts' ? (
              <div className="mt-3 space-y-2">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 dark:text-[#CBD5E1] flex flex-col items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                    <span>{t.notificationsEmpty}</span>
                  </div>
                ) : (
                  notifications.slice(0, 3).map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        if (n.projectId) {
                          const prj = projects.find((p) => p.id === n.projectId);
                          if (prj) setSelectedProject(prj);
                        }
                        setActiveTab(n.targetTab);
                      }}
                      className="w-full p-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] hover:border-[#F43F5E]/60 bg-slate-50/70 dark:bg-[#040914] dark:hover:bg-[#101C33] text-start flex items-start justify-between gap-3 transition-colors cursor-pointer"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <AlertTriangle
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            n.severity === 'danger'
                              ? 'text-[#E11D48] dark:text-[#F43F5E]'
                              : 'text-[#0891B2] dark:text-[#22D3EE]'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-white truncate">
                            {isRtl ? n.titleAr : n.titleEn}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-[#CBD5E1] line-clamp-1 mt-0.5">
                            {isRtl ? n.descriptionAr : n.descriptionEn}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8] shrink-0">
                        {n.timestamp}
                      </span>
                    </button>
                  ))
                )}
              </div>
            ) : (
              <div className="mt-3 divide-y divide-slate-100 dark:divide-[#1E2E4A]">
                {recentActivities.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-500 dark:text-[#CBD5E1]">
                    {isRtl ? 'لا توجد أنشطة حديثة بعد.' : 'No recent activity yet.'}
                  </div>
                ) : (
                  recentActivities.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => setActiveTab(act.targetTab)}
                      className="w-full py-2.5 px-2 flex items-center justify-between gap-3 text-start hover:bg-slate-50 dark:hover:bg-[#101C33] rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Clock className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {act.title}
                          </div>
                          <div className="text-xs text-slate-600 dark:text-[#CBD5E1] truncate">
                            {act.subtitle}
                          </div>
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8] shrink-0">
                        {act.date}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </Card>
        );

      case 'recentFiles':
        return (
          <Card key={id}>
            <CardHeader
              title={t.recentDocuments}
              subtitle={
                isRtl
                  ? 'أحدث 3 مخططات ورخص مرفقة بالمشاريع'
                  : 'Latest 3 drawings, permits, and contracts'
              }
              action={
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setActiveTab('documents')}
                  icon={<FolderOpen className="w-3.5 h-3.5" />}
                >
                  {t.tabDocuments}
                </Button>
              }
            />
            {recentFiles.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500 dark:text-[#CBD5E1]">
                {isRtl
                  ? 'لا توجد ملفات أو مخططات مرفقة بعد. يمكنك إرفاق ملفات PDF أو DXF أو IFC من شاشة المشاريع أو مركز الوثائق.'
                  : 'No attached files yet. Upload engineering drawings or permits from Projects or Documents Hub.'}
              </div>
            ) : (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
                {recentFiles.map(({ project, doc }) => (
                  <button
                    key={doc.id}
                    type="button"
                    onClick={() => {
                      setSelectedProject(project);
                      setActiveTab('documents');
                    }}
                    className="p-3 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50/70 dark:bg-[#040914] hover:border-[#F43F5E]/60 hover:bg-white dark:hover:bg-[#101C33] text-start transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <FileText className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E] shrink-0 mt-0.5" />
                      <span className="font-mono text-[11px] text-slate-500 dark:text-[#94A3B8]">
                        {doc.uploadDate}
                      </span>
                    </div>
                    <div className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white truncate mt-2">
                      {doc.title}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-[#CBD5E1] truncate mt-0.5">
                      {project.code} · {doc.fileName}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        );
    }
  };

  return (
    <div className="space-y-4">
      {/* Compact Executive Top Bar (Half-height so KPI cards sit immediately above the fold) */}
      <div className="relative overflow-hidden rounded-2xl bg-[#0B1628] dark:bg-[#040914] text-white border border-slate-700/80 dark:border-[#1E2E4A] px-4 py-3.5 sm:px-5 sm:py-4 shadow-md dark:shadow-[0_10px_30px_-14px_rgba(4,9,20,0.85)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -end-10 w-52 h-52 rounded-full bg-[#F43F5E]/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -start-10 w-52 h-52 rounded-full bg-[#22D3EE]/12 blur-3xl"
        />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block shrink-0">
              <MetallicLogo size="sm" showSubtitle={false} collapsed={true} />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-white truncate">
                {t.welcomeBack}{' '}
                {isRtl
                  ? currentUser?.name || COMPANY_PROFILE.platformNameAr
                  : currentUser?.nameEn || COMPANY_PROFILE.platformNameEn}
              </h1>
              <p className="text-[11px] sm:text-xs text-[#CBD5E1] truncate">
                {isRtl
                  ? 'مركز القيادة الهندسي التنفيذي · لوحة متابعة المشاريع والمالية'
                  : 'Executive Engineering Command Center · Portfolio & Cashflow'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="gold"
              size="sm"
              className="!bg-gradient-to-l !from-[#F43F5E] !to-[#E11D48] hover:!from-[#FB7185] hover:!to-[#F43F5E] !text-white font-bold shadow-[0_0_18px_-5px_rgba(244,63,94,0.55)]"
              icon={<Plus className="w-4 h-4" />}
              onClick={onOpenAddModal}
            >
              {t.addNewProject}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              className="!bg-white/10 hover:!bg-white/20 !text-slate-100 !border-white/20"
              icon={<FileCode className="w-3.5 h-3.5" />}
              onClick={onOpenJsonImportModal}
            >
              {t.importJsonBtn}
            </Button>
            <button
              type="button"
              onClick={() => setIsCustomizeOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 border border-white/35 bg-white/10 text-slate-50 hover:bg-white/20 hover:border-white/60 hover:text-white transition-colors duration-150 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
              <span>{t.customizeDashboard}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Slim Contractor Branch Scope Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="text-xs font-bold text-slate-700 dark:text-[#CBD5E1] flex items-center gap-2">
          <Building2 className="w-3.5 h-3.5 text-[#E11D48] dark:text-[#F43F5E]" />
          <span>{isRtl ? 'الشركة المنفذة:' : 'Contractor Company:'}</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { value: 'all', label: isRtl ? `الكل (${projects.length})` : `All (${projects.length})` },
            {
              value: WAHA_CONTRACTOR_BRANCH,
              label: `${WAHA_CONTRACTOR_BRANCH} (${projects.filter((p) => p.contractorBranch === WAHA_CONTRACTOR_BRANCH).length})`,
            },
            {
              value: BENAA_CONTRACTOR_BRANCH,
              label: `${BENAA_CONTRACTOR_BRANCH} (${projects.filter((p) => p.contractorBranch === BENAA_CONTRACTOR_BRANCH).length})`,
            },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selectedBranch === opt.value}
              onClick={() => setSelectedBranch(opt.value)}
              className={`h-7 px-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                selectedBranch === opt.value
                  ? 'bg-gradient-to-l from-[#F43F5E] to-[#E11D48] text-white border-[#F43F5E] shadow-[0_0_12px_-4px_rgba(244,63,94,0.45)]'
                  : 'bg-white dark:bg-[#0A1324] text-slate-700 dark:text-[#CBD5E1] border-slate-200 dark:border-[#1E2E4A] hover:border-[#F43F5E]/60'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Executive KPI Strip (Immediately Visible Above the Fold) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card padding="sm" className="hover:border-[#F43F5E]/45 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#CBD5E1]">
            <span className="font-semibold">{t.kpiTotalProjects}</span>
            <span className="w-8 h-8 rounded-lg bg-rose-500/12 border border-rose-500/25 dark:bg-[#F43F5E]/15 dark:border-[#F43F5E]/35 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {totalProjects}
            </span>
            <span className="text-xs text-[#0891B2] dark:text-[#22D3EE] font-semibold">
              {activeProjects} {isRtl ? 'نشط' : 'active'}
            </span>
          </div>
        </Card>

        <Card padding="sm" className="hover:border-[#22D3EE]/45 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#CBD5E1]">
            <span className="font-semibold">{t.kpiTotalBudget}</span>
            <span className="w-8 h-8 rounded-lg bg-cyan-500/12 border border-cyan-500/25 dark:bg-[#22D3EE]/15 dark:border-[#22D3EE]/35 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-[#0891B2] dark:text-[#22D3EE]" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {(totalBudget / 1_000_000).toFixed(2)}M
            </span>
            <span className="text-xs text-slate-500 dark:text-[#CBD5E1]">
              {isRtl ? 'د.إ معتمد' : 'AED'}
            </span>
          </div>
        </Card>

        <Card padding="sm" className="hover:border-[#22D3EE]/45 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#CBD5E1]">
            <span className="font-semibold">{t.kpiTotalInvoiced}</span>
            <span className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/25 dark:bg-emerald-400/15 dark:border-emerald-400/30 flex items-center justify-center">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
              {(totalInvoiced / 1_000_000).toFixed(2)}M
            </span>
            <span className="text-xs text-slate-600 dark:text-[#CBD5E1] font-mono tabular-nums">
              {isRtl
                ? `مدفوع ${(totalPaid / 1_000_000).toFixed(2)}M`
                : `Paid ${(totalPaid / 1_000_000).toFixed(2)}M`}
            </span>
          </div>
        </Card>

        <Card padding="sm" className="hover:border-[#F43F5E]/45 transition-colors">
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-[#CBD5E1]">
            <span className="font-semibold">{t.kpiActiveProjects}</span>
            <span className="w-8 h-8 rounded-lg bg-rose-500/12 border border-rose-500/25 dark:bg-[#F43F5E]/15 dark:border-[#F43F5E]/35 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 text-[#E11D48] dark:text-[#F43F5E]" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between gap-2">
            <span className="text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {activeProjects}
            </span>
            <span className="text-xs text-slate-600 dark:text-[#CBD5E1]">
              {notifications.length} {isRtl ? 'تنبيه مفتوح' : 'alerts'}
            </span>
          </div>
        </Card>
      </div>

      {/* Customizable Ordered Widgets */}
      <div className="space-y-4">{widgetPrefs.order.map((id) => renderWidget(id))}</div>

      {/* Layout Customization Drawer */}
      <Drawer
        isOpen={isCustomizeOpen}
        onClose={() => setIsCustomizeOpen(false)}
        title={t.customizeDashboard}
        subtitle={
          isRtl
            ? 'ترتيب وإظهار أقسام مركز القيادة حسب أولوياتك'
            : 'Reorder and toggle Command Center sections'
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-3">
          {widgetPrefs.order.map((id, index) => {
            const isHidden = widgetPrefs.hidden.includes(id);
            return (
              <div
                key={id}
                className="p-3.5 rounded-xl border border-slate-200 dark:border-[#1E2E4A] bg-slate-50 dark:bg-[#040914] flex items-center justify-between gap-3"
              >
                <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer flex-1">
                  <input
                    type="checkbox"
                    checked={!isHidden}
                    onChange={() => toggleWidgetVisibility(id)}
                    className="rounded border-slate-300 text-[#E11D48] focus:ring-[#F43F5E]"
                  />
                  <span>{widgetLabels[id]}</span>
                </label>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveWidget(id, -1)}
                    aria-label="Move up"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-[#2D4266] text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === widgetPrefs.order.length - 1}
                    onClick={() => moveWidget(id, 1)}
                    aria-label="Move down"
                    className="p-1.5 rounded-md border border-slate-200 dark:border-[#2D4266] text-slate-600 dark:text-slate-300 disabled:opacity-35 cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}

          <div className="pt-3 flex items-center justify-between">
            <Button
              variant="outline"
              size="sm"
              onClick={() => persistWidgetPrefs({ order: DEFAULT_WIDGET_ORDER, hidden: [] })}
            >
              {isRtl ? 'إعادة الترتيب الافتراضي' : 'Reset Default'}
            </Button>
            <Button variant="gold" size="sm" onClick={() => setIsCustomizeOpen(false)}>
              {isRtl ? 'حفظ وإغلاق' : 'Done'}
            </Button>
          </div>
        </div>
      </Drawer>
    </div>
  );
};
