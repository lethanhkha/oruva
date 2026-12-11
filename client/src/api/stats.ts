import { useQuery } from '@tanstack/react-query';
import type {
  HabitStatsResponseDto,
  StatsOverviewResponseDto,
  StatsRange,
} from '@oruva/shared';
import { apiFetch } from './http';

export const STATS_QUERY_KEY = ['stats'] as const;

export function statsOverviewQueryKey(range: StatsRange, months: number, offset = 0) {
  return [...STATS_QUERY_KEY, 'overview', { range, months, offset }] as const;
}

export function habitStatsQueryKey(habitId: string, months: number) {
  return [...STATS_QUERY_KEY, 'habit', habitId, { months }] as const;
}

export function useStatsOverview(range: StatsRange, months = 6, offset = 0) {
  return useQuery({
    queryKey: statsOverviewQueryKey(range, months, offset),
    queryFn: () =>
      apiFetch<StatsOverviewResponseDto>(
        `/api/v1/stats/overview?range=${encodeURIComponent(range)}&months=${months}&offset=${offset}`,
      ),
    placeholderData: (previousData) => previousData,
  });
}

export function useHabitStats(habitId: string | undefined, months = 6) {
  return useQuery({
    queryKey: habitStatsQueryKey(habitId ?? '', months),
    queryFn: () =>
      apiFetch<HabitStatsResponseDto>(
        `/api/v1/stats/habits/${encodeURIComponent(habitId!)}?months=${months}`,
      ),
    enabled: Boolean(habitId),
  });
}
