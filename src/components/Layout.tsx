import React, { useState } from 'react';
import {
  LayoutDashboard,
  Database,
  TrendingUp,
  Sliders,
  FileSpreadsheet,
  Menu,
  X,
  Download,
  UserCircle2,
  LogOut,
} from 'lucide-react';
import type { AuthUser } from '../../shared/types';

export type NavId =
  | 'dashboard'
  | 'data_management'
  | 'forecast_planning'
  | 'analytics_simulation'
  | 'reports_settings';

export interface NavItem {
  id: NavId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'data_management', label: 'Data Management', icon: Database },
  { id: 'forecast_planning', label: 'Forecast & Planning', icon: TrendingUp },
  { id: 'analytics_simulation', label: 'Analytics & Simulation', icon: Sliders },
  { id: 'reports_settings', label: 'Reports & Settings', icon: FileSpreadsheet },
];

interface LayoutProps {
  activeNav: NavId;
  activeTabLabel?: string;
  onSelectNav: (id: NavId) => void;
  teamId?: string;
  user: AuthUser;
  onOpenProfile: () => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({
  activeNav,
  activeTabLabel,
  onSelectNav,
  teamId,
  user,
  onOpenProfile,
  onLogout,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const currentItem = NAV_ITEMS.find((n) => n.id === activeNav) ?? NAV_ITEMS[0];

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-[#0b162c] text-slate-200 select-none">
      <div className="px-5 py-5 border-b border-slate-800/80">
        <div className="text-[11px] font-mono text-cyan-400 tracking-wide">Project ML-05</div>
        <div className="mt-1 text-base font-semibold text-white leading-snug">
          Smart Canteen Food Waste Planner
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Primary Navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => {
                onSelectNav(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors text-left ${
                active
                  ? 'bg-cyan-500/15 text-cyan-300'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="px-5 py-4 border-t border-slate-800/80 text-xs text-slate-400 space-y-1">
        <div className="text-slate-300 font-medium">{teamId || user.team_id || 'TEAM-ML05-01'}</div>
        <div>Demand Forecast &amp; Decision Analytics</div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f4f6f9] text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[260px] shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setMobileOpen(false)} />
          <div className="relative w-[270px] max-w-[85vw] h-full z-10 shadow-2xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-300 hover:text-white rounded-md"
              aria-label="Close navigation menu"
            >
              <X className="w-5 h-5" />
            </button>
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg hover:bg-slate-100"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">
                Canteen Analytics
              </span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              {activeTabLabel ? (
                <>
                  <span className="text-slate-500 hidden md:inline whitespace-nowrap">
                    {currentItem.label}
                  </span>
                  <span className="text-slate-300 hidden md:inline">/</span>
                  <h1 className="font-semibold text-slate-900 truncate">{activeTabLabel}</h1>
                </>
              ) : (
                <h1 className="font-semibold text-slate-900 truncate">{currentItem.label}</h1>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <a
              href="/api/records/export-csv"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Ledger</span>
            </a>

            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="View Profile & Security"
            >
              <UserCircle2 className="w-4 h-4 text-sky-700 shrink-0" />
              <span className="max-w-[130px] truncate">{user.full_name}</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              title="Log out"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Logout</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
};
