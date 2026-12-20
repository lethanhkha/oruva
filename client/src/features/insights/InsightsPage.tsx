import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Flame,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import type { StatsRange } from '@oruva/shared';
import { useAuthUser } from '@/api/auth';
import { useStatsOverview } from '@/api/stats';
import { DataPortabilityControls } from '@/components/data/DataPortabilityControls';
import { MilestonesSection } from '@/components/gamification/MilestonesSection';
import { HeatmapGrid, type HeatmapCellItem } from '@/components/habits/HeatmapGrid';
import { AiHabitCoachCard } from '@/components/insights/AiHabitCoachCard';
import { ShareProgressButton } from '@/components/insights/ShareProgressButton';
import { Button, Card, Skeleton, Tooltip } from '@/components/ui';
import { AnimatedNumber } from '@/lib/motion';
import { EASE_OUT_EXPO, SPRING_NAV } from '@/lib/motionConfig';
import { cn } from '@/lib/cn';
import { formatViShortDate, HABIT_COLOR_META, HABIT_ICON_MAP } from '@/lib/habitVisuals';

function renderDeltaBadge(delta: number, suffix = '') {
  const formatted = delta > 0 ? `+${delta}${suffix}` : `${delta}${suffix}`;
  const toneClass =
    delta > 0
      ? 'bg-accent-soft text-accent'
      : delta < 0
        ? 'bg-danger-soft text-danger'
        : 'bg-surface-muted text-text-muted';

  return (
    <span className={cn('font-stat rounded-full px-2 py-0.5 text-[11px] font-semibold', toneClass)}>
      {formatted}
    </span>
  );
}

export function InsightsPage() {
  const [range, setRange] = useState<StatsRange>('week');
  const [offset, setOffset] = useState(0);
  const [hoveredBarKey, setHoveredBarKey] = useState<string | null>(null);
  const { data: user } = useAuthUser();
  const statsQuery = useStatsOverview(range, 6, offset);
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
    <div className="space-y-5">
      {/* Header + Segmented Range Toggle */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-headline-lg text-text-primary">Thống kê & Heatmap</h1>
          <p className="mt-0.5 text-sm text-text-secondary">
            Bức tranh kỷ luật & tiến độ thói quen theo thời gian
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {data && data.summary.activeHabitsCount > 0 && (
            <ShareProgressButton
              displayName={user?.displayName ?? 'Bạn'}
              completionRate={data.summary.completionRate}
              bestStreak={data.summary.longestStreak}
              totalCheckins={data.summary.totalCompletedCheckins}
              periodLabel={data.period.label}
            />
          )}
          {data && data.summary.activeHabitsCount > 0 && (
            <div className="inline-flex items-center gap-1 rounded-xl border border-border-subtle bg-surface p-1">
              <button
                type="button"
                onClick={() => setOffset((prev) => Math.max(-52, prev - 1))}
                disabled={offset <= -52}
                aria-label={range === 'week' ? 'Tuần trước' : 'Tháng trước'}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
              <span className="font-stat px-2 text-xs font-semibold text-text-primary sm:text-sm">
                {data.period.label}
              </span>
              <button
                type="button"
                onClick={() => setOffset((prev) => Math.min(0, prev + 1))}
                disabled={offset >= 0}
                aria-label={range === 'week' ? 'Tuần sau' : 'Tháng sau'}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </button>
              {offset < 0 && (
                <button
                  type="button"
                  onClick={() => setOffset(0)}
                  className="cursor-pointer rounded-lg bg-accent-soft px-2.5 py-1.5 text-xs font-semibold text-accent transition-colors hover:bg-accent hover:text-accent-on"
                >
                  Về hiện tại
                </button>
              )}
            </div>
          )}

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
                  onClick={() => {
                    setRange(option.value);
                    setOffset(0);
                  }}
                  className={cn(
                    'relative min-h-[40px] cursor-pointer rounded-lg px-4 text-sm font-semibold transition-colors',
                    active
                      ? 'text-accent-on'
                      : 'text-text-secondary hover:text-text-primary',
                  )}
                >
                  {active && (
                    <motion.span
                      layoutId="insights-range-active"
                      transition={SPRING_NAV}
                      className="absolute inset-0 rounded-lg bg-accent"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Xuất & Khôi phục dữ liệu (luôn hiển thị kể cả khi tài khoản mới chưa có check-in) */}
      <DataPortabilityControls variant="bar" />

      {/* 1. Loading State */}
      {statsQuery.isPending && !data && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <Card key={idx} className="space-y-3">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-8 w-20" />
                <Skeleton className="h-3 w-32" />
              </Card>
            ))}
          </div>
          <Card className="space-y-3">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-40 w-full rounded-xl" />
          </Card>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <Card className="space-y-3 lg:col-span-7">
              <Skeleton className="h-5 w-44" />
              <Skeleton className="h-44 w-full rounded-xl" />
            </Card>
            <Card className="space-y-3 lg:col-span-5">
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
          {/* 4 Balanced KPI Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Tỷ lệ hoàn thành
                </span>
                <TrendingUp className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                <AnimatedNumber value={data.summary.completionRate} suffix="%" />
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                {renderDeltaBadge(data.comparison.completionRateDelta, '%')}
                <span>{range === 'week' ? 'so với tuần trước' : 'so với tháng trước'}</span>
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                  <span>Ngày đạt 100%</span>
                  <Tooltip
                    ariaLabel="Giải thích Ngày đạt 100%"
                    content="Số ngày bạn hoàn thành toàn bộ các thói quen có lịch lặp trong ngày đó."
                  />
                </span>
                <CalendarCheck2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                <AnimatedNumber value={data.summary.perfectDays} />{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                {renderDeltaBadge(data.comparison.perfectDaysDelta, ' ngày')}
                <span>{range === 'week' ? 'so với tuần trước' : 'so với tháng trước'}</span>
              </div>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold tracking-wide uppercase">
                  <span>Chuỗi dài nhất</span>
                  <Tooltip
                    ariaLabel="Giải thích Chuỗi dài nhất"
                    content="Kỷ lục Chuỗi thông minh dài nhất: ngày nghỉ theo lịch không làm đứt chuỗi, làm thêm ngày nghỉ được +1."
                  />
                </span>
                <Flame className="h-4 w-4 text-streak" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                <AnimatedNumber value={data.summary.longestStreak} />{' '}
                <span className="text-sm font-medium text-text-muted">ngày</span>
              </p>
              <p className="text-xs text-text-muted">Kỷ lục chuỗi ngày duy trì tốt nhất</p>
            </Card>

            <Card className="space-y-2">
              <div className="flex items-center justify-between text-text-secondary">
                <span className="text-xs font-semibold tracking-wide uppercase">
                  Lượt hoàn thành
                </span>
                <CheckCircle2
                  className="h-4 w-4 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </div>
              <p className="text-stat-lg font-stat text-text-primary">
                <AnimatedNumber value={data.summary.totalCompletedCheckins} />
              </p>
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                {renderDeltaBadge(data.comparison.completedCheckinsDelta)}
                <span>{range === 'week' ? 'so với tuần trước' : 'so với tháng trước'}</span>
              </div>
            </Card>
          </div>

          {/* Oruva AI Habit Coach */}
          <AiHabitCoachCard />

          {/* 6-Month Heatmap */}
          <Card className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-headline-md text-text-primary">Lịch màu 6 tháng</h2>
                  <Tooltip
                    align="start"
                    ariaLabel="Giải thích Lịch màu 6 tháng"
                    content="Mỗi ô vuông là 1 ngày trong 6 tháng qua. Màu sắc thể hiện 5 mức từ 0% (nhạt nhất) đến 76–100% (đậm nhất)."
                  />
                </div>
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

          {/* Bottom 2-column grid (7/5): Bar chart + Top Habits */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Bar Chart */}
            <Card className="flex flex-col justify-between gap-4 lg:col-span-7">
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
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
                          style={{ height: `${barHeight}%`, originY: 1 }}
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
            <Card className="space-y-4 lg:col-span-5">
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

          {/* Gamification: Huy hiệu & Cột mốc */}
          <MilestonesSection layout="wide" />
        </>
      )}
    </div>
  );
}
