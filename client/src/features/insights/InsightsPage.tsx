import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  ChevronRight,
  Flame,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import type { StatsRange } from '@oruva/shared';
import { useStatsOverview } from '@/api/stats';
import { HeatmapGrid, type HeatmapCellItem } from '@/components/habits/HeatmapGrid';
import { Button, Card, Skeleton } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatViShortDate, HABIT_COLOR_META, HABIT_ICON_MAP } from '@/lib/habitVisuals';

export function InsightsPage() {
  const [range, setRange] = useState<StatsRange>('week');
  const [hoveredBarKey, setHoveredBarKey] = useState<string | null>(null);
  const statsQuery = useStatsOverview(range, 6);
  const data = statsQuery.data;

  const heatmapCells = useMemo<HeatmapCellItem[]>(() => {
    if (!data) return [];
    return data.heatmap.map((day) => {
      const detail =
        day.scheduledCount > 0
          ? `${day.completedCount}/${day.scheduledCount} thói quen (${day.percentage}%)`
          : day.completedCount > 0
            ? `Hoàn thành thêm ${day.completedCount} thói quen ngày nghỉ`
            : 'Không có lịch cố định';
      return {
        date: day.date,
        level: day.level,
        tooltipTitle: formatViShortDate(day.date),
        tooltipDetail: detail,
      };
    });
  }, [data]);

  const hasAnyActivity =
    data !== undefined &&
    (data.summary.activeHabitsCount > 0 &&
      (data.summary.totalCompletedCheckins > 0 ||
        data.heatmap.some((d) => d.completedCount > 0)));

  return (
    <div className="space-y-6">
      {/* Header + Segmented Range Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-medium text-text-secondary">
            Bức tranh kỷ luật & tiến độ theo thời gian
          </p>
          <h1 className="text-headline-lg mt-0.5 text-text-primary">Thống kê & Heatmap</h1>
        </div>

        <div
          role="tablist"
          aria-label="Khoảng thời gian thống kê"
          className="inline-flex self-start rounded-xl border border-border-subtle bg-surface p-1 sm:self-auto"
        >
          {(
            [
              { value: 'week', label: 'Tuần này' },
              { value: 'month', label: 'Tháng này' },
            ] as const
          ).map((option) => {
            const active = range === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setRange(option.value)}
                className={cn(
                  'min-h-[40px] cursor-pointer rounded-lg px-4 text-sm font-semibold transition-colors',
                  active
                    ? 'bg-accent text-accent-on'
                    : 'text-text-secondary hover:text-text-primary',
                )}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 1. Loading State */}
      {statsQuery.isPending && !data && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <Card key={idx} className="space-y-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-36" />
              </Card>
            ))}
          </div>
          <Card className="space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </Card>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </Card>
            <Card className="space-y-3">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </Card>
          </div>
        </div>
      )}

      {/* 2. Error State */}
      {statsQuery.isError && !data && (
        <Card className="border-danger/30 bg-danger-soft">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} />
              <div>
                <p className="text-sm font-semibold text-danger">
                  Không thể tải dữ liệu thống kê
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {statsQuery.error instanceof Error
                    ? statsQuery.error.message
                    : 'Vui lòng kiểm tra kết nối mạng và thử lại.'}
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void statsQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Tải lại</span>
            </Button>
          </div>
        </Card>
      )}

      {/* 3. Empty State */}
      {data && !hasAnyActivity && (
        <Card className="flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <BarChart3 className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <h2 className="text-headline-md mt-4 text-text-primary">
            Chưa có dữ liệu check-in để vẽ biểu đồ
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-text-secondary">
            Check-in vài ngày đầu tiên để Oruva vẽ bản đồ nhiệt Heatmap, tính Smart Streak và xếp
            hạng thói quen đều đặn nhất cho bạn.
          </p>
          <Link to="/" className="mt-5">
            <Button variant="primary" size="md">
              <span>Quay về Hôm nay</span>
              <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            </Button>
          </Link>
        </Card>
      )}

      {/* 4. Populated State */}
      {data && hasAnyActivity && (
        <>
          {/* 3 KPI Cards */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Tỷ lệ hoàn thành
                </span>
                <TrendingUp className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.summary.completionRate}%
              </p>
              <p className="text-xs text-text-muted">
                {range === 'week' ? 'Trong tuần này' : 'Trong tháng này'} ·{' '}
                <span className="font-stat">{data.summary.totalCompletedCheckins}</span> lượt hoàn
                thành
              </p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">Ngày đạt 100%</span>
                <CalendarCheck2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.summary.perfectDays}{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">
                Hoàn thành trọn vẹn toàn bộ lịch trong ngày
              </p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Chuỗi dài nhất
                </span>
                <Flame className="h-4 w-4 text-streak" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                {data.summary.longestStreak}{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">
                Kỷ lục Smart Streak trên{' '}
                <span className="font-stat">{data.summary.activeHabitsCount}</span> thói quen
              </p>
            </Card>
          </div>

          {/* 6-Month Heatmap */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-headline-md text-text-primary">Bản đồ nhiệt 6 tháng</h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Mỗi ô thể hiện tỷ lệ hoàn thành các thói quen có lịch trong ngày đó
                </p>
              </div>
              <span className="font-stat rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-secondary">
                {data.heatmap.length} ngày gần nhất
              </span>
            </div>

            <HeatmapGrid cells={heatmapCells} ariaLabel="Bản đồ nhiệt 6 tháng gần nhất" />
          </Card>

          {/* Bottom 2-column grid: Bar chart + Top Habits */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Bar Chart */}
            <Card className="flex flex-col justify-between gap-4">
              <div>
                <h2 className="text-headline-md text-text-primary">
                  {range === 'week' ? 'Tỷ lệ theo thứ trong tuần' : 'Tỷ lệ theo tuần trong tháng'}
                </h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {range === 'week'
                    ? 'Theo dõi ngày nào trong tuần bạn duy trì phong độ tốt nhất'
                    : 'So sánh mức độ đều đặn qua từng tuần của tháng hiện tại'}
                </p>
              </div>

              <div
                className="flex h-52 items-end justify-between gap-2 pt-4"
                role="list"
                aria-label="Biểu đồ tỷ lệ hoàn thành"
              >
                {data.dailySeries.map((bar) => {
                  const isHovered = hoveredBarKey === bar.key;
                  const barHeight = bar.percentage > 0 ? Math.max(8, bar.percentage) : 4;

                  return (
                    <div
                      key={bar.key}
                      role="listitem"
                      onMouseEnter={() => setHoveredBarKey(bar.key)}
                      onMouseLeave={() => setHoveredBarKey(null)}
                      className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                    >
                      <span
                        className={cn(
                          'font-stat text-[11px] font-semibold transition-colors',
                          isHovered || bar.percentage === 100
                            ? 'text-accent'
                            : 'text-text-secondary',
                        )}
                      >
                        {bar.scheduledCount > 0 || bar.completedCount > 0
                          ? `${bar.percentage}%`
                          : '—'}
                      </span>

                      <div className="flex h-32 w-full max-w-[44px] items-end rounded-lg bg-surface-muted p-1">
                        <motion.div
                          initial={{ height: 0 }}
                          animate={{ height: `${barHeight}%` }}
                          transition={{ duration: 0.3, ease: 'easeOut' }}
                          className={cn(
                            'w-full rounded-md transition-colors',
                            bar.percentage === 0
                              ? 'bg-border-subtle'
                              : bar.percentage >= 76
                                ? 'bg-accent'
                                : 'bg-accent/70',
                          )}
                          title={`${bar.label} (${bar.sublabel}): ${bar.completedCount}/${bar.scheduledCount} (${bar.percentage}%)`}
                        />
                      </div>

                      <div className="text-center">
                        <p className="text-xs font-semibold text-text-primary">{bar.label}</p>
                        <p className="font-stat text-[10px] text-text-muted">{bar.sublabel}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>

            {/* Top Habits Ranking */}
            <Card className="space-y-4">
              <div>
                <h2 className="text-headline-md text-text-primary">Thói quen đều đặn nhất</h2>
                <p className="mt-0.5 text-xs text-text-secondary">
                  Chạm vào một thói quen để xem Heatmap và chuỗi ngày chi tiết
                </p>
              </div>

              <div className="space-y-2.5">
                {data.topHabits.map((habit, index) => {
                  const colorMeta = HABIT_COLOR_META[habit.colorToken];
                  const Icon = HABIT_ICON_MAP[habit.iconName].icon;

                  return (
                    <Link
                      key={habit.id}
                      to={`/habits/${habit.id}`}
                      className="group flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-3 transition-colors hover:border-border-hover hover:bg-surface-muted/50"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="font-stat w-5 shrink-0 text-center text-xs font-semibold text-text-muted">
                          #{index + 1}
                        </span>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: colorMeta.softBg, color: colorMeta.cssVar }}
                        >
                          <Icon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-text-primary group-hover:text-accent">
                            {habit.name}
                          </p>
                          <div className="mt-0.5 flex items-center gap-2 text-xs text-text-muted">
                            <span className="font-stat inline-flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3 text-accent" strokeWidth={2} />
                              {habit.completedDays}/{habit.scheduledDays} ngày
                            </span>
                            {habit.streak.current > 0 && (
                              <span className="font-stat inline-flex items-center gap-0.5 text-streak">
                                <Flame className="h-3 w-3" strokeWidth={2} />
                                {habit.streak.current} ngày
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-stat rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                          {habit.completionRate}%
                        </span>
                        <ChevronRight
                          className="h-4 w-4 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-text-primary"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
