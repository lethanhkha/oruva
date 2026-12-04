import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import type { HabitWithStreakDto } from '@oruva/shared';
import { AuthThemeSync } from '@/api/auth';
import { HabitFormModal } from '@/components/habits/HabitFormModal';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { GuestRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { SectionPlaceholder } from '@/features/common/SectionPlaceholder';
import { HabitsPage } from '@/features/habits/HabitsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { TodayPage } from '@/features/today/TodayPage';
import { ThemeProvider } from '@/hooks/useTheme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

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
                        <Routes>
                          <Route
                            path="/"
                            element={
                              <TodayPage
                                onOpenCreateModal={openCreateModal}
                                onEditHabit={openEditModal}
                              />
                            }
                          />
                          <Route
                            path="/insights"
                            element={
                              <SectionPlaceholder
                                sliceLabel="Slice 4 · Smart Streak & Heatmap"
                                title="Thống kê & Heatmap"
                                description="Màn hình biểu đồ tỷ lệ hoàn thành tuần/tháng, KPI tabular-nums và lịch Heatmap 5 cấp độ màu sẽ được triển khai ở Slice 4."
                              />
                            }
                          />
                          <Route
                            path="/habits"
                            element={
                              <HabitsPage
                                onOpenCreateModal={openCreateModal}
                                onEditHabit={openEditModal}
                              />
                            }
                          />
                          <Route path="/settings" element={<SettingsPage />} />
                          <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>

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
