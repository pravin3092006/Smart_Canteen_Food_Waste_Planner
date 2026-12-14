import React, { useEffect, useState } from 'react';
import {
  UtensilsCrossed,
  Database,
  CalendarDays,
  TrendingUp,
  ClipboardCheck,
  UserCheck,
  Trash2,
  Sliders,
  BarChart3,
  CheckSquare,
  FileSpreadsheet,
  Settings,
  Loader2,
} from 'lucide-react';
import { Layout, NAV_ITEMS, type NavId } from './components/Layout';
import { ProfileModal } from './components/ProfileModal';
import { AuthPage } from './pages/AuthPage';
import { DashboardPage } from './pages/DashboardPage';
import { MenuManagementPage } from './pages/MenuManagementPage';
import { HistoricalDataPage } from './pages/HistoricalDataPage';
import { DemandForecastPage } from './pages/DemandForecastPage';
import { InventoryPlanningPage } from './pages/InventoryPlanningPage';
import { WasteAnalyticsPage } from './pages/WasteAnalyticsPage';
import { ScenarioSimulatorPage } from './pages/ScenarioSimulatorPage';
import { EventCalendarPage } from './pages/EventCalendarPage';
import { ManagerOverridesPage } from './pages/ManagerOverridesPage';
import { ModelEvaluationPage } from './pages/ModelEvaluationPage';
import { AcceptanceTestsPage } from './pages/AcceptanceTestsPage';
import { ReportsExportsPage } from './pages/ReportsExportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { apiGet, apiSend, setUnauthorizedHandler } from './lib/api';
import type { AuthUser, CostAssumptionsConfig } from '../shared/types';

type SubTabId =
  | 'menu'
  | 'historical'
  | 'events'
  | 'forecast'
  | 'inventory'
  | 'overrides'
  | 'waste'
  | 'simulator'
  | 'evaluation'
  | 'acceptance'
  | 'reports'
  | 'settings';

interface SubTabDef {
  id: SubTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const SECTION_TABS: Record<Exclude<NavId, 'dashboard'>, SubTabDef[]> = {
  data_management: [
    { id: 'menu', label: 'Menu Management', icon: UtensilsCrossed },
    { id: 'historical', label: 'Historical Data', icon: Database },
    { id: 'events', label: 'Event Calendar', icon: CalendarDays },
  ],
  forecast_planning: [
    { id: 'forecast', label: 'Demand Forecast', icon: TrendingUp },
    { id: 'inventory', label: 'Inventory Planning', icon: ClipboardCheck },
    { id: 'overrides', label: 'Manager Overrides', icon: UserCheck },
  ],
  analytics_simulation: [
    { id: 'waste', label: 'Waste Analytics', icon: Trash2 },
    { id: 'simulator', label: 'Scenario Simulator', icon: Sliders },
    { id: 'evaluation', label: 'Model Evaluation', icon: BarChart3 },
  ],
  reports_settings: [
    { id: 'acceptance', label: 'Acceptance Tests', icon: CheckSquare },
    { id: 'reports', label: 'Reports & Exports', icon: FileSpreadsheet },
    { id: 'settings', label: 'Settings', icon: Settings },
  ],
};

export function App() {
  const [authChecking, setAuthChecking] = useState(true);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);

  const [activeNav, setActiveNav] = useState<NavId>('dashboard');
  const [activeSubTabs, setActiveSubTabs] = useState<Record<Exclude<NavId, 'dashboard'>, SubTabId>>({
    data_management: 'menu',
    forecast_planning: 'forecast',
    analytics_simulation: 'waste',
    reports_settings: 'acceptance',
  });
  const [teamId, setTeamId] = useState('TEAM-ML05-01');

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setAuthUser(null);
      setShowProfileModal(false);
    });

    apiGet<{ authenticated: boolean; user: AuthUser | null }>('/api/auth/me')
      .then((res) => {
        setAuthUser(res.authenticated && res.user ? res.user : null);
      })
      .catch(() => {
        setAuthUser(null);
      })
      .finally(() => {
        setAuthChecking(false);
      });

    return () => setUnauthorizedHandler(null);
  }, []);

  useEffect(() => {
    if (!authUser) return;
    apiGet<{ config: CostAssumptionsConfig }>('/api/config')
      .then((res) => setTeamId(res.config.team_id))
      .catch(() => {});
  }, [authUser]);

  const currentSectionTitle = NAV_ITEMS.find((n) => n.id === activeNav)?.label ?? 'Dashboard';
  const currentTabs = activeNav === 'dashboard' ? [] : SECTION_TABS[activeNav];
  const activeTabId = activeNav === 'dashboard' ? undefined : activeSubTabs[activeNav];
  const activeTabLabel = currentTabs.find((t) => t.id === activeTabId)?.label;

  useEffect(() => {
    if (!authUser) {
      document.title = 'Sign In | Smart Canteen Food Waste Planner (ML-05)';
      return;
    }
    document.title = activeTabLabel
      ? `${activeTabLabel} · ${currentSectionTitle} | Smart Canteen Food Waste Planner (ML-05)`
      : `${currentSectionTitle} | Smart Canteen Food Waste Planner (ML-05)`;
  }, [authUser, activeTabLabel, currentSectionTitle]);

  const handleLoginSuccess = (user: AuthUser) => {
    setAuthUser(user);
    setActiveNav('dashboard');
  };

  const handleLogout = async () => {
    try {
      await apiSend('/api/auth/logout', 'POST');
    } catch {
      // Clear client session state even if network error occurs
    } finally {
      setShowProfileModal(false);
      setAuthUser(null);
    }
  };

  if (authChecking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6f9] text-slate-600 text-sm gap-2.5">
        <Loader2 className="w-5 h-5 animate-spin text-sky-600" />
        <span>Verifying session...</span>
      </div>
    );
  }

  // Strictly block unauthenticated users from Dashboard or any internal route
  if (!authUser) {
    return <AuthPage onLoginSuccess={handleLoginSuccess} />;
  }

  const handleSelectSubTab = (tabId: SubTabId) => {
    if (activeNav === 'dashboard') return;
    setActiveSubTabs((prev) => ({
      ...prev,
      [activeNav]: tabId,
    }));
  };

  const renderActiveSubmodule = () => {
    if (activeNav === 'dashboard') {
      return <DashboardPage />;
    }

    switch (activeTabId) {
      case 'menu':
        return <MenuManagementPage />;
      case 'historical':
        return <HistoricalDataPage />;
      case 'events':
        return <EventCalendarPage />;
      case 'forecast':
        return <DemandForecastPage />;
      case 'inventory':
        return <InventoryPlanningPage />;
      case 'overrides':
        return <ManagerOverridesPage />;
      case 'waste':
        return <WasteAnalyticsPage />;
      case 'simulator':
        return <ScenarioSimulatorPage />;
      case 'evaluation':
        return <ModelEvaluationPage />;
      case 'acceptance':
        return <AcceptanceTestsPage />;
      case 'reports':
        return <ReportsExportsPage />;
      case 'settings':
        return <SettingsPage onConfigUpdated={(id) => setTeamId(id)} />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <>
      <Layout
        activeNav={activeNav}
        activeTabLabel={activeTabLabel}
        onSelectNav={setActiveNav}
        teamId={teamId}
        user={authUser}
        onOpenProfile={() => setShowProfileModal(true)}
        onLogout={handleLogout}
      >
        {activeNav !== 'dashboard' && (
          <div className="mb-6 bg-white border border-slate-200 rounded-xl p-2 flex flex-wrap items-center gap-1.5 no-print">
            {currentTabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTabId === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectSubTab(tab.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-sky-600 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 shrink-0 ${isSelected ? 'text-cyan-200' : 'text-slate-400'}`}
                  />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        )}

        {renderActiveSubmodule()}
      </Layout>

      {showProfileModal && (
        <ProfileModal
          user={authUser}
          onClose={() => setShowProfileModal(false)}
          onLogout={handleLogout}
        />
      )}
    </>
  );
}

export default App;
