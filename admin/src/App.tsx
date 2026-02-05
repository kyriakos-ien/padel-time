import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore, setQueryClientRef } from './store/auth';
import { getClubs } from './api/clubs';
import Layout from './components/layout/Layout';
import ToastContainer from './components/ui/ToastContainer';
import ErrorBoundary from './components/ui/ErrorBoundary';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import DashboardPage from './pages/DashboardPage';
import CalendarPage from './pages/CalendarPage';
import CourtsPage from './pages/CourtsPage';
import SettingsPage from './pages/SettingsPage';
import InviteClubPage from './pages/InviteClubPage';
import InviteAcceptPage from './pages/InviteAcceptPage';
import SetupPage from './pages/SetupPage';
import StaffPage from './pages/StaffPage';
import PlayersPage from './pages/PlayersPage';
import StaffInviteAcceptPage from './pages/StaffInviteAcceptPage';
import RevenuePage from './pages/RevenuePage';
import AdminUsersPage from './pages/AdminUsersPage';
import AdminClubsPage from './pages/AdminClubsPage';
import AdminStatsPage from './pages/AdminStatsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

// Wire up queryClient for auth store to clear cache on logout/switch
setQueryClientRef(queryClient);

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated } = useAuthStore();

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireClub({ children }: { children: React.ReactNode }) {
  const { club } = useAuthStore();

  // If no club exists, redirect to onboarding
  if (!club) {
    return <Navigate to="/onboarding" replace />;
  }

  return <>{children}</>;
}

function ClubsLoader({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, setClubs, setClub, club } = useAuthStore();
  const [clubsLoaded, setClubsLoaded] = useState(false);
  const fetchedRef = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      setClubsLoaded(true);
      fetchedRef.current = false;
      return;
    }

    if (fetchedRef.current) return;
    fetchedRef.current = true;

    getClubs().then((fetchedClubs) => {
      setClubs(fetchedClubs);
      if (fetchedClubs.length > 0 && !club) {
        setClub(fetchedClubs[0]);
      }
    }).catch(() => {
      // Auth interceptor handles 401, other errors are non-critical here
    }).finally(() => {
      setClubsLoaded(true);
    });
  }, [isAuthenticated, setClubs, setClub, club]);

  if (isAuthenticated && !clubsLoaded) {
    return (
      <div className="h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

function AppRoutes() {
  const { isAuthenticated, user } = useAuthStore();

  return (
    <Routes>
      {/* Public routes */}
      <Route
        path="/login"
        element={
          isAuthenticated ? <Navigate to="/" replace /> : <LoginPage />
        }
      />
      <Route
        path="/invite/:token"
        element={<InviteAcceptPage />}
      />
      <Route
        path="/staff-invite/:token"
        element={<StaffInviteAcceptPage />}
      />

      {/* Protected routes */}
      <Route
        path="/onboarding"
        element={
          <ProtectedRoute>
            <OnboardingPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/setup"
        element={
          <ProtectedRoute>
            <SetupPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/invite-club"
        element={
          <ProtectedRoute>
            {user?.role === 'ADMIN' ? <InviteClubPage /> : <Navigate to="/" replace />}
          </ProtectedRoute>
        }
      />

      {/* Admin routes (no RequireClub) */}
      <Route
        element={
          <ProtectedRoute>
            {user?.role === 'ADMIN' ? <Layout /> : <Navigate to="/" replace />}
          </ProtectedRoute>
        }
      >
        <Route path="/admin/users" element={<AdminUsersPage />} />
        <Route path="/admin/clubs" element={<AdminClubsPage />} />
        <Route path="/admin/stats" element={<AdminStatsPage />} />
      </Route>

      {/* Main app routes (require club) */}
      <Route
        element={
          <ProtectedRoute>
            <RequireClub>
              <Layout />
            </RequireClub>
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<DashboardPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/courts" element={<CourtsPage />} />
        <Route path="/staff" element={<StaffPage />} />
        <Route path="/players" element={<PlayersPage />} />
        <Route path="/revenue" element={<RevenuePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ClubsLoader>
            <AppRoutes />
          </ClubsLoader>
        </BrowserRouter>
        <ToastContainer />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
