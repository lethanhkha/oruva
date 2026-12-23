import { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bot,
  CalendarClock,
  Check,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wand2,
} from 'lucide-react';
import type { AiCoachPriority, AiCoachSuggestionDto, UpdateHabitInput } from '@oruva/shared';
import { useHabits, useUpdateHabit } from '@/api/habits';
import { ApiError } from '@/api/http';
import { useAiCoachReport, useRefreshAiCoach } from '@/api/stats';
import { Button, Card, Skeleton, Tooltip, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';

const PRIORITY_STYLES: Record<AiCoachPriority, { label: string; badgeClass: string }> = {
  high: {
    label: 'Ưu tiên cao',
    badgeClass: 'bg-danger-soft text-danger',
  },
  medium: {
    label: 'Nên thử',
    badgeClass: 'bg-amber-500/12 text-amber-700 dark:text-amber-300',
  },
  low: {
    label: 'Gợi ý thêm',
    badgeClass: 'bg-accent-soft text-accent',
  },
};

export function AiHabitCoachCard() {
  const { showToast } = useToast();
  const reportQuery = useAiCoachReport(21);
  const refreshMutation = useRefreshAiCoach(21);
  const activeHabitsQuery = useHabits(false);
  const updateHabitMutation = useUpdateHabit();
  const [appliedIndices, setAppliedIndices] = useState<number[]>([]);
  const [applyingIdx, setApplyingIdx] = useState<number | null>(null);
  const data = reportQuery.data;

  const handleApplyAction = async (idx: number, suggestion: AiCoachSuggestionDto) => {
    if (!suggestion.action || !suggestion.habitName) return;
    const targetHabit = (activeHabitsQuery.data ?? []).find(
      (h) => h.name.trim().toLowerCase() === suggestion.habitName!.trim().toLowerCase(),
    );
    if (!targetHabit) {
      showToast({
        tone: 'error',
        message: `Không tìm thấy thói quen "${suggestion.habitName}" để áp dụng tự động.`,
      });
      return;
    }

    const patch: UpdateHabitInput = {};
    if (suggestion.action.type === 'adjust_target' && suggestion.action.targetValue) {
      patch.targetValue = suggestion.action.targetValue;
    } else if (suggestion.action.type === 'change_time_of_day' && suggestion.action.timeOfDay) {
      patch.timeOfDay = suggestion.action.timeOfDay;
    } else if (
      suggestion.action.type === 'switch_to_weekly_target' &&
      suggestion.action.weeklyTarget
    ) {
      patch.frequencyType = 'weekly_target';
      patch.weeklyTarget = suggestion.action.weeklyTarget;
    } else if (
      (suggestion.action.type === 'add_schedule_day' ||
        suggestion.action.type === 'remove_schedule_day') &&
      suggestion.action.scheduleDays
    ) {
      patch.frequencyType = 'specific_days';
      patch.scheduleDays = suggestion.action.scheduleDays;
    }

    if (Object.keys(patch).length === 0) return;

    setApplyingIdx(idx);
    try {
      await updateHabitMutation.mutateAsync({ id: targetHabit.id, data: patch });
      setAppliedIndices((prev) => (prev.includes(idx) ? prev : [...prev, idx]));
      showToast({
        tone: 'success',
        message: `Đã áp dụng đề xuất cho "${targetHabit.name}".`,
      });
    } catch (err) {
      showToast({
        tone: 'error',
        message: err instanceof ApiError ? err.message : 'Không thể áp dụng đề xuất.',
      });
    } finally {
      setApplyingIdx(null);
    }
  };

  const handleRefresh = async () => {
    try {
      const updated = await refreshMutation.mutateAsync();
      showToast({
        tone: 'success',
        message:
          updated.source === 'ai' || updated.source === 'gemini'
            ? 'Trợ lý Oruva AI đã cập nhật phân tích mới nhất.'
            : 'Đã làm mới phân tích thống kê thông minh.',
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể làm mới phân tích lúc này. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const formattedTime = data
    ? new Intl.DateTimeFormat('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      }).format(new Date(data.generatedAt))
    : null;

  return (
    <Card padding="lg" className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Sparkles className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-headline-md text-text-primary">Trợ lý Oruva AI</h2>
              {data && (
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold',
                    data.source === 'ai' || data.source === 'gemini'
                      ? 'bg-accent-soft text-accent'
                      : 'bg-surface-muted text-text-secondary',
                  )}
                >
                  <Bot className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                  {data.source === 'ai' || data.source === 'gemini'
                    ? 'Oruva AI'
                    : 'Phân tích thông minh'}
                </span>
              )}
              <Tooltip
                align="start"
                ariaLabel="Giải thích Trợ lý Oruva AI"
                content="Phân tích dữ liệu 21 ngày gần nhất (thứ, buổi, chuỗi và ghi chú) bằng Oruva AI kèm cơ chế dự phòng thống kê thông minh. Kết quả được lưu cache theo ngày."
              />
            </div>
            <p className="mt-0.5 text-xs text-text-secondary">
              Nhận xét phong độ, phát hiện điểm rơi thói quen và đề xuất điều chỉnh lịch phù hợp
              {formattedTime ? ` · Cập nhật ${formattedTime}` : ''}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          loading={refreshMutation.isPending}
          disabled={reportQuery.isPending}
          onClick={() => void handleRefresh()}
          className="shrink-0 self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
          <span>Làm mới phân tích</span>
        </Button>
      </div>

      {/* Loading */}
      {reportQuery.isPending && !data && (
        <div className="space-y-3">
          <Skeleton className="h-20 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            <Skeleton className="h-36 w-full rounded-xl" />
            <Skeleton className="h-36 w-full rounded-xl" />
          </div>
        </div>
      )}

      {/* Error */}
      {reportQuery.isError && !data && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft p-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Không thể tải phân tích từ Trợ lý Oruva AI.</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void reportQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Thử lại</span>
          </Button>
        </div>
      )}

      {/* Populated */}
      {data && (
        <>
          {/* Headline & Summary Banner */}
          <div className="rounded-xl border border-accent/25 bg-accent-soft/35 p-4">
            <p className="text-sm font-semibold text-text-primary">{data.headline}</p>
            <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">{data.summary}</p>
          </div>

          {/* Diagnostic Strip: Strongest / Weakest Weekday & Time of Day */}
          {(data.strongestWeekday ||
            data.weakestWeekday ||
            data.strongestTimeOfDay ||
            data.weakestTimeOfDay) && (
            <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {data.strongestWeekday && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
                    <span>Thứ mạnh nhất</span>
                    <TrendingUp
                      className="h-3.5 w-3.5 text-accent"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-stat mt-1 text-base font-semibold text-text-primary">
                    {data.strongestWeekday.label}{' '}
                    <span className="text-xs font-semibold text-accent">
                      ({data.strongestWeekday.completionRate}%)
                    </span>
                  </p>
                </div>
              )}

              {data.weakestWeekday && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
                    <span>Thứ hay bỏ lỡ</span>
                    <TrendingDown
                      className="h-3.5 w-3.5 text-danger"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="font-stat mt-1 text-base font-semibold text-text-primary">
                    {data.weakestWeekday.label}{' '}
                    <span className="text-xs font-semibold text-danger">
                      ({data.weakestWeekday.completionRate}%)
                    </span>
                  </p>
                </div>
              )}

              {data.strongestTimeOfDay && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
                    <span>Buổi hiệu quả nhất</span>
                    <CalendarClock
                      className="h-3.5 w-3.5 text-accent"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                    {data.strongestTimeOfDay.label}{' '}
                    <span className="font-stat text-xs font-semibold text-accent">
                      ({data.strongestTimeOfDay.completionRate}%)
                    </span>
                  </p>
                </div>
              )}

              {data.weakestTimeOfDay && (
                <div className="rounded-xl border border-border-subtle bg-surface p-3">
                  <div className="flex items-center justify-between text-[11px] font-medium text-text-muted">
                    <span>Buổi dễ rớt nhịp</span>
                    <CalendarClock
                      className="h-3.5 w-3.5 text-amber-500"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-1 truncate text-sm font-semibold text-text-primary">
                    {data.weakestTimeOfDay.label}{' '}
                    <span className="font-stat text-xs font-semibold text-amber-600 dark:text-amber-400">
                      ({data.weakestTimeOfDay.completionRate}%)
                    </span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 2-Column Insights + Suggestions */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left (5/12): Highlights & Drop-off patterns */}
            <div className="space-y-3.5 lg:col-span-5">
              {data.highlights.length > 0 && (
                <div className="space-y-2 rounded-xl border border-border-subtle bg-surface p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text-secondary uppercase">
                    <CheckCircle2
                      className="h-3.5 w-3.5 text-accent"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Điểm sáng nổi bật</span>
                  </h3>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-text-secondary">
                    {data.highlights.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {data.dropoffPatterns.length > 0 && (
                <div className="space-y-2 rounded-xl border border-border-subtle bg-surface p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text-secondary uppercase">
                    <AlertTriangle
                      className="h-3.5 w-3.5 text-amber-500"
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                    <span>Điểm rơi cần chú ý</span>
                  </h3>
                  <ul className="space-y-1.5 text-xs leading-relaxed text-text-secondary">
                    {data.dropoffPatterns.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <span
                          className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right (7/12): Actionable Schedule Suggestions */}
            <div className="space-y-2.5 lg:col-span-7">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-text-secondary uppercase">
                <Lightbulb className="h-3.5 w-3.5 text-accent" strokeWidth={2} aria-hidden="true" />
                <span>Đề xuất điều chỉnh lịch cụ thể</span>
              </h3>
              <div className="space-y-2.5">
                {data.suggestions.map((suggestion, idx) => {
                  const priorityMeta = PRIORITY_STYLES[suggestion.priority];
                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-border-subtle bg-surface p-3.5 transition-colors hover:border-border-hover"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-semibold text-text-primary">
                          {suggestion.title}
                        </p>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {suggestion.habitName && (
                            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-text-secondary">
                              {suggestion.habitName}
                            </span>
                          )}
                          <span
                            className={cn(
                              'rounded-full px-2 py-0.5 text-[11px] font-semibold',
                              priorityMeta.badgeClass,
                            )}
                          >
                            {priorityMeta.label}
                          </span>
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-text-secondary">
                        {suggestion.detail}
                      </p>
                      {suggestion.action && suggestion.habitName && (
                        <div className="mt-2.5 flex justify-end">
                          <Button
                            variant={appliedIndices.includes(idx) ? 'ghost' : 'secondary'}
                            size="sm"
                            loading={applyingIdx === idx}
                            disabled={appliedIndices.includes(idx)}
                            onClick={() => void handleApplyAction(idx, suggestion)}
                          >
                            {appliedIndices.includes(idx) ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                                <span>Đã áp dụng</span>
                              </>
                            ) : (
                              <>
                                <Wand2 className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} />
                                <span>{suggestion.action.label}</span>
                              </>
                            )}
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}
    </Card>
  );
}
