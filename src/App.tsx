import { useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import DeleteConfirmGuard from '@/components/DeleteConfirmGuard';
import TopNav, { type PortalRole } from '@/components/TopNav';
import NavDrawer from '@/components/NavDrawer';
import MeetingsSlideOver from '@/components/MeetingsSlideOver';
import Dashboard from '@/pages/Dashboard';
import Statistics from '@/pages/Statistics';
import Payouts from '@/pages/Payouts';
import Schedule from '@/pages/Schedule';
import Staff from '@/pages/Staff';
import Onboarding from '@/pages/Onboarding';
import Competitions from '@/pages/Competitions';
import Library from '@/pages/Library';
import Tasks from '@/pages/Tasks';
import ModelOverview from '@/pages/ModelOverview';
import { ModelPortalProvider } from '@/components/ModelPortalProvider';
import { SANDBOX_CREATOR_ID } from '@/lib/creatorStore';
import ModelOnboarding from '@/pages/model/ModelOnboarding';
import ModelUpdates from '@/pages/model/ModelUpdates';
import ModelStreaming from '@/pages/model/ModelStreaming';
import ModelOffPlatform from '@/pages/model/ModelOffPlatform';
import ModelSubscriptions from '@/pages/model/ModelSubscriptions';
import ModelStatistics from '@/pages/model/ModelStatistics';
import ModelCredentials from '@/pages/model/ModelCredentials';
import ModelCompetitions from '@/pages/model/ModelCompetitions';
import ModelLibrary from '@/pages/model/ModelLibrary';
import ModelMeetings from '@/pages/model/ModelMeetings';
import ModelSettings from '@/pages/model/ModelSettings';

function AdminLayout() {
  return (
    <main className="w-full px-5 py-6 sm:px-8 sm:py-8 lg:px-12 lg:py-8">
      <Outlet />
    </main>
  );
}

function AppShell() {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const [meetingsOpen, setMeetingsOpen] = useState(false);
  const [role, setRole] = useState<PortalRole>('admin');
  const [modelCreatorId, setModelCreatorId] = useState<string | null>(SANDBOX_CREATOR_ID);

  const handleRoleChange = (next: PortalRole) => {
    setRole(next);
    setMenuOpen(false);
    if (next === 'admin') navigate('/dashboard', { replace: true });
    else navigate('/model/onboarding', { replace: true });
  };

  return (
    <div className="min-h-screen bg-black text-white">
      <TopNav onOpenMenu={() => setMenuOpen(true)} role={role} onRoleChange={handleRoleChange} />

      {role === 'admin' ? (
        <Routes>
          <Route element={<AdminLayout />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/statistics" element={<Statistics />} />
            <Route path="/payouts" element={<Payouts />} />
            <Route path="/schedule" element={<Schedule />} />
            <Route path="/staff" element={<Staff />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/competitions" element={<Competitions />} />
            <Route path="/library" element={<Library />} />
            <Route path="/tasks" element={<Tasks />} />
            <Route path="/model-overview" element={<ModelOverview />} />
            <Route path="/model-overview/:creatorId" element={<ModelOverview />} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Route>
        </Routes>
      ) : (
        <ModelPortalProvider creatorId={modelCreatorId} onOpenMeetings={() => setMeetingsOpen(true)}>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route path="/model/updates" element={<ModelUpdates />} />
              <Route path="/model/onboarding" element={<ModelOnboarding />} />
            <Route path="/model/streaming" element={<ModelStreaming />} />
            <Route path="/model/off-platform" element={<ModelOffPlatform />} />
            <Route path="/model/subscriptions" element={<ModelSubscriptions />} />
            <Route path="/model/statistics" element={<ModelStatistics />} />
            <Route path="/model/credentials" element={<ModelCredentials />} />
            <Route path="/model/competitions" element={<ModelCompetitions />} />
            <Route path="/model/library" element={<ModelLibrary />} />
            <Route path="/model/settings" element={<ModelSettings />} />
            <Route path="/model/meetings" element={<ModelMeetings />} />
            <Route path="*" element={<Navigate to="/model/onboarding" replace />} />
          </Route>
        </Routes>
        </ModelPortalProvider>
      )}

      <NavDrawer
        open={menuOpen}
        role={role}
        onClose={() => setMenuOpen(false)}
        onOpenMeetings={() => setMeetingsOpen(true)}
        modelCreatorId={modelCreatorId}
        onModelCreatorChange={setModelCreatorId}
      />
      <MeetingsSlideOver open={meetingsOpen} onClose={() => setMeetingsOpen(false)} />
      <DeleteConfirmGuard />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
