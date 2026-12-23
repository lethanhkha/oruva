import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Flame,
  Plus,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  addDaysToDateString,
  getIsoWeekday,
  getWeekDateStrings,
  type HabitWithStreakDto,
} from '@oruva/shared';
import { useAuthUser } from '@/api/auth';
import { useToday, useUpsertHabitLog } from '@/api/habits';
import { useStatsOverview } from '@/api/stats';
import { HeatmapGrid, type HeatmapCellItem } from '@/components/habits/HeatmapGrid';
import { QuickTemplateChips } from '@/components/habits/QuickTemplateChips';
import { TodayHabitCard } from '@/components/habits/TodayHabitCard';
import { OnboardingWizardModal } from '@/components/onboarding/OnboardingWizardModal';
import { Button, Card, Skeleton, Tooltip, useToast } from '@/components/ui';
import { useTodayDate } from '@/hooks/useTodayDate';
import { cn } from '@/lib/cn';
import {
  formatVietnameseFullDate,
  formatViShortDate,
  getGreetingByHour,
  HABIT_TIME_OF_DAY_META,
  TIME_OF_DAY_ORDER,
  WEEKDAY_OPTIONS,
} from '@/lib/habitVisuals';
import { AnimatedNumber } from '@/lib/motion';
import { EASE_OUT_EXPO, SPRING_NAV } from '@/lib/motionConfig';

export interface TodayPageProps {
  onOpenCreateModal: () => void;
  onEditHabit: (habit: HabitWithStreakDto) => void;
}

const RING_RADIUS = 34;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function getEncouragementCopy(percentage: number, scheduledCount: number, isToday: boolean) {
  if (scheduledCount === 0) {
    return {
      badge: 'Ngày nhẹ nhàng',
      message: isToday
        ? 'Hôm nay không có thói quen cố định. Bạn vẫn có thể check-in thêm nếu muốn!'
        : 'Ngày này không có thói quen cố định trong lịch lặp.',
    };
  }
  if (percentage === 0) {
    return {
      badge: 'Khởi đầu mới',
      message: 'Hoàn thành thói quen đầu tiên để bắt đầu đà tích cực hôm nay nhé.',
    };
  }
  if (percentage < 50) {
    return {
      badge: 'Đã vào nhịp',
      message: 'Khởi động rất tốt! Tiếp tục từng bước nhỏ là đủ tạo khác biệt.',
    };
  }
  if (percentage < 100) {
    return {
      badge: 'Sắp trọn vẹn',
      message: 'Chỉ còn một chút nữa thôi là hoàn thành trọn vẹn mục tiêu trong ngày!',
    };
  }
  return {
    badge: 'Trọn vẹn 100%',
    message: 'Xuất sắc! Bạn đã hoàn thành toàn bộ thói quen trong ngày hôm nay.',
  };
}

export function TodayPage({ onOpenCreateModal, onEditHabit }: TodayPageProps) {
  const { data: user } = useAuthUser();
  const { showToast } = useToast();

  const userTimezone = user?.timezone ?? 'Asia/Ho_Chi_Minh';
  const todayDate = useTodayDate(userTimezone);

  const [selectedDate, setSelectedDate] = useState<string>(todayDate);
  const prevTodayRef = useRef<string>(todayDate);

  useEffect(() => {
    if (prevTodayRef.current !== todayDate) {
      if (selectedDate === prevTodayRef.current) {
        setSelectedDate(todayDate);
      }
      prevTodayRef.current = todayDate;
    }
  }, [todayDate, selectedDate]);
  const [showOtherHabits, setShowOtherHabits] = useState(false);
  const [onboardingClosed, setOnboardingClosed] = useState(false);

  const todayQuery = useToday(selectedDate);
  const miniStatsQuery = useStatsOverview('week', 2);

  const shouldShowOnboarding = useMemo(() => {
    if (onboardingClosed || !user || todayQuery.isPending || !todayQuery.data) return false;
    if (todayQuery.data.totalActiveHabits > 0) return false;
    try {
      return localStorage.getItem(`oruva:onboarding-dismissed:${user.id}`) !== '1';
    } catch {
      return true;
    }
  }, [onboardingClosed, user, todayQuery.isPending, todayQuery.data]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"]')) return;

      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault();
        onOpenCreateModal();
      } else if (event.key === 't' || event.key === 'T') {
        event.preventDefault();
        setSelectedDate(todayDate);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setSelectedDate((prev) => addDaysToDateString(prev, -1));
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        setSelectedDate((prev) => {
          const next = addDaysToDateString(prev, 1);
          return next <= todayDate ? next : prev;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onOpenCreateModal, todayDate]);

  const miniHeatmapCells = useMemo<HeatmapCellItem[]>(() => {
    const raw = miniStatsQuery.data?.heatmap ?? [];
    // Take the latest 8 full weeks (56 days, Monday-aligned from start of heatmap)
    const remainder = raw.length % 7;
    const totalFullCols = Math.floor(raw.length / 7);
    const keepCols = Math.min(8, totalFullCols + (remainder > 0 ? 1 : 0));
    const startIdx = Math.max(0, raw.length - (keepCols * 7 - (remainder > 0 ? 7 - remainder : 0)));
    return raw.slice(startIdx).map((day) => ({
      date: day.date,
      level: day.level,
      tooltipTitle: formatViShortDate(day.date),
      tooltipDetail:
        day.scheduledCount > 0
          ? `${day.completedCount}/${day.scheduledCount} thói quen (${day.percentage}%)`
          : day.completedCount > 0
            ? `Thưởng +${day.completedCount} thói quen ngày nghỉ`
            : 'Không có lịch cố định',
    }));
  }, [miniStatsQuery.data]);

  const upsertLog = useUpsertHabitLog({
    onRollbackError: (error, variables) => {
      showToast({
        tone: 'error',
        message: error.message || 'Không thể lưu check-in. Đã khôi phục trạng thái cũ.',
        actionLabel: 'Thử lại',
        onAction: () => {
          upsertLog.mutate(variables);
        },
      });
    },
  });

  const weekDates = useMemo(() => getWeekDateStrings(selectedDate), [selectedDate]);
  const isViewingToday = selectedDate === todayDate;

  const handleUpdateValue = (habitId: string, nextValue: number) => {
    const allItems = [
      ...(todayQuery.data?.scheduledHabits ?? []),
      ...(todayQuery.data?.otherHabits ?? []),
    ];
    const targetItem = allItems.find((item) => item.habit.id === habitId);
    const previousValue = targetItem?.log.value ?? 0;
    const targetDateForUndo = selectedDate;

    upsertLog.mutate(
      {
        habitId,
        date: targetDateForUndo,
        value: nextValue,
      },
      {
        onSuccess: () => {
          if (targetItem) {
            showToast({
              tone: 'info',
              message: `Đã cập nhật "${targetItem.habit.name}".`,
              actionLabel: 'Hoàn tác',
              onAction: () => {
                upsertLog.mutate({
                  habitId,
                  date: targetDateForUndo,
                  value: previousValue,
                });
              },
            });
          }
        },
      },
    );
  };

  const handleUpdateNote = (habitId: string, currentValue: number, nextNote: string | null) => {
    upsertLog.mutate({
      habitId,
      date: selectedDate,
      value: currentValue,
      note: nextNote,
    });
  };

  const handleShiftWeek = (deltaWeeks: number) => {
    const candidate = addDaysToDateString(selectedDate, deltaWeeks * 7);
    if (candidate > todayDate) {
      setSelectedDate(todayDate);
      return;
    }
    setSelectedDate(candidate);
  };

  const data = todayQuery.data;
  const todoHabits = useMemo(
    () => (data ? data.scheduledHabits.filter((item) => !item.log.completed) : []),
    [data],
  );
  const completedHabits = useMemo(
    () => (data ? data.scheduledHabits.filter((item) => item.log.completed) : []),
    [data],
  );
  const otherHabits = data?.otherHabits ?? [];

  const summary = data?.summary ?? { completedCount: 0, scheduledCount: 0, percentage: 0 };
  const encouragement = getEncouragementCopy(
    summary.percentage,
    summary.scheduledCount,
    isViewingToday,
  );

  const bestCurrentStreak = useMemo(() => {
    if (!data) return 0;
    const all = [...data.scheduledHabits, ...data.otherHabits];
    return all.reduce((max, item) => Math.max(max, item.habit.streak.current), 0);
  }, [data]);

  const activeStreakCount = useMemo(() => {
    if (!data) return 0;
    const all = [...data.scheduledHabits, ...data.otherHabits];
    return all.filter((item) => item.habit.streak.current > 0).length;
  }, [data]);

  const strokeDashoffset = RING_CIRCUMFERENCE * (1 - summary.percentage / 100);

  return (
    <div className="space-y-5">
      {/* Header row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-text-secondary">
            <span>{formatVietnameseFullDate(selectedDate)}</span>
            {!isViewingToday && (
              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                <span>Đang xem ngày trước</span>
                <Tooltip
                  side="bottom"
                  align="start"
                  ariaLabel="Giải thích đánh dấu ngày trước"
                  content="Bạn có thể đánh dấu bổ sung cho các ngày đã qua mà không làm ảnh hưởng đến tiến độ hôm nay."
                />
              </span>
            )}
          </p>
          <h1 className="text-headline-lg mt-0.5 text-text-primary">
            {getGreetingByHour(user?.displayName)}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          {!isViewingToday && (
            <Button variant="secondary" size="sm" onClick={() => setSelectedDate(todayDate)}>
              Về hôm nay
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={onOpenCreateModal}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Tạo mới</span>
          </Button>
        </div>
      </div>

      {/* 7-day selector strip */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        <button
          type="button"
          onClick={() => handleShiftWeek(-1)}
          aria-label="Tuần trước"
          className="flex min-h-[56px] w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-secondary transition-colors hover:border-border-hover hover:text-text-primary"
        >
          <ChevronLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>

        <div
          role="group"
          aria-label="Chọn ngày trong tuần"
          className="grid flex-1 grid-cols-7 gap-1 sm:gap-2"
        >
          {weekDates.map((dateStr) => {
            const isoWeekday = getIsoWeekday(dateStr);
            const weekdayMeta = WEEKDAY_OPTIONS[isoWeekday - 1]!;
            const dayNum = Number(dateStr.split('-')[2]);
            const isSelected = dateStr === selectedDate;
            const isToday = dateStr === todayDate;
            const isFuture = dateStr > todayDate;

            return (
              <button
                key={dateStr}
                type="button"
                disabled={isFuture}
                aria-label={`${weekdayMeta.full}, ngày ${dayNum}`}
                aria-pressed={isSelected}
                onClick={() => setSelectedDate(dateStr)}
                className={cn(
                  'relative flex min-h-[56px] cursor-pointer flex-col items-center justify-center rounded-xl border transition-colors',
                  isSelected
                    ? 'border-transparent text-accent-on'
                    : isFuture
                      ? 'cursor-not-allowed border-border-subtle bg-surface-muted/60 text-text-muted opacity-50'
                      : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary',
                )}
              >
                {isSelected && (
                  <motion.span
                    layoutId="today-weekday-active"
                    transition={SPRING_NAV}
                    className="absolute inset-0 rounded-xl bg-accent"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 text-[11px] font-semibold uppercase opacity-80">
                  {weekdayMeta.short}
                </span>
                <span className="font-stat relative z-10 mt-0.5 text-sm font-semibold">
                  {dayNum}
                </span>
                {isToday && (
                  <span
                    className={cn(
                      'relative z-10 mt-0.5 h-1 w-1 rounded-full',
                      isSelected ? 'bg-accent-on' : 'bg-accent',
                    )}
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => handleShiftWeek(1)}
          disabled={weekDates[6]! >= todayDate}
          aria-label="Tuần sau"
          className="flex min-h-[56px] w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-secondary transition-colors hover:border-border-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ChevronRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
        </button>
      </div>

      {/* Main 2-column Desktop layout (minmax(0, 1fr) + 350–380px sticky right panel) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px] xl:grid-cols-[minmax(0,1fr)_380px]">
        {/* Left column: Habit check-in list */}
        <section aria-label="Danh sách thói quen trong ngày" className="space-y-5">
          {/* 1. Loading State */}
          {todayQuery.isPending && !data && (
            <div className="space-y-3">
              <Skeleton className="h-4 w-32" />
              {Array.from({ length: 4 }).map((_, idx) => (
                <Card key={idx} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-10 w-10 rounded-xl" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-1/2" />
                      <Skeleton className="h-3 w-1/3" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* 2. Error State */}
          {todayQuery.isError && !data && (
            <Card className="border-danger/30 bg-danger-soft">
              <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
                <div className="flex items-start gap-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} />
                  <div>
                    <p className="text-sm font-semibold text-danger">
                      Không thể tải dữ liệu ngày hôm nay
                    </p>
                    <p className="mt-0.5 text-xs text-text-secondary">
                      {todayQuery.error instanceof Error
                        ? todayQuery.error.message
                        : 'Vui lòng kiểm tra kết nối mạng và thử lại.'}
                    </p>
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => void todayQuery.refetch()}>
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Thử lại</span>
                </Button>
              </div>
            </Card>
          )}

          {/* 3. Empty State (User has zero active habits) */}
          {data && data.totalActiveHabits === 0 && (
            <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <CalendarDays className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h2 className="text-headline-md mt-4 text-text-primary">
                Bắt đầu thói quen đầu tiên cùng Oruva
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-text-secondary">
                Chạm nhanh vào một gợi ý bên dưới để thêm ngay vào lịch hôm nay, hoặc tự thiết lập
                mục tiêu riêng của bạn.
              </p>

              <div className="mt-5">
                <QuickTemplateChips />
              </div>

              <Button variant="primary" size="md" onClick={onOpenCreateModal} className="mt-5">
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Tự tạo thói quen</span>
              </Button>
            </Card>
          )}

          {/* 4. Populated State */}
          {data && data.totalActiveHabits > 0 && (
            <>
              {/* CẦN LÀM */}
              {todoHabits.length > 0 &&
                (() => {
                  const hasTimeOfDayGroups = todoHabits.some(
                    (item) => item.habit.timeOfDay !== 'anytime',
                  );

                  if (!hasTimeOfDayGroups) {
                    return (
                      <div className="space-y-2.5">
                        <h2 className="text-label-sm text-text-secondary">
                          Cần làm · {todoHabits.length}
                        </h2>
                        <div className="space-y-2.5">
                          <AnimatePresence initial={false}>
                            {todoHabits.map((item) => (
                              <TodayHabitCard
                                key={item.habit.id}
                                item={item}
                                onUpdateValue={handleUpdateValue}
                                onUpdateNote={(id, nextNote) =>
                                  handleUpdateNote(id, item.log.value, nextNote)
                                }
                                onEditHabit={onEditHabit}
                              />
                            ))}
                          </AnimatePresence>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-4">
                      <h2 className="text-label-sm text-text-secondary">
                        Cần làm · {todoHabits.length}
                      </h2>
                      {TIME_OF_DAY_ORDER.map((slot) => {
                        const groupItems = todoHabits.filter(
                          (item) => item.habit.timeOfDay === slot,
                        );
                        if (groupItems.length === 0) return null;
                        const slotMeta = HABIT_TIME_OF_DAY_META[slot];
                        const SlotIcon = slotMeta.icon;

                        return (
                          <div key={slot} className="space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
                              <SlotIcon
                                className="h-3.5 w-3.5 text-accent"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>
                                {slotMeta.label} · {groupItems.length}
                              </span>
                            </div>
                            <div className="space-y-2.5">
                              <AnimatePresence initial={false}>
                                {groupItems.map((item) => (
                                  <TodayHabitCard
                                    key={item.habit.id}
                                    item={item}
                                    onUpdateValue={handleUpdateValue}
                                    onUpdateNote={(id, nextNote) =>
                                      handleUpdateNote(id, item.log.value, nextNote)
                                    }
                                    onEditHabit={onEditHabit}
                                  />
                                ))}
                              </AnimatePresence>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}

              {/* Scheduled empty on this specific weekday */}
              {data.scheduledHabits.length === 0 && (
                <Card className="py-8 text-center">
                  <p className="text-base font-semibold text-text-primary">
                    Không có thói quen cố định vào ngày này
                  </p>
                  <p className="mt-1 text-sm text-text-secondary">
                    Ngày nghỉ theo lịch sẽ không làm gãy chuỗi Streak của bạn.
                  </p>
                </Card>
              )}

              {/* ĐÃ HOÀN THÀNH */}
              {completedHabits.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-label-sm text-text-secondary">
                    Đã hoàn thành · {completedHabits.length}
                  </h2>
                  <div className="grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                    <AnimatePresence initial={false}>
                      {completedHabits.map((item) => (
                        <TodayHabitCard
                          key={item.habit.id}
                          item={item}
                          onUpdateValue={handleUpdateValue}
                          onUpdateNote={(id, nextNote) =>
                            handleUpdateNote(id, item.log.value, nextNote)
                          }
                          onEditHabit={onEditHabit}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              )}

              {/* KHÔNG CÓ LỊCH HÔM NAY (Collapsible for optional bonus check-in) */}
              {otherHabits.length > 0 && (
                <div className="space-y-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowOtherHabits((prev) => !prev)}
                    aria-expanded={showOtherHabits}
                    className="flex w-full cursor-pointer items-center justify-between rounded-xl px-1 py-1.5 text-left text-text-muted transition-colors hover:text-text-primary"
                  >
                    <span className="text-label-sm">
                      Không có lịch hôm nay · {otherHabits.length}
                    </span>
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 transition-transform duration-150',
                        showOtherHabits && 'rotate-180',
                      )}
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                  </button>

                  {showOtherHabits && (
                    <div className="space-y-2.5">
                      {otherHabits.map((item) => (
                        <TodayHabitCard
                          key={item.habit.id}
                          item={item}
                          onUpdateValue={handleUpdateValue}
                          onUpdateNote={(id, nextNote) =>
                            handleUpdateNote(id, item.log.value, nextNote)
                          }
                          onEditHabit={onEditHabit}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* Right column (350–380px sticky on Desktop): Daily Progress Ring + Streak Summary + Mini Heatmap */}
        <aside aria-label="Tiến độ và chuỗi ngày" className="space-y-4 lg:sticky lg:top-[84px]">
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-headline-md text-text-primary">
                {isViewingToday ? 'Tiến độ hôm nay' : 'Tiến độ ngày chọn'}
              </h2>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent">
                <Sparkles className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {encouragement.badge}
              </span>
            </div>

            {todayQuery.isPending && !data ? (
              <div className="flex items-center gap-4">
                <Skeleton className="h-20 w-20 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-28" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
                  {summary.scheduledCount > 0 && summary.percentage === 100 && (
                    <motion.span
                      aria-hidden="true"
                      initial={{ scale: 0.9, opacity: 0.5 }}
                      animate={{ scale: [1, 1.14, 1], opacity: [0.45, 0, 0.45] }}
                      transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                      className="absolute inset-0 rounded-full border-2 border-accent/50"
                    />
                  )}
                  <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
                    <circle
                      cx="40"
                      cy="40"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="var(--bg-surface-muted)"
                      strokeWidth="7"
                    />
                    <motion.circle
                      cx="40"
                      cy="40"
                      r={RING_RADIUS}
                      fill="none"
                      stroke="var(--accent-primary)"
                      strokeWidth="7"
                      strokeLinecap="round"
                      strokeDasharray={RING_CIRCUMFERENCE}
                      initial={false}
                      animate={{ strokeDashoffset }}
                      transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
                    />
                  </svg>
                  <AnimatedNumber
                    value={summary.percentage}
                    suffix="%"
                    className="font-stat absolute text-lg font-semibold text-text-primary"
                  />
                </div>

                <div className="min-w-0">
                  <p className="font-stat text-sm font-semibold text-text-primary">
                    {summary.completedCount} / {summary.scheduledCount} thói quen
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                    {encouragement.message}
                  </p>
                </div>
              </div>
            )}
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-text-primary">Nhịp chuỗi hiện tại</h2>
                <Tooltip
                  side="top"
                  align="start"
                  ariaLabel="Giải thích Chuỗi thông minh"
                  content="Chuỗi ngày liên tiếp không bị đứt vào ngày nghỉ theo lịch. Nếu bạn làm thêm vào ngày nghỉ, chuỗi được thưởng +1 ngày!"
                />
              </div>
              <span className="inline-flex items-center gap-1 rounded-full bg-streak-soft px-2.5 py-0.5 text-xs font-medium text-streak">
                <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                Chuỗi thông minh
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl bg-surface-muted p-3">
                <p className="text-xs text-text-secondary">Chuỗi cao nhất</p>
                <p className="font-stat mt-1 text-xl font-semibold text-text-primary">
                  {bestCurrentStreak}{' '}
                  <span className="text-xs font-medium text-text-muted">ngày</span>
                </p>
              </div>
              <div className="rounded-xl bg-surface-muted p-3">
                <p className="text-xs text-text-secondary">Đang giữ chuỗi</p>
                <p className="font-stat mt-1 text-xl font-semibold text-text-primary">
                  {activeStreakCount}{' '}
                  <span className="text-xs font-medium text-text-muted">thói quen</span>
                </p>
              </div>
            </div>

            <p className="text-xs leading-relaxed text-text-muted">
              Ngày nghỉ theo lịch lặp sẽ không làm gãy chuỗi; làm thêm vào ngày nghỉ được thưởng +1
              ngày.
            </p>
          </Card>

          {/* Mini Heatmap 8 tuần */}
          <Card className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-semibold text-text-primary">Nhịp 8 tuần gần nhất</h2>
                <Tooltip
                  side="top"
                  align="start"
                  ariaLabel="Giải thích biểu đồ 8 tuần"
                  content="Mỗi ô vuông là 1 ngày. Ô càng đậm màu nghĩa là ngày đó bạn hoàn thành càng nhiều thói quen."
                />
              </div>
              <Link
                to="/insights"
                className="inline-flex items-center gap-0.5 text-xs font-semibold text-accent transition-colors hover:text-accent-hover"
              >
                <span>Thống kê</span>
                <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>

            {miniStatsQuery.isPending && !miniStatsQuery.data ? (
              <Skeleton className="h-32 w-full rounded-xl" />
            ) : miniStatsQuery.isError ? (
              <p className="text-xs text-text-muted">Không thể tải bản đồ nhiệt thu gọn.</p>
            ) : (
              <HeatmapGrid
                cells={miniHeatmapCells}
                compact
                showMonthLabels={false}
                showLegend
                ariaLabel="Bản đồ nhiệt thu gọn 8 tuần gần nhất"
              />
            )}
          </Card>
        </aside>
      </div>

      {user && (
        <OnboardingWizardModal
          open={shouldShowOnboarding}
          userId={user.id}
          displayName={user.displayName}
          onClose={() => setOnboardingClosed(true)}
        />
      )}
    </div>
  );
}
