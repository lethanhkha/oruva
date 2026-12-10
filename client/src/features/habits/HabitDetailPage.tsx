import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  MessageSquareText,
  Pencil,
  RefreshCw,
  Trophy,
} from 'lucide-react';
import type { HabitWithStreakDto } from '@oruva/shared';
import { useHabitStats } from '@/api/stats';
import { HeatmapGrid, type HeatmapCellItem } from '@/components/habits/HeatmapGrid';
import { Button, Card, Skeleton, Tooltip } from '@/components/ui';
import {
  formatScheduleLabel,
  formatViNumber,
  formatViShortDate,
  HABIT_COLOR_META,
  HABIT_ICON_MAP,
  HABIT_TIME_OF_DAY_META,
} from '@/lib/habitVisuals';

export interface HabitDetailPageProps {
  onEditHabit: (habit: HabitWithStreakDto) => void;
}

export function HabitDetailPage({ onEditHabit }: HabitDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const detailQuery = useHabitStats(id, 6);
  const data = detailQuery.data;

  const heatmapCells = useMemo<HeatmapCellItem[]>(() => {
    if (!data) return [];
    const unitSuffix = data.habit.unit ? ` ${data.habit.unit}` : '';
    return data.heatmap.map((day) => {
      let detail: string;
      if (data.habit.type === 'measurable') {
        detail =
          day.value > 0
            ? `${formatViNumber(day.value)} / ${formatViNumber(day.targetSnapshot)}${unitSuffix} (${day.percentage}%)`
            : day.isScheduled
              ? 'Chưa ghi nhận tiến độ'
              : 'Ngày nghỉ theo lịch';
      } else {
        detail = day.completed
          ? day.isScheduled
            ? 'Đã hoàn thành'
            : 'Hoàn thành thưởng ngày nghỉ (+1)'
          : day.isScheduled
            ? 'Chưa hoàn thành'
            : 'Ngày nghỉ theo lịch';
      }

      return {
        date: day.date,
        level: day.level,
        tooltipTitle: formatViShortDate(day.date),
        tooltipDetail: day.note ? `${detail} · Ghi chú: ${day.note}` : detail,
      };
    });
  }, [data]);

  const handleEdit = () => {
    if (!data) return;
    onEditHabit({
      ...data.habit,
      streak: data.streak,
    });
  };

  return (
    <div className="space-y-5">
      {/* Back navigation */}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl px-2 text-sm font-semibold text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
          <span>Quay lại</span>
        </button>

        {data && (
          <Button variant="secondary" size="sm" onClick={handleEdit}>
            <Pencil className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Chỉnh sửa</span>
          </Button>
        )}
      </div>

      {/* 1. Loading State */}
      {detailQuery.isPending && (
        <div className="space-y-5">
          <Card className="flex items-center gap-4">
            <Skeleton className="h-14 w-14 rounded-2xl" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-6 w-1/2" />
              <Skeleton className="h-4 w-1/3" />
            </div>
          </Card>
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Card key={idx} className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-8 w-20" />
              </Card>
            ))}
          </div>
          <Card className="space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </Card>
        </div>
      )}

      {/* 2. Error / 404 State */}
      {!detailQuery.isPending && detailQuery.isError && (
        <Card className="border-danger/30 bg-danger-soft">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} />
              <div>
                <p className="text-sm font-semibold text-danger">
                  Không tìm thấy hoặc không thể tải thói quen
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {detailQuery.error instanceof Error
                    ? detailQuery.error.message
                    : 'Thói quen có thể đã bị xóa hoặc bạn không có quyền truy cập.'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => void detailQuery.refetch()}>
                <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
              <Link to="/habits">
                <Button variant="primary" size="sm">
                  Về danh sách
                </Button>
              </Link>
            </div>
          </div>
        </Card>
      )}

      {/* 3 & 4. Populated (with clean empty note if 0 completed days) */}
      {data && (
        <>
          {/* Hero Habit Card */}
          {(() => {
            const colorMeta = HABIT_COLOR_META[data.habit.colorToken];
            const Icon = HABIT_ICON_MAP[data.habit.iconName].icon;
            const unitSuffix = data.habit.unit ? ` ${data.habit.unit}` : '';

            return (
              <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-4">
                  <span
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl"
                    style={{ backgroundColor: colorMeta.softBg, color: colorMeta.cssVar }}
                  >
                    <Icon className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="text-headline-lg text-text-primary">{data.habit.name}</h1>
                      {data.habit.isArchived && (
                        <span className="rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-semibold text-text-muted">
                          Đã lưu trữ
                        </span>
                      )}
                    </div>
                    {data.habit.description && (
                      <p className="mt-1 text-sm text-text-secondary">{data.habit.description}</p>
                    )}
                    <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-full bg-surface-muted px-2.5 py-1 font-medium text-text-secondary">
                        Lịch: {formatScheduleLabel(data.habit.scheduleDays)}
                      </span>
                      <span className="font-stat rounded-full bg-surface-muted px-2.5 py-1 font-medium text-text-secondary">
                        {data.habit.type === 'measurable'
                          ? `Mục tiêu: ${formatViNumber(data.habit.targetValue)}${unitSuffix} (mỗi lần +${formatViNumber(data.habit.stepValue)})`
                          : 'Loại: Đánh dấu xong'}
                      </span>
                      {data.habit.timeOfDay !== 'anytime' && (
                        <span className="rounded-full bg-accent-soft px-2.5 py-1 font-medium text-accent">
                          Khung giờ: {HABIT_TIME_OF_DAY_META[data.habit.timeOfDay].label}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })()}

          {/* 4 Balanced KPI Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                  <span>Chuỗi hiện tại</span>
                  <Tooltip
                    align="start"
                    ariaLabel="Giải thích Chuỗi hiện tại"
                    content="Chuỗi ngày liên tiếp tính theo Chuỗi thông minh: ngày nghỉ theo lịch không làm đứt chuỗi, và hôm nay chưa bấm cũng chưa bị mất chuỗi."
                  />
                </span>
                <Flame className="h-4 w-4 text-streak" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.streak.current}{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">Ngày nghỉ theo lịch không làm gãy chuỗi</p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Chuỗi dài nhất
                </span>
                <Trophy className="h-4 w-4 text-streak" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.streak.longest}{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">Kỷ lục duy trì liên tiếp tốt nhất</p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Tỷ lệ 30 ngày
                </span>
                <CalendarCheck2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.completionRate30d}%
              </p>
              <p className="text-xs text-text-muted">
                <span className="font-stat">
                  {data.completedDays30d} / {data.scheduledDays30d}
                </span>{' '}
                ngày có lịch gần đây
              </p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Tổng ngày xong
                </span>
                <CheckCircle2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.totalCompletedDays}{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">Tích lũy từ lúc bắt đầu theo dõi</p>
            </Card>
          </div>

          {/* Individual 6-month Heatmap */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-headline-md text-text-primary">
                  Bản đồ nhiệt riêng — 6 tháng
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {data.totalCompletedDays > 0
                    ? 'Theo dõi lịch sử hoàn thành và tiến độ từng ngày của thói quen này'
                    : 'Chưa có lượt check-in nào cho thói quen này. Hãy bắt đầu ngay từ màn Hôm nay!'}
                </p>
              </div>
              {data.totalCompletedDays === 0 && (
                <Link to="/">
                  <Button variant="secondary" size="sm">
                    Check-in hôm nay
                  </Button>
                </Link>
              )}
            </div>

            <HeatmapGrid
              cells={heatmapCells}
              ariaLabel={`Bản đồ nhiệt 6 tháng của ${data.habit.name}`}
            />
          </Card>

          {/* Recent check-in notes */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MessageSquareText
                  className="h-5 w-5 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-headline-md text-text-primary">Nhật ký ghi chú gần đây</h2>
                  <p className="text-xs text-text-secondary">
                    Ngữ cảnh ngắn bạn đã lưu kèm trong các lần check-in
                  </p>
                </div>
              </div>
              {data.recentNotes.length > 0 && (
                <span className="font-stat rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-secondary">
                  {data.recentNotes.length} ghi chú
                </span>
              )}
            </div>

            {data.recentNotes.length === 0 ? (
              <p className="rounded-xl bg-surface-muted/60 px-3.5 py-3 text-xs text-text-muted">
                Chưa có ghi chú nào cho thói quen này. Bấm biểu tượng ghi chú trên màn hình Hôm nay
                để lưu lại cảm nhận hoặc kết quả ngắn mỗi ngày.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.recentNotes.map((entry) => {
                  const unitSuffix = data.habit.unit ? ` ${data.habit.unit}` : '';
                  const progressLabel =
                    data.habit.type === 'measurable'
                      ? `${formatViNumber(entry.value)} / ${formatViNumber(entry.targetSnapshot)}${unitSuffix}`
                      : entry.completed
                        ? 'Đã hoàn thành'
                        : 'Chưa hoàn thành';

                  return (
                    <div
                      key={entry.logDate}
                      className="flex flex-col gap-1.5 rounded-xl border border-border-subtle bg-surface px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-sm text-text-primary">{entry.note}</p>
                        <p className="font-stat text-xs text-text-muted">
                          {formatViShortDate(entry.logDate)}
                        </p>
                      </div>
                      <span
                        className={
                          entry.completed
                            ? 'font-stat shrink-0 self-start rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent sm:self-center'
                            : 'font-stat shrink-0 self-start rounded-full bg-surface-muted px-2.5 py-0.5 text-xs font-medium text-text-secondary sm:self-center'
                        }
                      >
                        {progressLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
