import { useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MotionConfig } from 'motion/react';
import { AppShell } from '@/components/layout/AppShell';
import { ToastProvider } from '@/components/ui';
import { ThemeProvider } from '@/hooks/useTheme';
import { FoundationHomePage } from '@/features/today/FoundationHomePage';
import { SectionPlaceholder } from '@/features/common/SectionPlaceholder';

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
            <BrowserRouter>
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
                  <Route
                    path="/settings"
                    element={
                      <SectionPlaceholder
                        sliceLabel="Slice 1 · Tài khoản & Cài đặt"
                        title="Cài đặt cá nhân"
                        description="Màn hình hồ sơ, múi giờ Asia/Ho_Chi_Minh, đồng bộ giao diện Sáng/Tối và đổi mật khẩu sẽ được triển khai ở Slice 1."
                      />
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </AppShell>
            </BrowserRouter>
          </ToastProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
}

export default App;
