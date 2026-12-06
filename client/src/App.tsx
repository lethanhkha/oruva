import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { HabitWithStreakDto } from '@oruva/shared';
import { AuthThemeSync } from '@/api/auth';
import { HabitFormModal } from '@/components/habits/HabitFormModal';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { GuestRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { GuidePage } from '@/features/guide/GuidePage';
import { HabitDetailPage } from '@/features/habits/HabitDetailPage';
import { HabitsPage } from '@/features/habits/HabitsPage';
import { InsightsPage } from '@/features/insights/InsightsPage';
import { ProfilePage } from '@/features/profile/ProfilePage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TodayPage } from '@/features/today/TodayPage';
import { ThemeProvider } from '@/hooks/useTheme';
import { PAGE_VARIANTS } from '@/lib/motion';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

interface AnimatedRoutesProps {
  onOpenCreateModal: () => void;
  onEditHabit: (habit: HabitWithStreakDto) => void;
}

function AnimatedRoutes({ onOpenCreateModal, onEditHabit }: AnimatedRoutesProps) {
  const location = useLocation();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={location.pathname}
        variants={PAGE_VARIANTS}
        initial="initial"
        animate="animate"
        exit="exit"
      >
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
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </motion.div>
    </AnimatePresence>
  );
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

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <ToastProvider>
            <AuthThemeSync />
            <BrowserRouter>
              <Routes>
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
                  path="/*"
                  element={
                    <ProtectedRoute>
                      <AppShell onCreateHabit={openCreateModal}>
                        <AnimatedRoutes
                          onOpenCreateModal={openCreateModal}
                          onEditHabit={openEditModal}
                        />

                        <HabitFormModal
                          open={habitModalOpen}
                          onClose={closeHabitModal}
                          editingHabit={editingHabit}
                        />
                      </AppShell>
                    </ProtectedRoute>
                  }
                />
              </Routes>
            </BrowserRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
