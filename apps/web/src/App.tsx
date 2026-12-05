import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useCallback, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { AdminUsersView } from './components/AdminUsersView';
import { AlertsView } from './components/AlertsView';
import { HistoryView } from './components/HistoryView';
import { LoginPortal } from './components/LoginPortal';
import { MapWorkspaceView } from './components/MapWorkspaceView';
import { NavbarIsland, type NavTab } from './components/NavbarIsland';
import { OverviewView } from './components/OverviewView';
import { ReportsView } from './components/ReportsView';
import { API_BASE_URL, api, getStoredToken, setStoredToken } from './lib/api';
import type {
  AlertItem,
  AnalysisJob,
  NDVIResult,
  Region,
  ReportRecord,
  UserProfile,
} from './types/api';

export function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [booting, setBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [wsConnected, setWsConnected] = useState(false);

  const [regions, setRegions] = useState<Region[]>([]);
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null);
  const [jobs, setJobs] = useState<AnalysisJob[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [latestNdviSeries, setLatestNdviSeries] = useState<NDVIResult[]>([]);

  const loadWorkspaceData = useCallback(async (preferredRegionId?: string) => {
    const [regList, jobList, alertList, reportList] = await Promise.all([
      api.listRegions(),
      api.listJobs(),
      api.listAlerts(),
      api.listReports(),
    ]);
    setRegions(regList);
    setJobs(jobList);
    setAlerts(alertList);
    setReports(reportList);

    const targetRegionId =
      preferredRegionId ?? regList[0]?.region_id ?? null;
    if (targetRegionId) {
      setSelectedRegionId((prev) => prev ?? targetRegionId);
      try {
        const hist = await api.getRegionHistory(targetRegionId);
        setLatestNdviSeries(hist.ndvi_results);
      } catch {
        setLatestNdviSeries([]);
      }
    }
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setBooting(false);
      return;
    }
    api
      .me()
      .then(async (profile) => {
        setUser(profile);
        await loadWorkspaceData();
      })
      .catch(() => {
        setStoredToken(null);
        setUser(null);
      })
      .finally(() => setBooting(false));
  }, [loadWorkspaceData]);

  // Refresh overview NDVI chart whenever selectedRegionId changes
  useEffect(() => {
    if (!user || !selectedRegionId) return;
    api
      .getRegionHistory(selectedRegionId)
      .then((h) => setLatestNdviSeries(h.ndvi_results))
      .catch(() => null);
  }, [user, selectedRegionId]);

  // WebSocket live updates
  useEffect(() => {
    if (!user) return;
    const wsUrl = API_BASE_URL ? `${API_BASE_URL}/ws` : '/ws';
    const socket = io(wsUrl, { transports: ['websocket', 'polling'] });
    socket.on('connect', () => setWsConnected(true));
    socket.on('disconnect', () => setWsConnected(false));
    socket.on('job:update', (update: Partial<AnalysisJob> & { job_id: string }) => {
      setJobs((prev) => {
        const idx = prev.findIndex((j) => j.job_id === update.job_id);
        if (idx === -1) return prev;
        const copy = [...prev];
        copy[idx] = { ...copy[idx], ...update };
        return copy;
      });
      if (update.status === 'COMPLETED' || update.status === 'FAILED') {
        void loadWorkspaceData(update.region_id);
      }
    });
    socket.on('alert:created', (newAlert: AlertItem) => {
      setAlerts((prev) => [newAlert, ...prev]);
    });
    return () => {
      socket.disconnect();
    };
  }, [user, loadWorkspaceData]);

  async function handleLoginSuccess(token: string, profile: UserProfile) {
    setStoredToken(token);
    setUser(profile);
    await loadWorkspaceData();
  }

  function handleLogout() {
    setStoredToken(null);
    setUser(null);
    setActiveTab('overview');
  }

  const activeJob =
    jobs.find((j) => j.region_id === selectedRegionId) ?? jobs[0] ?? null;
  const openAlertCount = alerts.filter((a) => a.status === 'OPEN').length;

  if (booting) {
    return (
      <div className="flex min-h-[100dvh] items-center justify-center bg-[#0B1410] text-[#F3F6F1]">
        <div className="flex items-center gap-3 font-mono text-xs text-[#10B981]">
          <span className="h-2.5 w-2.5 rounded-full bg-[#10B981] animate-ping" />
          <span>INITIALIZING FORESTSHIELD TELEMETRY...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginPortal onSuccess={handleLoginSuccess} />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-[100dvh] bg-[#0B1410] text-[#F3F6F1] pb-16">
        <div className="fs-ambient-backdrop" />

        <NavbarIsland
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          user={user}
          openAlertCount={openAlertCount}
          wsConnected={wsConnected}
          onLogout={handleLogout}
        />

        <main className="relative z-10 mx-auto mt-6 w-full max-w-[1400px] px-4">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: [0.32, 0.72, 0, 1] }}
            >
              {activeTab === 'overview' && (
                <OverviewView
                  regions={regions}
                  jobs={jobs}
                  alerts={alerts}
                  latestNdviSeries={latestNdviSeries}
                  selectedRegionId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                  onNavigate={setActiveTab}
                />
              )}

              {activeTab === 'workspace' && (
                <MapWorkspaceView
                  regions={regions}
                  selectedRegionId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                  onRegionsChanged={() => loadWorkspaceData()}
                  onJobStarted={(job) => setJobs((prev) => [job, ...prev])}
                  activeJob={activeJob}
                  userRole={user.role}
                />
              )}

              {activeTab === 'alerts' && (
                <AlertsView
                  alerts={alerts}
                  onRefreshAlerts={async () => {
                    const list = await api.listAlerts();
                    setAlerts(list);
                  }}
                  userRole={user.role}
                />
              )}

              {activeTab === 'reports' && (
                <ReportsView
                  regions={regions}
                  jobs={jobs}
                  reports={reports}
                  onRefreshReports={async () => {
                    const list = await api.listReports();
                    setReports(list);
                  }}
                  userRole={user.role}
                />
              )}

              {activeTab === 'history' && (
                <HistoryView
                  regions={regions}
                  selectedRegionId={selectedRegionId}
                  onSelectRegion={setSelectedRegionId}
                />
              )}

              {activeTab === 'admin' && user.role === 'ADMINISTRATOR' && (
                <AdminUsersView />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </MotionConfig>
  );
}

export default App;
