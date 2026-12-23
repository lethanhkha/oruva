import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AiCoachReportDto,
  ApiErrorResponse,
  HabitStatsResponseDto,
  MilestonesResponseDto,
  StatsExportFormat,
  StatsImportPayload,
  StatsImportResponseDto,
  StatsOverviewResponseDto,
  StatsRange,
} from '@oruva/shared';
import { ApiError, apiFetch } from './http';

export const STATS_QUERY_KEY = ['stats'] as const;

export function statsOverviewQueryKey(range: StatsRange, months: number, offset = 0) {
  return [...STATS_QUERY_KEY, 'overview', { range, months, offset }] as const;
}

export function habitStatsQueryKey(habitId: string, months: number) {
  return [...STATS_QUERY_KEY, 'habit', habitId, { months }] as const;
}

export function milestonesQueryKey() {
  return [...STATS_QUERY_KEY, 'milestones'] as const;
}

export function aiCoachQueryKey(days = 21) {
  return [...STATS_QUERY_KEY, 'ai-coach', { days }] as const;
}

export function useMilestones() {
  return useQuery({
    queryKey: milestonesQueryKey(),
    queryFn: () => apiFetch<MilestonesResponseDto>('/api/v1/stats/milestones'),
  });
}

export function useAiCoachReport(days = 21) {
  return useQuery({
    queryKey: aiCoachQueryKey(days),
    queryFn: () => apiFetch<AiCoachReportDto>(`/api/v1/stats/ai-coach?days=${days}`),
    staleTime: 5 * 60_000,
  });
}

export function useRefreshAiCoach(days = 21) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiFetch<AiCoachReportDto>(`/api/v1/stats/ai-coach/refresh?days=${days}`, {
        method: 'POST',
      }),
    onSuccess: (report) => {
      queryClient.setQueryData(aiCoachQueryKey(days), report);
    },
  });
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

function parseDownloadFilename(
  contentDisposition: string | null,
  format: StatsExportFormat,
): string {
  if (contentDisposition) {
    const match = /filename="?([^";\r\n]+)"?/i.exec(contentDisposition);
    if (match?.[1]) {
      return match[1];
    }
  }
  return `oruva-export.${format}`;
}

export async function downloadStatsExport(
  format: StatsExportFormat,
): Promise<{ filename: string }> {
  let response: Response;
  try {
    response = await fetch(`/api/v1/stats/export?format=${encodeURIComponent(format)}`, {
      method: 'GET',
      credentials: 'include',
    });
  } catch {
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      'Không thể kết nối tới máy chủ. Vui lòng kiểm tra mạng.',
    );
  }

  if (!response.ok) {
    const contentType = response.headers.get('content-type') ?? '';
    const payload = contentType.includes('application/json')
      ? ((await response.json().catch(() => null)) as ApiErrorResponse | null)
      : null;
    throw new ApiError(
      response.status,
      payload?.error?.code ?? 'HTTP_ERROR',
      payload?.error?.message ?? 'Không thể xuất dữ liệu lúc này. Vui lòng thử lại.',
      payload?.error?.details,
    );
  }

  const blob = await response.blob();
  const filename = parseDownloadFilename(response.headers.get('content-disposition'), format);
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    URL.revokeObjectURL(url);
  }

  return { filename };
}

export function useImportStatsData() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: StatsImportPayload) =>
      apiFetch<StatsImportResponseDto>('/api/v1/stats/import', {
        method: 'POST',
        body: JSON.stringify(payload),
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['habits'] }),
        queryClient.invalidateQueries({ queryKey: ['today'] }),
        queryClient.invalidateQueries({ queryKey: STATS_QUERY_KEY }),
      ]);
    },
  });
}
