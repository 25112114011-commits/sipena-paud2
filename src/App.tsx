import React, { useCallback, useEffect, useState } from 'react';
import { LayoutShell } from './components/LayoutShell.tsx';
import { LoginView } from './components/LoginView.tsx';
import type {
  AuthUser,
  ParentMenu,
  SchoolSettings,
  TeacherMenu,
} from './types/sipena.ts';
import type { SipenaWorkspaceData } from './utils/api.ts';
import {
  getCurrentSession,
  getWorkspaceData,
  logoutUser,
  markNotificationRead,
} from './utils/localStore.ts';
import { AboutView } from './views/AboutView.tsx';
import { AnecdotalNotesView } from './views/AnecdotalNotesView.tsx';
import { AssessmentFormView } from './views/AssessmentFormView.tsx';
import { AssessmentResultsView } from './views/AssessmentResultsView.tsx';
import { ChartsView } from './views/ChartsView.tsx';
import { ChildrenDataView } from './views/ChildrenDataView.tsx';
import { FeedbackView } from './views/FeedbackView.tsx';
import { NotificationsView } from './views/NotificationsView.tsx';
import { ParentDashboardView } from './views/ParentDashboardView.tsx';
import { PhotoDocsView } from './views/PhotoDocsView.tsx';
import { ReportsView } from './views/ReportsView.tsx';
import { SettingsView } from './views/SettingsView.tsx';
import { StimulationView } from './views/StimulationView.tsx';
import { TeacherDashboardView } from './views/TeacherDashboardView.tsx';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings | null>(null);
  const [workspaceData, setWorkspaceData] = useState<SipenaWorkspaceData | null>(null);
  const [activeMenu, setActiveMenu] = useState<TeacherMenu | ParentMenu>('beranda');
  const [selectedChildId, setSelectedChildId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const loadWorkspace = useCallback(async (activeUser: AuthUser) => {
    setLoading(true);
    setLoadError('');
    try {
      const ws = getWorkspaceData(activeUser);
      setSchoolSettings(ws.schoolSettings);
      setWorkspaceData(ws);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Gagal memuat data SIPENA.');
    } finally {
      setLoading(false);
    }
  }, []);

  // Restore saved session from localStorage on initial load
  useEffect(() => {
    const session = getCurrentSession();
    if (session) {
      setUser(session.user);
      setSchoolSettings(session.schoolSettings);
      const ws = getWorkspaceData(session.user);
      setWorkspaceData(ws);
    }
  }, []);

  const handleLoginSuccess = (
    loggedInUser: AuthUser,
    settings: SchoolSettings,
  ) => {
    setUser(loggedInUser);
    setSchoolSettings(settings);
    setActiveMenu('beranda');
    setSelectedChildId(null);
    loadWorkspace(loggedInUser);
  };

  const handleRefresh = useCallback(async () => {
    if (!user) return;
    await loadWorkspace(user);
  }, [user, loadWorkspace]);

  useEffect(() => {
    if (user && activeMenu !== 'data-anak' && activeMenu !== 'profil-anak') {
      setSelectedChildId(null);
    }
  }, [activeMenu, user]);

  const handleLogout = () => {
    logoutUser();
    setUser(null);
    setWorkspaceData(null);
    setActiveMenu('beranda');
    setSelectedChildId(null);
  };

  const handleMarkNotificationRead = async (id: string) => {
    markNotificationRead(id);
    await handleRefresh();
  };

  if (!user) {
    return <LoginView onSuccess={handleLoginSuccess} />;
  }

  if (!workspaceData || !schoolSettings) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-md w-full text-center space-y-3">
          {loadError ? (
            <>
              <div className="text-sm font-semibold text-rose-700">{loadError}</div>
              <button
                type="button"
                onClick={() => handleRefresh()}
                className="px-4 py-2 rounded-xl bg-[#0F2744] text-white text-xs font-semibold"
              >
                Muat Ulang Data
              </button>
            </>
          ) : (
            <div className="text-sm text-slate-600">
              {loading ? 'Memuat ruang kerja SIPENA...' : 'Menyiapkan data...'}
            </div>
          )}
        </div>
      </div>
    );
  }

  const renderContent = () => {
    if (user.role === 'teacher') {
      switch (activeMenu as TeacherMenu) {
        case 'beranda':
          return (
            <TeacherDashboardView
              user={user}
              data={workspaceData}
              onNavigate={(m) => setActiveMenu(m)}
              onSelectChild={(cid) => {
                setSelectedChildId(cid);
                setActiveMenu('data-anak');
              }}
            />
          );
        case 'data-anak':
          return (
            <ChildrenDataView
              user={user}
              data={workspaceData}
              selectedChildId={selectedChildId}
              onSelectChild={setSelectedChildId}
              onRefresh={handleRefresh}
            />
          );
        case 'penilaian':
          return (
            <AssessmentFormView
              data={workspaceData}
              onRefresh={handleRefresh}
              onNavigate={(m) => setActiveMenu(m)}
            />
          );
        case 'hasil-penilaian':
          return (
            <AssessmentResultsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'grafik':
          return <ChartsView user={user} data={workspaceData} />;
        case 'stimulasi':
          return (
            <StimulationView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'anekdot':
          return (
            <AnecdotalNotesView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'dokumentasi':
          return (
            <PhotoDocsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'laporan':
          return (
            <ReportsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
            />
          );
        case 'notifikasi':
          return (
            <NotificationsView
              user={user}
              data={workspaceData}
              notifications={workspaceData.notifications}
              onRefresh={handleRefresh}
              onNavigate={(m) => setActiveMenu(m)}
            />
          );
        case 'pengaturan':
          return (
            <SettingsView
              user={user}
              data={workspaceData}
              onRefresh={handleRefresh}
              onUserUpdated={setUser}
              onLogout={handleLogout}
            />
          );
        case 'tentang':
          return <AboutView />;
        default:
          return null;
      }
    }

    // Parent Views (12 menus)
    switch (activeMenu as ParentMenu) {
      case 'beranda':
        return (
          <ParentDashboardView
            user={user}
            data={workspaceData}
            onNavigate={(m) => setActiveMenu(m)}
          />
        );
      case 'profil-anak':
        return (
          <ChildrenDataView
            user={user}
            data={workspaceData}
            selectedChildId={selectedChildId}
            onSelectChild={setSelectedChildId}
            onRefresh={handleRefresh}
          />
        );
      case 'hasil-penilaian':
        return (
          <AssessmentResultsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'grafik':
        return <ChartsView user={user} data={workspaceData} />;
      case 'anekdot':
        return (
          <AnecdotalNotesView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'dokumentasi':
        return (
          <PhotoDocsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'stimulasi':
        return (
          <StimulationView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'laporan':
        return (
          <ReportsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'feedback':
        return (
          <FeedbackView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
          />
        );
      case 'notifikasi':
        return (
          <NotificationsView
            user={user}
            data={workspaceData}
            notifications={workspaceData.notifications}
            onRefresh={handleRefresh}
            onNavigate={(m) => setActiveMenu(m)}
          />
        );
      case 'pengaturan':
        return (
          <SettingsView
            user={user}
            data={workspaceData}
            onRefresh={handleRefresh}
            onUserUpdated={setUser}
            onLogout={handleLogout}
          />
        );
      case 'tentang':
        return <AboutView />;
      default:
        return null;
    }
  };

  return (
    <LayoutShell
      user={user}
      schoolSettings={schoolSettings}
      activeMenu={activeMenu}
      onSelectMenu={setActiveMenu}
      notifications={workspaceData.notifications}
      onMarkNotificationRead={handleMarkNotificationRead}
      onLogout={handleLogout}
    >
      {renderContent()}
    </LayoutShell>
  );
}
