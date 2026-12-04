import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { AuthThemeSync } from '@/api/auth';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui';
import { LoginPage } from '@/features/auth/LoginPage';
import { RegisterPage } from '@/features/auth/RegisterPage';
import { GuestRoute, ProtectedRoute } from '@/features/auth/RouteGuards';
import { SectionPlaceholder } from '@/features/common/SectionPlaceholder';
import { SettingsPage } from '@/features/settings/SettingsPage';
import { FoundationHomePage } from '@/features/today/FoundationHomePage';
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
  const [createModalOpen, setCreateModalOpen] = useState(false);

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
                      <AppShell onCreateHabit={() => setCreateModalOpen(true)}>
                        <Routes>
                          <Route
                            path="/"
                            element={
                              <FoundationHomePage
                                createModalOpen={createModalOpen}
                                onCloseCreateModal={() => setCreateModalOpen(false)}
                                onOpenCreateModal={() => setCreateModalOpen(true)}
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
                              <SectionPlaceholder
                                sliceLabel="Slice 2 · Quản lý thói quen"
                                title="Danh sách thói quen"
                                description="Màn hình quản lý thói quen đang theo dõi và đã lưu trữ (Archive/Khôi phục) sẽ được triển khai ở Slice 2."
                              />
                            }
                          />
                          <Route path="/settings" element={<SettingsPage />} />
                          <Route path="*" element={<Navigate to="/" replace />} />
                        </Routes>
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
