import React, { useState, useEffect } from 'react';
import { useApp, ActiveModuleTab } from '../../context/AppContext';
import { MetallicLogo } from './MetallicLogo';
import { LogoutButton } from '../auth/LogoutButton';
import {
  LayoutDashboard,
  Building2,
  FolderOpen,
  Calculator,
  Box,
  MapPin,
  Landmark,
  Wallet,
  FileText,
  Bell,
  DatabaseBackup,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  X,
  RefreshCw,
  CloudOff,
} from 'lucide-react';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenBackupModal: () => void;
  notificationCount: number;
}

interface NavGroupConfig {
  id: string;
  label: string;
  items: {
    id: ActiveModuleTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenBackupModal,
  notificationCount,
}) => {
  const {
    t,
    language,
    activeTab,
    setActiveTab,
    projects,
    governmentTransactions,
    syncStatus,
    pendingSyncCount,
    flushSyncOutbox,
    currentUser,
    isCloudAuthenticated,
  } = useApp();

  const isRtl = language === 'ar';
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const userRole = currentUser?.role || 'admin';
  const roleLabel =
    userRole === 'admin'
      ? isRtl ? 'مدير النظام' : 'Admin'
      : userRole === 'engineer'
      ? isRtl ? 'مهندس' : 'Engineer'
      : isRtl ? 'محاسب' : 'Accountant';

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const totalDocuments = projects.reduce((acc, p) => acc + (p.documents?.length || 0), 0);

  const roleHiddenTabs: Record<string, ActiveModuleTab[]> = {
    admin: [],
    engineer: ['financials'],
    accountant: ['bim3d', 'government'],
  };
  const hiddenSet = new Set(roleHiddenTabs[userRole] || []);

  const allNavGroups: NavGroupConfig[] = [
    {
      id: 'executive',
      label: t.navGroupExecutive,
      items: [
        { id: 'dashboard', label: t.tabDashboard, icon: LayoutDashboard },
        { id: 'projects', label: t.tabProjects, icon: Building2, count: projects.length },
        { id: 'documents', label: t.tabDocuments, icon: FolderOpen, count: totalDocuments },
      ],
    },
    {
      id: 'engineering',
      label: t.navGroupEngineering,
      items: [{ id: 'takeoff', label: t.tabTakeoff, icon: Calculator }],
    },
    {
      id: 'spatial',
      label: t.navGroupSpatial,
      items: [
        { id: 'bim3d', label: t.tabBim3D, icon: Box },
        { id: 'gis', label: t.tabGis, icon: MapPin },
      ],
    },
    {
      id: 'governance',
      label: t.navGroupGovernance,
      items: [
        { id: 'government', label: t.tabGovernment, icon: Landmark, count: governmentTransactions.length },
        { id: 'financials', label: t.tabFinancials, icon: Wallet },
        { id: 'reports', label: t.tabReports, icon: FileText },
      ],
    },
    {
      id: 'system',
      label: t.navGroupSystem,
      items: [
        {
          id: 'notifications',
          label: t.tabNotifications,
          icon: Bell,
          count: notificationCount > 0 ? notificationCount : undefined,
        },
      ],
    },
  ];

  const navGroups: NavGroupConfig[] = allNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !hiddenSet.has(item.id)),
    }))
    .filter((group) => group.items.length > 0);

  const handleSelectTab = (tab: ActiveModuleTab) => {
    setActiveTab(tab);
    onCloseMobile();
  };

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  const renderNavContent = (isMobileDrawer: boolean) => {
    const isCollapsed = isMobileDrawer ? false : collapsed;

    return (
      <div className="flex flex-col h-full bg-white dark:bg-[#060C1A] border-e border-slate-200 dark:border-[#1E2E4A] select-none">
        {/* Brand Top Zone */}
        <div
          className={`h-16 flex items-center border-b border-slate-200 dark:border-[#1E2E4A] shrink-0 ${
            isCollapsed ? 'px-1.5 gap-1 justify-center' : 'px-4 justify-between'
          }`}
        >
          <MetallicLogo size="sm" showSubtitle={!isCollapsed} collapsed={isCollapsed} />
          {isMobileDrawer ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close menu"
              className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-[#1B263B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              title={isCollapsed ? t.sidebarExpand : t.sidebarCollapse}
              aria-label={isCollapsed ? t.sidebarExpand : t.sidebarCollapse}
              className="hidden lg:flex w-7 h-7 rounded-md items-center justify-center text-slate-500 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-[#1B263B] transition-colors cursor-pointer"
            >
              {isCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Main Navigation">
          {navGroups.map((group) => {
            const isGroupCollapsed = collapsedGroups[group.id] && !isCollapsed;

            return (
              <div key={group.id} className="space-y-1">
                {!isCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.id)}
                    className="w-full flex items-center justify-between px-2.5 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                  >
                    <span className="truncate">{group.label}</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform duration-150 ${
                        isGroupCollapsed ? '-rotate-90 rtl:rotate-90' : ''
                      }`}
                    />
                  </button>
                )}

                {!isGroupCollapsed && (
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleSelectTab(item.id)}
                          title={isCollapsed ? item.label : undefined}
                          className={`relative w-full flex items-center ${
                            isCollapsed ? 'justify-center px-2' : 'justify-between px-3'
                          } py-2.5 rounded-xl text-[13px] font-medium border transition-all duration-200 cursor-pointer ${
                            isActive
                              ? 'bg-[#0B1628] text-white border-[#F43F5E]/45 shadow-[0_0_18px_-4px_rgba(244,63,94,0.48)] dark:bg-gradient-to-l dark:from-[#F43F5E]/20 dark:via-[#E11D48]/10 dark:to-[#22D3EE]/5 dark:border-[#F43F5E]/50 dark:text-white font-semibold'
                              : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-[#CBD5E1] dark:hover:bg-[#101C33] dark:hover:text-white dark:hover:border-[#1E2E4A]'
                          }`}
                        >
                          {isActive && !isCollapsed && (
                            <span
                              aria-hidden="true"
                              className="absolute start-0 top-2 bottom-2 w-1 rounded-full bg-gradient-to-b from-[#FB7185] via-[#F43F5E] to-[#E11D48] shadow-[0_0_10px_#F43F5E]"
                            />
                          )}
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon
                              className={`w-[17px] h-[17px] shrink-0 transition-colors ${
                                isActive
                                  ? 'text-[#F43F5E] drop-shadow-[0_0_6px_rgba(244,63,94,0.55)]'
                                  : 'text-slate-400 dark:text-[#94A3B8]'
                              }`}
                            />
                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!isCollapsed && typeof item.count === 'number' && (
                            <span
                              className={`font-mono text-[11px] tabular-nums shrink-0 px-1.5 py-0.5 rounded-md ${
                                isActive
                                  ? 'bg-[#F43F5E]/20 text-[#FDA4AF]'
                                  : 'text-slate-500 dark:text-[#94A3B8]'
                              }`}
                            >
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom Utility: Role Badge, Sync & Backup */}
        <div className="p-3 border-t border-slate-200 dark:border-[#1E2B45] space-y-1.5 shrink-0">
          {!isCollapsed && currentUser && (
            <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-slate-50 dark:bg-[#0A1324] border border-slate-200 dark:border-[#1E2E4A] text-[11px]">
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                {currentUser.name}
              </span>
              <span
                className={`shrink-0 ms-2 rounded-full px-2 py-0.5 text-[10px] font-bold border ${
                  userRole === 'admin'
                    ? 'border-rose-500/35 bg-rose-500/10 text-[#E11D48] dark:text-[#F43F5E]'
                    : userRole === 'engineer'
                    ? 'border-cyan-500/35 bg-cyan-500/10 text-[#0891B2] dark:text-[#22D3EE]'
                    : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                }`}
              >
                {roleLabel}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={() => {
              if (!isCloudAuthenticated) {
                onOpenBackupModal();
              } else if (syncStatus === 'offline' || syncStatus === 'error' || pendingSyncCount > 0) {
                flushSyncOutbox();
              } else {
                onOpenBackupModal();
              }
            }}
            title={
              isCollapsed
                ? !isCloudAuthenticated
                  ? isRtl
                    ? 'حفظ محلي فقط'
                    : 'Local Only'
                  : t.backupRestore
                : undefined
            }
            className={`w-full flex items-center ${
              isCollapsed ? 'justify-center px-2' : 'justify-between px-2.5'
            } py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
              !isCloudAuthenticated
                ? 'bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-500/10 dark:hover:bg-amber-500/15 text-amber-800 dark:text-amber-300 border-amber-300/80 dark:border-amber-500/40'
                : 'bg-slate-50 hover:bg-slate-100 dark:bg-[#131D31] dark:hover:bg-[#1B263B] text-slate-700 dark:text-slate-300 border-slate-200 dark:border-[#223049]'
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {syncStatus === 'syncing' ? (
                <RefreshCw className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 animate-spin shrink-0" />
              ) : !isCloudAuthenticated ? (
                <CloudOff className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
              ) : (
                <DatabaseBackup
                  className={`w-3.5 h-3.5 shrink-0 ${
                    syncStatus === 'offline' || syncStatus === 'error'
                      ? 'text-[#E11D48] dark:text-[#F43F5E]'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                />
              )}
              {!isCollapsed && (
                <span className="truncate">
                  {!isCloudAuthenticated
                    ? isRtl
                      ? 'حفظ محلي فقط'
                      : 'Local Only'
                    : syncStatus === 'offline'
                    ? isRtl
                      ? `معلق (${pendingSyncCount})`
                      : `Queued (${pendingSyncCount})`
                    : syncStatus === 'error'
                    ? isRtl
                      ? 'تنبيه مزامنة'
                      : 'Sync Alert'
                    : t.backupRestore}
                </span>
              )}
            </span>
          </button>

          <LogoutButton
            compact={isCollapsed}
            className="w-full"
            onAfterLogout={isMobileDrawer ? onCloseMobile : undefined}
          />
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Desktop Fixed Rail */}
      <aside
        className={`no-print hidden lg:block shrink-0 transition-all duration-200 ${
          collapsed ? 'w-[84px]' : 'w-[264px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="no-print fixed inset-0 z-50 lg:hidden flex bg-slate-950/60 backdrop-blur-[2px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) onCloseMobile();
          }}
        >
          <aside className="w-[272px] max-w-[82vw] h-full shadow-2xl">{renderNavContent(true)}</aside>
        </div>
      )}
    </>
  );
};
