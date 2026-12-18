import { Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { RequireRole } from './auth/RequireRole';
import { homeFor } from './auth/roles';
import { Shell } from './components/Shell';
import { ToastProvider } from './components/Toast';
import { CandidatesPage } from './pages/CandidatesPage';
import { InterviewsPage } from './pages/InterviewsPage';
import { JobBoardPage } from './pages/JobBoardPage';
import { JobsPage } from './pages/JobsPage';
import { MyApplicationsPage } from './pages/MyApplicationsPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { PipelinePage } from './pages/PipelinePage';
import { ProfilePage } from './pages/ProfilePage';
import { SystemPage } from './pages/SystemPage';

/** Visitors see the public job board; signed-in users go straight to their own space. */
function Home() {
  const { user } = useAuth();
  if (user?.role) return <Navigate to={homeFor(user)} replace />;
  return <JobBoardPage mode="visitor" />;
}

export function App() {
  return (
    <ToastProvider>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Home />} />

          <Route path="candidate" element={<RequireRole roles={['CANDIDATE']}><Outlet /></RequireRole>}>
            <Route index element={<JobBoardPage mode="candidate" />} />
            <Route path="applications" element={<MyApplicationsPage />} />
            <Route path="profile" element={<ProfilePage />} />
          </Route>

          <Route path="desk" element={<RequireRole roles={['RECRUITER', 'ADMIN']}><Outlet /></RequireRole>}>
            <Route index element={<PipelinePage />} />
            <Route path="jobs" element={<JobsPage />} />
            <Route path="candidates" element={<CandidatesPage />} />
            <Route path="interviews" element={<InterviewsPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
          </Route>

          <Route path="admin/system" element={<RequireRole roles={['ADMIN']}><SystemPage /></RequireRole>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </ToastProvider>
  );
}
