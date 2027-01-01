import type { GovernmentAuthority, GovernmentTransaction } from '../types';

export interface PermitChecklistStageTemplate {
  key: string;
  titleAr: string;
  titleEn: string;
  authority: GovernmentAuthority;
  targetSlaDays: number;
}

export interface PermitChecklistItemState {
  key: string;
  completed: boolean;
  completedAt?: string;
  notes?: string;
}

export interface PermitChecklistEntry extends PermitChecklistStageTemplate {
  completed: boolean;
  completedAt?: string;
  notes?: string;
}

export const SHARJAH_PERMIT_CHECKLIST_TEMPLATES: PermitChecklistStageTemplate[] = [
  {
    key: 'sdtps_plot_plan',
    titleAr: 'خريطة الأرض المعتمدة وتحديد الارتدادات',
    titleEn: 'Approved Plot Plan & Setbacks (SDTPS)',
    authority: 'planning_survey',
    targetSlaDays: 7,
  },
  {
    key: 'soil_survey_report',
    titleAr: 'فحص التربة والرفع المساحي للموقع',
    titleEn: 'Soil Investigation & Site Survey',
    authority: 'planning_survey',
    targetSlaDays: 10,
  },
  {
    key: 'preliminary_arch_approval',
    titleAr: 'الاعتماد المبدئي للمخططات المعمارية',
    titleEn: 'Preliminary Architectural Approval',
    authority: 'sharjah_municipality',
    targetSlaDays: 12,
  },
  {
    key: 'sewa_utility_noc',
    titleAr: 'شهادة عدم ممانعة هيئة الكهرباء والمياه (SEWA)',
    titleEn: 'SEWA Electricity & Water NOC',
    authority: 'sewa',
    targetSlaDays: 12,
  },
  {
    key: 'civil_defense_noc',
    titleAr: 'اعتماد الدفاع المدني (منصة حصنتك)',
    titleEn: 'Civil Defense / Hassantuk Plans NOC',
    authority: 'civil_defense',
    targetSlaDays: 10,
  },
  {
    key: 'building_permit_issuance',
    titleAr: 'إصدار رخصة البناء النهائية',
    titleEn: 'Final Building Permit Issuance',
    authority: 'sharjah_municipality',
    targetSlaDays: 15,
  },
  {
    key: 'concrete_inspection',
    titleAr: 'فحص الحديد وإجازة صب الخرسانة',
    titleEn: 'Rebar & Concrete Casting Inspection',
    authority: 'municipalities_affairs',
    targetSlaDays: 5,
  },
];

export const AUTHORITY_SLA_DAYS: Record<GovernmentAuthority, number> = {
  municipalities_affairs: 15,
  sharjah_municipality: 15,
  planning_survey: 10,
  sewa: 12,
  civil_defense: 10,
  sharjah_housing: 20,
  szhp: 20,
};

const STORAGE_KEY_CHECKLIST = 'bunyan_permit_checklist_v1';

function readAllChecklists(): Record<string, PermitChecklistItemState[]> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_CHECKLIST);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function getPermitChecklistForProject(projectId: string): PermitChecklistEntry[] {
  const all = readAllChecklists();
  const saved = all[projectId] || [];
  const savedMap = new Map(saved.map((item) => [item.key, item]));

  return SHARJAH_PERMIT_CHECKLIST_TEMPLATES.map((tpl) => {
    const match = savedMap.get(tpl.key);
    return {
      ...tpl,
      completed: Boolean(match?.completed),
      completedAt: match?.completedAt,
      notes: match?.notes,
    };
  });
}

export function togglePermitChecklistItem(
  projectId: string,
  stageKey: string
): PermitChecklistEntry[] {
  const all = readAllChecklists();
  const current = all[projectId] || [];
  const existing = current.find((item) => item.key === stageKey);
  const nextCompleted = !existing?.completed;
  const nextItem: PermitChecklistItemState = {
    key: stageKey,
    completed: nextCompleted,
    completedAt: nextCompleted ? new Date().toISOString().split('T')[0] : undefined,
    notes: existing?.notes,
  };

  all[projectId] = existing
    ? current.map((item) => (item.key === stageKey ? nextItem : item))
    : [...current, nextItem];

  try {
    localStorage.setItem(STORAGE_KEY_CHECKLIST, JSON.stringify(all));
  } catch {
    // ignore quota errors
  }
  return getPermitChecklistForProject(projectId);
}

export interface TransactionSlaInfo {
  elapsedDays: number;
  targetDays: number;
  remainingDays: number;
  status: 'approved' | 'on_track' | 'due_soon' | 'overdue';
}

export function computeTransactionSla(tx: GovernmentTransaction): TransactionSlaInfo {
  const targetDays = AUTHORITY_SLA_DAYS[tx.authority] || 15;
  const submittedMs = Date.parse(tx.submissionDate || '');
  const nowMs = Date.now();
  const elapsedDays = Number.isFinite(submittedMs)
    ? Math.max(0, Math.floor((nowMs - submittedMs) / (1000 * 60 * 60 * 24)))
    : 0;
  const remainingDays = targetDays - elapsedDays;

  if (tx.status === 'approved') {
    return { elapsedDays, targetDays, remainingDays, status: 'approved' };
  }
  if (remainingDays < 0) {
    return { elapsedDays, targetDays, remainingDays, status: 'overdue' };
  }
  if (remainingDays <= 3) {
    return { elapsedDays, targetDays, remainingDays, status: 'due_soon' };
  }
  return { elapsedDays, targetDays, remainingDays, status: 'on_track' };
}
