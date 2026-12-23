import { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  MessageSquareText,
  Pencil,
  RefreshCw,
  Shield,
  ShieldCheck,
  Trophy,
} from 'lucide-react';
import type { HabitWithStreakDto } from '@oruva/shared';
import { useActivateStreakFreeze } from '@/api/habits';
import { ApiError } from '@/api/http';
import { useHabitStats } from '@/api/stats';
import { HeatmapGrid, type HeatmapCellItem } from '@/components/habits/HeatmapGrid';
import { Button, Card, Skeleton, Tooltip, useToast } from '@/components/ui';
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
  const { showToast } = useToast();
  const detailQuery = useHabitStats(id, 6);
  const activateFreezeMutation = useActivateStreakFreeze();
  const data = detailQuery.data;

  const heatmapCells = useMemo<HeatmapCellItem[]>(() => {
    if (!data) return [];
    const unitSuffix = data.habit.unit ? ` ${data.habit.unit}` : '';
    return data.heatmap.map((day) => {
      let detail: string;
      if (day.isFrozen && !day.completed) {
        detail = 'Đã dùng Lá chắn bảo vệ chuỗi';
      } else if (data.habit.type === 'measurable') {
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

  const handleActivateFreeze = async () => {
    if (!data || !data.streakFreeze.canFreeze || !data.streakFreeze.eligibleDate) return;
    try {
      const result = await activateFreezeMutation.mutateAsync({
        habitId: data.habit.id,
        date: data.streakFreeze.eligibleDate,
      });
      showToast({
        tone: 'success',
        message: `Đã dùng Lá chắn bảo vệ ngày ${formatViShortDate(result.freezeDate)}! Chuỗi hiện tại: ${result.streak.current} ngày.`,
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể kích hoạt Lá chắn bảo vệ chuỗi. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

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
                      {data.habit.reminderTime && (
                        <span className="font-stat inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 font-medium text-text-secondary">
                          <Bell
                            className="h-3 w-3 text-accent"
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                          Nhắc lúc {data.habit.reminderTime}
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
                <span className="text-xs font-semibold tracking-wide uppercase">Tỷ lệ 30 ngày</span>
                <CalendarCheck2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">{data.completionRate30d}%</p>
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

          {/* Streak Freeze Card */}
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5">
              <span
                className={
                  data.streakFreeze.canFreeze
                    ? 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400'
                    : 'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-text-secondary'
                }
              >
                {data.streakFreeze.frozenDates.length > 0 ? (
                  <ShieldCheck className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                ) : (
                  <Shield className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
                )}
              </span>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-text-primary">
                    Lá chắn bảo vệ chuỗi (Streak Freeze)
                  </h2>
                  <span
                    className={
                      data.streakFreeze.quota.remaining > 0
                        ? 'font-stat rounded-full bg-sky-500/12 px-2.5 py-0.5 text-xs font-semibold text-sky-600 dark:text-sky-400'
                        : 'font-stat rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger'
                    }
                  >
                    Còn {data.streakFreeze.quota.remaining}/{data.streakFreeze.quota.monthlyLimit}{' '}
                    lượt tháng này
                  </span>
                </div>

                {data.streakFreeze.canFreeze && data.streakFreeze.eligibleDate ? (
                  <p className="text-xs text-text-secondary">
                    Phát hiện ngày bỏ lỡ gần nhất:{' '}
                    <strong className="font-semibold text-text-primary">
                      {formatViShortDate(data.streakFreeze.eligibleDate)}
                    </strong>
                    . Dùng 1 lượt Lá chắn để nối lại chuỗi
                    {data.streakFreeze.projectedStreak !== null && (
                      <>
                        {' '}
                        lên{' '}
                        <strong className="font-stat font-semibold text-accent">
                          {data.streakFreeze.projectedStreak} ngày
                        </strong>
                      </>
                    )}
                    .
                  </p>
                ) : data.streakFreeze.blockedReason === 'QUOTA_EXCEEDED' ? (
                  <p className="text-xs text-danger">
                    Bạn đã dùng hết {data.streakFreeze.quota.monthlyLimit}/
                    {data.streakFreeze.quota.monthlyLimit} lượt Lá chắn trong tháng này. Lượt mới sẽ
                    được cấp lại vào đầu tháng sau.
                  </p>
                ) : data.streakFreeze.blockedReason === 'HABIT_ARCHIVED' ? (
                  <p className="text-xs text-text-muted">
                    Khôi phục thói quen này nếu bạn muốn sử dụng Lá chắn bảo vệ chuỗi.
                  </p>
                ) : (
                  <p className="text-xs text-text-secondary">
                    Chuỗi của bạn đang an toàn — không có ngày bỏ lỡ gần đây nào cần bảo vệ.
                  </p>
                )}

                {data.streakFreeze.frozenDates.length > 0 && (
                  <p className="text-[11px] text-text-muted">
                    Đã bảo vệ {data.streakFreeze.frozenDates.length} ngày:{' '}
                    {data.streakFreeze.frozenDates
                      .slice(0, 3)
                      .map((d) => formatViShortDate(d))
                      .join(', ')}
                    {data.streakFreeze.frozenDates.length > 3 ? '…' : ''}
                  </p>
                )}
              </div>
            </div>

            <Button
              variant={data.streakFreeze.canFreeze ? 'primary' : 'secondary'}
              size="sm"
              loading={activateFreezeMutation.isPending}
              disabled={!data.streakFreeze.canFreeze}
              onClick={() => void handleActivateFreeze()}
              className="shrink-0 self-start sm:self-center"
            >
              <Shield className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
              <span>
                {data.streakFreeze.canFreeze && data.streakFreeze.eligibleDate
                  ? `Dùng Lá chắn (${formatViShortDate(data.streakFreeze.eligibleDate)})`
                  : data.streakFreeze.blockedReason === 'QUOTA_EXCEEDED'
                    ? 'Đã hết lượt tháng này'
                    : 'Không cần bảo vệ'}
              </span>
            </Button>
          </Card>

          {/* Individual 6-month Heatmap */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-headline-md text-text-primary">Bản đồ nhiệt riêng — 6 tháng</h2>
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
