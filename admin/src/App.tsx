import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from './store/auth';
import { getClubs } from './api/clubs';
import Layout from './components/layout/Layout';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import DashboardPage from './pages/DashboardPage';
import CalendarPage from './pages/CalendarPage';
import CourtsPage from './pages/CourtsPage';
import SettingsPage from './pages/SettingsPage';
import InviteClubPage from './pages/InviteClubPage';
import InviteAcceptPage from './pages/InviteAcceptPage';
import SetupPage from './pages/SetupPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30000,
    },
  },
});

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
  const { isAuthenticated, setClubs, setClub, club, clubs } = useAuthStore();

  useEffect(() => {
    if (isAuthenticated) {
      getClubs().then((fetchedClubs) => {
        setClubs(fetchedClubs);
        // If we have clubs but no current club selected, select the first one
        if (fetchedClubs.length > 0 && !club) {
          setClub(fetchedClubs[0]);
        }
      }).catch(console.error);
    }
  }, [isAuthenticated, setClubs, setClub, club, clubs.length]);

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
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ClubsLoader>
          <AppRoutes />
        </ClubsLoader>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
