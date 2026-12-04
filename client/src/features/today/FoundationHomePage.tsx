import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  CheckCircle2,
  Droplets,
  Flame,
  BookOpen,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import type { HealthResponse } from '@oruva/shared';
import { Button, Card, Input, Modal, Skeleton, useToast } from '@/components/ui';

async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch('/api/v1/health');
  if (!response.ok) {
    throw new Error('Không thể kết nối tới máy chủ Oruva');
  }
  return (await response.json()) as HealthResponse;
}

const WEEK_DAYS = [
  { label: 'T2', date: '30', active: false },
  { label: 'T3', date: '1', active: false },
  { label: 'T4', date: '2', active: false },
  { label: 'T5', date: '3', active: false },
  { label: 'T6', date: '4', active: true },
  { label: 'T7', date: '5', active: false },
  { label: 'CN', date: '6', active: false },
];

const HEATMAP_SAMPLE = [
  0, 1, 2, 4, 3, 2, 4, 3, 4, 4, 2, 1, 3, 4, 4, 3, 2, 4, 4, 1, 3, 4, 3, 2, 4, 4, 3, 4,
];

export interface FoundationHomePageProps {
  createModalOpen: boolean;
  onCloseCreateModal: () => void;
  onOpenCreateModal: () => void;
}

export function FoundationHomePage({
  createModalOpen,
  onCloseCreateModal,
  onOpenCreateModal,
}: FoundationHomePageProps) {
  const { showToast } = useToast();
  const [sampleName, setSampleName] = useState('');
  const [sampleError, setSampleError] = useState<string | undefined>();

  const healthQuery = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
    retry: 1,
  });

  const handlePreviewSubmit = () => {
    if (!sampleName.trim()) {
      setSampleError('Tên thói quen không được để trống');
      return;
    }
    setSampleError(undefined);
    onCloseCreateModal();
    setSampleName('');
    showToast({
      tone: 'success',
      message: 'Khung Modal/Sheet & Toast đã sẵn sàng cho Slice 2.',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-text-secondary">Thứ Sáu, 4 Tháng 12</p>
          <h1 className="text-headline-lg mt-0.5 text-text-primary">Chào buổi tối, cùng giữ nhịp nhé</h1>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() =>
              showToast({
                tone: 'info',
                message: 'Toast hệ thống hoạt động mượt trên cả Desktop & Mobile.',
                actionLabel: 'Thử lại',
                onAction: () => {
                  void healthQuery.refetch();
                },
              })
            }
          >
            Thử Toast
          </Button>
          <Button variant="primary" size="sm" onClick={onOpenCreateModal}>
            Mở Modal mẫu
          </Button>
        </div>
      </div>

      {/* 7-day strip */}
      <div
        role="group"
        aria-label="Chọn ngày trong tuần"
        className="grid grid-cols-7 gap-1.5 sm:gap-2"
      >
        {WEEK_DAYS.map((day) => (
          <button
            key={`${day.label}-${day.date}`}
            type="button"
            aria-pressed={day.active}
            className={
              day.active
                ? 'flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-xl border border-accent bg-accent text-accent-on transition-colors'
                : 'flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-secondary transition-colors hover:border-border-hover hover:text-text-primary'
            }
          >
            <span className="text-[11px] font-semibold uppercase opacity-80">{day.label}</span>
            <span className="font-stat mt-0.5 text-sm font-semibold">{day.date}</span>
          </button>
        ))}
      </div>

      {/* Asymmetric 2-column layout on Desktop: minmax(0, 1fr) + 340px */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        {/* Left column: Habit list preview */}
        <section aria-label="Danh sách thói quen hôm nay" className="space-y-5">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h2 className="text-label-sm text-text-secondary">Cần làm · 2</h2>
              <span className="text-xs text-text-muted">Bố cục Foundation Slice 0</span>
            </div>

            <Card interactive className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--accent-primary-soft)',
                      color: 'var(--habit-sky)',
                    }}
                  >
                    <Droplets className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium text-text-primary">
                      Uống đủ nước
                    </p>
                    <p className="font-stat text-xs text-text-secondary">1.500 / 2.000 ml</p>
                  </div>
                </div>

                <span className="font-stat inline-flex shrink-0 items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak">
                  <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  12 ngày
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: '75%', backgroundColor: 'var(--habit-sky)' }}
                />
              </div>
            </Card>

            <Card interactive className="space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--accent-primary-soft)',
                      color: 'var(--habit-indigo)',
                    }}
                  >
                    <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-base font-medium text-text-primary">
                      Đọc sách buổi tối
                    </p>
                    <p className="font-stat text-xs text-text-secondary">10 / 20 trang</p>
                  </div>
                </div>

                <span className="font-stat inline-flex shrink-0 items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak">
                  <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  4 ngày
                </span>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div
                  className="h-full rounded-full transition-all duration-200"
                  style={{ width: '50%', backgroundColor: 'var(--habit-indigo)' }}
                />
              </div>
            </Card>
          </div>

          <div className="space-y-2.5">
            <h2 className="text-label-sm text-text-secondary">Đã hoàn thành · 1</h2>
            <Card variant="muted" className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-accent-on">
                  <CheckCircle2 className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
                </span>
                <p className="truncate text-base font-medium text-text-secondary line-through">
                  Thiền 10 phút buổi sáng
                </p>
              </div>
              <span className="font-stat inline-flex shrink-0 items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak">
                <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                19 ngày
              </span>
            </Card>
          </div>
        </section>

        {/* Right column (340px on Desktop): Progress + Mini Heatmap + System Health */}
        <aside aria-label="Tiến độ và trạng thái hệ thống" className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-headline-md text-text-primary">Tiến độ hôm nay</h2>
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Đang vào guồng
              </span>
            </div>

            <div className="flex items-center gap-4">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="var(--bg-surface-muted)"
                    strokeWidth="7"
                  />
                  <circle
                    cx="40"
                    cy="40"
                    r="34"
                    fill="none"
                    stroke="var(--accent-primary)"
                    strokeWidth="7"
                    strokeLinecap="round"
                    strokeDasharray={213.6}
                    strokeDashoffset={213.6 * (1 - 0.67)}
                  />
                </svg>
                <span className="font-stat absolute text-lg font-semibold text-text-primary">
                  67%
                </span>
              </div>

              <div className="min-w-0">
                <p className="font-stat text-sm font-semibold text-text-primary">4 / 6 thói quen</p>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Còn 2 mục tiêu nhỏ nữa là trọn vẹn ngày hôm nay.
                </p>
              </div>
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-text-primary">Nhịp 4 tuần gần đây</h2>
              <span className="font-stat text-xs text-text-muted">Heatmap 5 mức</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {HEATMAP_SAMPLE.map((level, idx) => (
                <div
                  key={idx}
                  className="aspect-square rounded-md"
                  style={{ backgroundColor: `var(--heatmap-${level})` }}
                  aria-label={`Mức độ ${level}`}
                />
              ))}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Activity className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="text-sm font-semibold text-text-primary">Kết nối hệ thống</h2>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void healthQuery.refetch()}
                aria-label="Kiểm tra lại kết nối"
              >
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              </Button>
            </div>

            {healthQuery.isPending ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ) : healthQuery.isError ? (
              <div className="rounded-xl bg-danger-soft px-3 py-2.5 text-xs text-danger">
                Không thể gọi <code className="font-stat">/api/v1/health</code>. Kiểm tra server
                backend.
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl bg-accent-soft px-3 py-2.5 text-xs font-medium text-accent">
                <span>API & PostgreSQL</span>
                <span className="font-stat uppercase">
                  {healthQuery.data.status} · {healthQuery.data.db}
                </span>
              </div>
            )}
          </Card>
        </aside>
      </div>

      <Modal
        open={createModalOpen}
        onClose={onCloseCreateModal}
        title="Tạo thói quen mới"
        description="Khung hộp thoại mẫu (Modal trên Desktop / Bottom Sheet trên Mobile)."
        footer={
          <>
            <Button variant="secondary" onClick={onCloseCreateModal}>
              Hủy
            </Button>
            <Button variant="primary" onClick={handlePreviewSubmit}>
              Lưu mẫu
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label="Tên thói quen"
            placeholder="Ví dụ: Uống 2.000 ml nước mỗi ngày"
            value={sampleName}
            onChange={(e) => {
              setSampleName(e.target.value);
              if (sampleError) setSampleError(undefined);
            }}
            error={sampleError}
            helperText="Biểu mẫu CRUD đầy đủ sẽ được kích hoạt ở Slice 2."
          />
        </div>
      </Modal>
    </div>
  );
}
