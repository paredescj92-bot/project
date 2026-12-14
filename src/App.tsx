import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from '@/lib/auth';
import Landing from '@/pages/Landing';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from '@/pages/Auth';
import Dashboard from '@/pages/Dashboard';
import UnitConverter from '@/pages/UnitConverter';
import ReviewerCreator from '@/pages/ReviewerCreator';
import FlashcardMaker from '@/pages/FlashcardMaker';
import StudyAssistant from '@/pages/StudyAssistant';
import SavedMaterials from '@/pages/SavedMaterials';
import Profile from '@/pages/Profile';
import Settings from '@/pages/Settings';
import { AppShell } from '@/components/AppShell';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function Protected({ children }: { children: React.ReactNode }) {
  const { userId, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian">
        <Loader2 size={28} className="animate-spin text-emerald" />
      </div>
    );
  }
  if (!userId) return <Navigate to="/login" replace />;
  return <AppShell>{children}</AppShell>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { userId, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian">
        <Loader2 size={28} className="animate-spin text-emerald" />
      </div>
    );
  }
  if (userId) return <Navigate to="/dashboard" replace />;
  return children;
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <GuestOnly>
              <ForgotPasswordPage />
            </GuestOnly>
          }
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/dashboard"
          element={
            <Protected>
              <Dashboard />
            </Protected>
          }
        />
        <Route
          path="/converter"
          element={
            <Protected>
              <UnitConverter />
            </Protected>
          }
        />
        <Route
          path="/reviewer"
          element={
            <Protected>
              <ReviewerCreator />
            </Protected>
          }
        />
        <Route
          path="/flashcards"
          element={
            <Protected>
              <FlashcardMaker />
            </Protected>
          }
        />
        <Route
          path="/assistant"
          element={
            <Protected>
              <StudyAssistant />
            </Protected>
          }
        />
        <Route
          path="/materials"
          element={
            <Protected>
              <SavedMaterials />
            </Protected>
          }
        />
        <Route
          path="/profile"
          element={
            <Protected>
              <Profile />
            </Protected>
          }
        />
        <Route
          path="/settings"
          element={
            <Protected>
              <Settings />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default function App() {
  return (
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
  );
}
