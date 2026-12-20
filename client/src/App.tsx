import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { HabitWithStreakDto } from '@oruva/shared';
import { AuthThemeSync, useAuthUser } from '@/api/auth';
import { HabitFormModal } from '@/components/habits/HabitFormModal';
import { AppShell } from '@/components/layout/AppShell';
import { ErrorBoundary } from '@/components/layout/ErrorBoundary';
import { PwaUpdateBanner } from '@/components/pwa/PwaUpdateBanner';
import { Card, Skeleton, ToastProvider } from '@/components/ui';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { GuestRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { TodayPage } from '@/features/today/TodayPage';
import { ThemeProvider } from '@/hooks/useTheme';
import { PAGE_VARIANTS } from '@/lib/motionConfig';
import { hydrateQueryCache, setupQueryCachePersistence } from '@/lib/queryCachePersistence';

const LandingPage = lazy(() =>
  import('@/features/landing/LandingPage').then((m) => ({ default: m.LandingPage })),
);
const ForgotPasswordPage = lazy(() =>
  import('@/features/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage })),
);
const ResetPasswordPage = lazy(() =>
  import('@/features/auth/ResetPasswordPage').then((m) => ({ default: m.ResetPasswordPage })),
);
const VerifyEmailPage = lazy(() =>
  import('@/features/auth/VerifyEmailPage').then((m) => ({ default: m.VerifyEmailPage })),
);
const PrivacyPage = lazy(() =>
  import('@/features/legal/PrivacyPage').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('@/features/legal/TermsPage').then((m) => ({ default: m.TermsPage })),
);
const InsightsPage = lazy(() =>
  import('@/features/insights/InsightsPage').then((m) => ({ default: m.InsightsPage })),
);
const HabitsPage = lazy(() =>
  import('@/features/habits/HabitsPage').then((m) => ({ default: m.HabitsPage })),
);
const HabitDetailPage = lazy(() =>
  import('@/features/habits/HabitDetailPage').then((m) => ({ default: m.HabitDetailPage })),
);
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const SettingsPage = lazy(() =>
  import('@/features/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })),
);
const GuidePage = lazy(() =>
  import('@/features/guide/GuidePage').then((m) => ({ default: m.GuidePage })),
);
const NotFoundPage = lazy(() =>
  import('@/features/not-found/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function PageFallback() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-8 w-48" />
      <Card className="space-y-3">
        <Skeleton className="h-5 w-1/3" />
        <Skeleton className="h-32 w-full rounded-xl" />
      </Card>
    </div>
  );
}

function FullScreenFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" rounded="2xl" />
        <Skeleton className="h-24 w-full" rounded="2xl" />
      </div>
    </div>
  );
}

interface AuthenticatedShellProps {
  onOpenCreateModal: () => void;
  onEditHabit: (habit: HabitWithStreakDto) => void;
  habitModalOpen: boolean;
  editingHabit: HabitWithStreakDto | null;
  onCloseHabitModal: () => void;
}

function AuthenticatedShell({
  onOpenCreateModal,
  onEditHabit,
  habitModalOpen,
  editingHabit,
  onCloseHabitModal,
}: AuthenticatedShellProps) {
  const location = useLocation();

  return (
    <AppShell onCreateHabit={onOpenCreateModal}>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={location.pathname}
          variants={PAGE_VARIANTS}
          initial="initial"
          animate="animate"
          exit="exit"
        >
          <Suspense fallback={<PageFallback />}>
            <Routes location={location}>
              <Route
                path="/"
                element={
                  <TodayPage onOpenCreateModal={onOpenCreateModal} onEditHabit={onEditHabit} />
                }
              />
              <Route path="/insights" element={<InsightsPage />} />
              <Route
                path="/habits"
                element={
                  <HabitsPage onOpenCreateModal={onOpenCreateModal} onEditHabit={onEditHabit} />
                }
              />
              <Route path="/habits/:id" element={<HabitDetailPage onEditHabit={onEditHabit} />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/settings" element={<SettingsPage />} />
              <Route path="/guide" element={<GuidePage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </motion.div>
      </AnimatePresence>

      <HabitFormModal
        open={habitModalOpen}
        onClose={onCloseHabitModal}
        editingHabit={editingHabit}
      />
    </AppShell>
  );
}

function RootEntry(props: AuthenticatedShellProps) {
  const { data: user, isPending } = useAuthUser();

  if (isPending) {
    return <FullScreenFallback />;
  }

  if (!user) {
    return (
      <Suspense fallback={<FullScreenFallback />}>
        <LandingPage />
      </Suspense>
    );
  }

  return <AuthenticatedShell {...props} />;
}

export function App() {
  const [habitModalOpen, setHabitModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<HabitWithStreakDto | null>(null);

  const openCreateModal = () => {
    setEditingHabit(null);
    setHabitModalOpen(true);
  };

  const openEditModal = (habit: HabitWithStreakDto) => {
    setEditingHabit(habit);
    setHabitModalOpen(true);
  };

  const closeHabitModal = () => {
    setHabitModalOpen(false);
    setEditingHabit(null);
  };

  const shellProps: AuthenticatedShellProps = {
    onOpenCreateModal: openCreateModal,
    onEditHabit: openEditModal,
    habitModalOpen,
    editingHabit,
    onCloseHabitModal: closeHabitModal,
  };

  useEffect(() => {
    void hydrateQueryCache(queryClient);
    return setupQueryCachePersistence(queryClient);
  }, []);

  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <AuthThemeSync />
              <PwaUpdateBanner />
              <BrowserRouter>
                <Routes>
                  <Route path="/" element={<RootEntry {...shellProps} />} />

                  <Route
                    path="/privacy"
                    element={
                      <Suspense fallback={<FullScreenFallback />}>
                        <PrivacyPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/terms"
                    element={
                      <Suspense fallback={<FullScreenFallback />}>
                        <TermsPage />
                      </Suspense>
                    }
                  />
                  <Route
                    path="/verify-email"
                    element={
                      <Suspense fallback={<FullScreenFallback />}>
                        <VerifyEmailPage />
                      </Suspense>
                    }
                  />

                  <Route
                    path="/login"
                    element={
                      <GuestRoute>
                        <LoginPage />
                      </GuestRoute>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <GuestRoute>
                        <RegisterPage />
                      </GuestRoute>
                    }
                  />
                  <Route
                    path="/forgot-password"
                    element={
                      <GuestRoute>
                        <Suspense fallback={<FullScreenFallback />}>
                          <ForgotPasswordPage />
                        </Suspense>
                      </GuestRoute>
                    }
                  />
                  <Route
                    path="/reset-password"
                    element={
                      <GuestRoute>
                        <Suspense fallback={<FullScreenFallback />}>
                          <ResetPasswordPage />
                        </Suspense>
                      </GuestRoute>
                    }
                  />

                  <Route
                    path="/*"
                    element={
                      <ProtectedRoute>
                        <AuthenticatedShell {...shellProps} />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </BrowserRouter>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
