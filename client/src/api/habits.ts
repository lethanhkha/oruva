import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ActivateStreakFreezeResponseDto,
  CreateHabitInput,
  HabitWithStreakDto,
  TodayHabitItemDto,
  TodayResponseDto,
  UpdateHabitInput,
  UpsertLogResponseDto,
} from '@oruva/shared';
import { ApiError, apiFetch } from './http';
import { STATS_QUERY_KEY } from './stats';
import { isOfflineOrNetworkError, offlineQueue, type OfflineQueueItem } from '@/lib/offlineQueue';

export const HABITS_QUERY_KEY = ['habits'] as const;
export const TODAY_QUERY_KEY = ['today'] as const;

export function habitsQueryKey(archived: boolean) {
  return [...HABITS_QUERY_KEY, { archived }] as const;
}

export function todayQueryKey(date: string) {
  return [...TODAY_QUERY_KEY, date] as const;
}

export function useHabits(archived: boolean) {
  return useQuery({
    queryKey: habitsQueryKey(archived),
    queryFn: async () => {
      const res = await apiFetch<{ habits: HabitWithStreakDto[] }>(
        `/api/v1/habits?archived=${archived ? 'true' : 'false'}`,
      );
      return res.habits;
    },
  });
}

export function useToday(date: string) {
  return useQuery({
    queryKey: todayQueryKey(date),
    queryFn: async () => {
      const response = await apiFetch<TodayResponseDto>(
        `/api/v1/today?date=${encodeURIComponent(date)}`,
      );
      const pendingItems = await offlineQueue.list();
      const pendingForDate = pendingItems.filter((item) => item.date === date);
      if (pendingForDate.length === 0) {
        return response;
      }

      const pendingByHabit = new Map(pendingForDate.map((item) => [item.habitId, item]));
      const isToday = response.date === response.todayDate;
      const overlayList = (list: TodayHabitItemDto[]) =>
        list.map((entry) => {
          const queued = pendingByHabit.get(entry.habit.id);
          return queued
            ? applyOptimisticItemUpdate(entry, queued.value, isToday, queued.note)
            : entry;
        });

      const nextScheduled = overlayList(response.scheduledHabits);
      const nextOther = overlayList(response.otherHabits);
      const completedCount = nextScheduled.filter((item) => item.log.completed).length;
      const scheduledCount = nextScheduled.length;
      const percentage =
        scheduledCount === 0 ? 0 : Math.round((completedCount / scheduledCount) * 100);

      return {
        ...response,
        scheduledHabits: nextScheduled,
        otherHabits: nextOther,
        summary: {
          completedCount,
          scheduledCount,
          percentage,
        },
      };
    },
    placeholderData: (previousData) => previousData,
  });
}

export function useCreateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateHabitInput) =>
      apiFetch<{ habit: HabitWithStreakDto }>('/api/v1/habits', {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useUpdateHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: UpdateHabitInput }) =>
      apiFetch<{ habit: HabitWithStreakDto }>(`/api/v1/habits/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useArchiveHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, archived }: { id: string; archived: boolean }) =>
      apiFetch<{ habit: HabitWithStreakDto }>(`/api/v1/habits/${id}/archive`, {
        method: 'POST',
        body: JSON.stringify({ archived }),
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useDeleteHabit() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      apiFetch<{ ok: boolean }>(`/api/v1/habits/${id}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export type UpsertLogVariables = {
  habitId: string;
  date: string;
  value: number;
  note?: string | null;
};

function applyOptimisticItemUpdate(
  item: TodayHabitItemDto,
  nextValue: number,
  isToday: boolean,
  nextNote?: string | null,
): TodayHabitItemDto {
  const normalizedValue =
    item.habit.type === 'boolean' ? (nextValue >= 1 ? 1 : 0) : Math.max(0, nextValue);
  const nextCompleted =
    item.habit.type === 'boolean'
      ? normalizedValue >= 1
      : item.habit.goalDirection === 'at_most'
        ? normalizedValue <= item.log.targetSnapshot
        : normalizedValue >= item.log.targetSnapshot;

  let nextCurrentStreak = item.habit.streak.current;
  if (isToday && nextCompleted !== item.log.completed) {
    nextCurrentStreak = nextCompleted
      ? item.habit.streak.current + 1
      : Math.max(0, item.habit.streak.current - 1);
  }

  let nextWeeklyProgress = item.weeklyProgress;
  if (item.weeklyProgress && nextCompleted !== item.log.completed) {
    const delta = nextCompleted ? 1 : -1;
    const completed = Math.max(0, item.weeklyProgress.completed + delta);
    nextWeeklyProgress = {
      ...item.weeklyProgress,
      completed,
      met: completed >= item.weeklyProgress.target,
    };
  }

  return {
    ...item,
    weeklyProgress: nextWeeklyProgress,
    habit: {
      ...item.habit,
      streak: {
        current: nextCurrentStreak,
        longest: Math.max(item.habit.streak.longest, nextCurrentStreak),
      },
    },
    log: {
      ...item.log,
      value: normalizedValue,
      completed: nextCompleted,
      note: nextNote !== undefined ? nextNote : item.log.note,
      updatedAt: new Date().toISOString(),
    },
  };
}

export type UpsertLogMutationResult =
  { queued: false; data: UpsertLogResponseDto } | { queued: true; item: OfflineQueueItem };

export function useUpsertHabitLog(options?: {
  onRollbackError?: (error: ApiError, variables: UpsertLogVariables) => void;
  onQueuedOffline?: (item: OfflineQueueItem, variables: UpsertLogVariables) => void;
}) {
  const queryClient = useQueryClient();

  return useMutation<
    UpsertLogMutationResult,
    ApiError,
    UpsertLogVariables,
    { previousToday?: TodayResponseDto; queryKey: ReturnType<typeof todayQueryKey> }
  >({
    networkMode: 'always',
    mutationFn: async ({ habitId, date, value, note }) => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        const item = await offlineQueue.enqueueUpsertHabitLog({ habitId, date, value, note });
        return { queued: true, item };
      }

      try {
        const data = await apiFetch<UpsertLogResponseDto>(
          `/api/v1/habits/${habitId}/logs/${encodeURIComponent(date)}`,
          {
            method: 'PUT',
            body: JSON.stringify(note !== undefined ? { value, note } : { value }),
          },
        );
        return { queued: false, data };
      } catch (error) {
        if (isOfflineOrNetworkError(error)) {
          const item = await offlineQueue.enqueueUpsertHabitLog({ habitId, date, value, note });
          return { queued: true, item };
        }
        throw error;
      }
    },
    onMutate: async (variables) => {
      const key = todayQueryKey(variables.date);
      await queryClient.cancelQueries({ queryKey: key });

      const previousToday = queryClient.getQueryData<TodayResponseDto>(key);

      if (previousToday) {
        const isToday = previousToday.date === previousToday.todayDate;
        const updateList = (list: TodayHabitItemDto[]) =>
          list.map((item) =>
            item.habit.id === variables.habitId
              ? applyOptimisticItemUpdate(item, variables.value, isToday, variables.note)
              : item,
          );

        const nextScheduled = updateList(previousToday.scheduledHabits);
        const nextOther = updateList(previousToday.otherHabits);
        const completedCount = nextScheduled.filter((item) => item.log.completed).length;
        const scheduledCount = nextScheduled.length;
        const percentage =
          scheduledCount === 0 ? 0 : Math.round((completedCount / scheduledCount) * 100);

        queryClient.setQueryData<TodayResponseDto>(key, {
          ...previousToday,
          scheduledHabits: nextScheduled,
          otherHabits: nextOther,
          summary: {
            completedCount,
            scheduledCount,
            percentage,
          },
        });
      }

      return { previousToday, queryKey: key };
    },
    onError: (error, variables, context) => {
      if (context?.previousToday) {
        queryClient.setQueryData(context.queryKey, context.previousToday);
      }
      options?.onRollbackError?.(error, variables);
    },
    onSuccess: (result, variables) => {
      if (result.queued) {
        options?.onQueuedOffline?.(result.item, variables);
        return;
      }

      const data = result.data;
      const key = todayQueryKey(variables.date);
      queryClient.setQueryData<TodayResponseDto>(key, (current) => {
        if (!current) return current;
        const reconcileList = (list: TodayHabitItemDto[]) =>
          list.map((item) =>
            item.habit.id === variables.habitId
              ? {
                  ...item,
                  habit: {
                    ...item.habit,
                    streak: data.streak,
                  },
                  log: {
                    value: data.log.value,
                    targetSnapshot: data.log.targetSnapshot,
                    completed: data.log.completed,
                    note: data.log.note,
                    updatedAt: data.log.updatedAt,
                  },
                }
              : item,
          );

        const nextScheduled = reconcileList(current.scheduledHabits);
        const nextOther = reconcileList(current.otherHabits);
        const completedCount = nextScheduled.filter((item) => item.log.completed).length;
        const scheduledCount = nextScheduled.length;
        const percentage =
          scheduledCount === 0 ? 0 : Math.round((completedCount / scheduledCount) * 100);

        return {
          ...current,
          scheduledHabits: nextScheduled,
          otherHabits: nextOther,
          summary: {
            completedCount,
            scheduledCount,
            percentage,
          },
        };
      });
    },
    onSettled: (result) => {
      if (result?.queued) {
        return;
      }
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY });
    },
  });
}

export function useReorderHabits() {
  const queryClient = useQueryClient();

  return useMutation<
    { ok: boolean },
    ApiError,
    string[],
    { previousActive?: HabitWithStreakDto[] }
  >({
    mutationFn: (habitIds) =>
      apiFetch<{ ok: boolean }>('/api/v1/habits/reorder', {
        method: 'PATCH',
        body: JSON.stringify({ habitIds }),
      }),
    onMutate: async (habitIds) => {
      const key = habitsQueryKey(false);
      await queryClient.cancelQueries({ queryKey: key });
      const previousActive = queryClient.getQueryData<HabitWithStreakDto[]>(key);

      if (previousActive) {
        const map = new Map(previousActive.map((h) => [h.id, h]));
        const reordered = habitIds
          .map((id, idx) => {
            const item = map.get(id);
            return item ? { ...item, sortOrder: idx } : null;
          })
          .filter((item): item is HabitWithStreakDto => item !== null);
        if (reordered.length === previousActive.length) {
          queryClient.setQueryData(key, reordered);
        }
      }

      return { previousActive };
    },
    onError: (_err, _habitIds, context) => {
      if (context?.previousActive) {
        queryClient.setQueryData(habitsQueryKey(false), context.previousActive);
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY });
      void queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY });
    },
  });
}

export function useActivateStreakFreeze() {
  const queryClient = useQueryClient();

  return useMutation<ActivateStreakFreezeResponseDto, ApiError, { habitId: string; date?: string }>(
    {
      mutationFn: ({ habitId, date }) =>
        apiFetch<ActivateStreakFreezeResponseDto>(
          `/api/v1/habits/${encodeURIComponent(habitId)}/streak-freeze`,
          {
            method: 'POST',
            body: JSON.stringify(date ? { date } : {}),
          },
        ),
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: HABITS_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: TODAY_QUERY_KEY }),
          queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY }),
        ]);
      },
    },
  );
}
