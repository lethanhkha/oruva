import {
  addDaysToDateString,
  aiCoachNarrativeSchema,
  calculateSmartStreak,
  getDateStringInTimezone,
  getIsoWeekday,
  type AiCoachHabitSnapshotDto,
  type AiCoachNarrative,
  type AiCoachReportDto,
  type AiCoachSource,
  type AiCoachSuggestionDto,
  type AiCoachTimeOfDayStatDto,
  type AiCoachWeekdayStatDto,
  type HabitTimeOfDay,
} from '@oruva/shared';
import {
  createDrizzleAiCoachRepository,
  type AiCoachRepository,
} from '../repositories/aiCoachRepository.js';
import {
  createDrizzleHabitRepository,
  type HabitRepository,
  type StoredHabit,
  type StoredHabitLog,
} from '../repositories/habitRepository.js';

const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;
const WEEKDAY_FULL_LABELS = [
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
  'Chủ nhật',
] as const;

const TIME_OF_DAY_LABELS: Record<HabitTimeOfDay, string> = {
  morning: 'Buổi sáng',
  afternoon: 'Buổi chiều',
  evening: 'Buổi tối',
  anytime: 'Linh hoạt cả ngày',
};

export type AiClientFn = (prompt: string) => Promise<string>;

interface AiProviderConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

export type AiCoachServiceOptions = {
  habitRepo?: HabitRepository;
  cacheRepo?: AiCoachRepository;
  aiBaseUrl?: string;
  aiApiKey?: string;
  aiModel?: string;
  aiFallbackBaseUrl?: string;
  aiFallbackApiKey?: string;
  aiFallbackModel?: string;
  aiClient?: AiClientFn;
  now?: () => Date;
};

type AggregatedCoachContext = {
  reportDate: string;
  windowDays: number;
  activeHabitsCount: number;
  totalCheckins: number;
  overallRate: number;
  weekdayStats: AiCoachWeekdayStatDto[];
  timeOfDayStats: AiCoachTimeOfDayStatDto[];
  habitSnapshots: AiCoachHabitSnapshotDto[];
  weakestWeekday: AiCoachWeekdayStatDto | null;
  strongestWeekday: AiCoachWeekdayStatDto | null;
  weakestTimeOfDay: AiCoachTimeOfDayStatDto | null;
  strongestTimeOfDay: AiCoachTimeOfDayStatDto | null;
  needsAttentionHabits: AiCoachHabitSnapshotDto[];
  topHabits: AiCoachHabitSnapshotDto[];
  recentNotes: Array<{ date: string; habitName: string; note: string; completed: boolean }>;
};

function enumerateDates(startDate: string, endDate: string): string[] {
  const dates: string[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    dates.push(cursor);
    cursor = addDaysToDateString(cursor, 1);
  }
  return dates;
}

function getHabitEffectiveStartDate(
  habit: StoredHabit,
  habitLogs: StoredHabitLog[],
  timezone: string,
): string {
  const createdDate = getDateStringInTimezone(habit.createdAt, timezone);
  let earliest = createdDate;
  for (const log of habitLogs) {
    if (log.logDate < earliest) {
      earliest = log.logDate;
    }
  }
  return earliest;
}

function createOpenAiCompatibleClient(providers: AiProviderConfig[]): AiClientFn {
  return async (prompt: string) => {
    let lastError: Error | null = null;

    for (const provider of providers) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 20_000);

      try {
        const url = `${provider.baseUrl.replace(/\/+$/, '')}/chat/completions`;
        const response = await fetch(url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${provider.apiKey}`,
          },
          signal: controller.signal,
          body: JSON.stringify({
            model: provider.model,
            temperature: 0.4,
            response_format: { type: 'json_object' },
            messages: [{ role: 'user', content: prompt }],
          }),
        });

        if (!response.ok) {
          lastError = new Error(`AI provider HTTP ${response.status}`);
          continue;
        }

        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (!text) {
          lastError = new Error('AI provider returned empty text');
          continue;
        }
        return text;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error('AI provider request failed');
      } finally {
        clearTimeout(timeoutId);
      }
    }

    throw lastError ?? new Error('No AI provider available');
  };
}

function buildCoachPrompt(ctx: AggregatedCoachContext): string {
  const compactData = {
    windowDays: ctx.windowDays,
    overallRate: ctx.overallRate,
    totalCheckins: ctx.totalCheckins,
    strongestWeekday: ctx.strongestWeekday,
    weakestWeekday: ctx.weakestWeekday,
    strongestTimeOfDay: ctx.strongestTimeOfDay,
    weakestTimeOfDay: ctx.weakestTimeOfDay,
    topHabits: ctx.topHabits.slice(0, 3),
    needsAttentionHabits: ctx.needsAttentionHabits.slice(0, 3),
    recentNotes: ctx.recentNotes.slice(0, 10),
  };

  return [
    'Bạn là Oruva AI Habit Coach — chuyên gia huấn luyện thói quen cá nhân bằng tiếng Việt.',
    'Hãy phân tích dữ liệu check-in thật dưới đây và trả về JSON thuần đúng cấu trúc (không bọc markdown, không giải thích ngoài JSON):',
    '{',
    '  "headline": "1 câu tiêu đề ngắn gọn (tối đa 120 ký tự) phản ánh phong độ hiện tại",',
    '  "summary": "2-3 câu nhận xét tổng quan bám sát con số và tên thói quen thật của người dùng",',
    '  "highlights": ["2-3 điểm mạnh cụ thể (nêu tên thói quen / chuỗi / thứ mạnh nhất)"],',
    '  "dropoffPatterns": ["1-3 mẫu bỏ lỡ cụ thể theo thứ trong tuần, buổi trong ngày, thói quen hay lỡ hoặc ghi chú gần đây"],',
    '  "suggestions": [',
    '    {',
    '      "title": "Đề xuất hành động cụ thể ngắn gọn",',
    '      "detail": "Giải thích chi tiết cách đổi lịch/giờ nhắc/mục tiêu cho thói quen cụ thể",',
    '      "habitName": "Tên thói quen liên quan hoặc null",',
    '      "priority": "high | medium | low",',
    '      "action": null hoặc {"type": "change_time_of_day | switch_to_weekly_target | adjust_target", "label": "Nhãn nút ngắn gọn", "timeOfDay": "morning|afternoon|evening|anytime", "weeklyTarget": 3, "targetValue": 10}',
    '    }',
    '  ]',
    '}',
    '',
    'Yêu cầu bắt buộc:',
    '- Nhắc đúng tên thói quen, đúng thứ và buổi trong dữ liệu; không bịa số liệu.',
    '- Giọng điệu ấm áp, thực tế, không sáo rỗng.',
    '',
    'Dữ liệu người dùng:',
    JSON.stringify(compactData),
  ].join('\n');
}

function buildFallbackNarrative(ctx: AggregatedCoachContext): AiCoachNarrative {
  if (ctx.activeHabitsCount === 0) {
    return {
      headline: 'Sẵn sàng xây dựng nhịp thói quen đầu tiên cùng Oruva',
      summary:
        'Bạn chưa có thói quen nào đang hoạt động. Hãy bắt đầu với 1–2 thói quen nhỏ dễ duy trì mỗi ngày để Oruva bắt đầu theo dõi phong độ của bạn.',
      highlights: [
        'Khởi đầu gọn nhẹ giúp hình thành kỷ luật bền vững hơn là ôm đồm quá nhiều mục tiêu.',
      ],
      dropoffPatterns: [],
      suggestions: [
        {
          title: 'Tạo 2 thói quen nền tảng ngay hôm nay',
          detail:
            'Bắt đầu từ những việc mất dưới 10 phút như Uống đủ nước hoặc Đọc 10 trang sách, kèm giờ nhắc cố định.',
          habitName: null,
          priority: 'high',
          action: null,
        },
      ],
    };
  }

  if (ctx.totalCheckins === 0) {
    const firstHabit = ctx.habitSnapshots[0];
    return {
      headline: 'Hoàn thành những lượt check-in đầu tiên để mở khóa phân tích sâu',
      summary: `Bạn đang theo dõi ${ctx.activeHabitsCount} thói quen nhưng chưa có lượt check-in nào trong ${ctx.windowDays} ngày qua. Chỉ cần duy trì 3–5 ngày đầu tiên, Oruva AI sẽ chỉ ra khung giờ và ngày mạnh nhất của bạn.`,
      highlights: [
        `Đã thiết lập ${ctx.activeHabitsCount} thói quen rõ ràng — bước chuẩn bị quan trọng nhất đã sẵn sàng.`,
      ],
      dropoffPatterns: [`Chưa ghi nhận lượt hoàn thành nào trong ${ctx.windowDays} ngày gần nhất.`],
      suggestions: [
        {
          title: firstHabit
            ? `Khởi động ngay với "${firstHabit.name}" hôm nay`
            : 'Check-in thói quen dễ nhất hôm nay',
          detail:
            'Hoàn thành 1 thói quen nhỏ trước tiên để tạo đà tâm lý và đặt giờ nhắc nhở trong phần chỉnh sửa thói quen.',
          habitName: firstHabit?.name ?? null,
          priority: 'high',
          action: null,
        },
      ],
    };
  }

  const headline =
    ctx.overallRate >= 80
      ? `Phong độ xuất sắc ${ctx.overallRate}% trong ${ctx.windowDays} ngày qua`
      : ctx.overallRate >= 55
        ? `Nhịp kỷ luật ổn định ${ctx.overallRate}% — có thể bứt phá thêm`
        : `Phong độ đạt ${ctx.overallRate}% — cần tinh chỉnh lịch để dễ duy trì hơn`;

  const topHabit = ctx.topHabits[0];
  const weakHabit = ctx.needsAttentionHabits[0];
  const strongDayLabel = ctx.strongestWeekday
    ? WEEKDAY_FULL_LABELS[ctx.strongestWeekday.weekday - 1]
    : null;
  const weakDayLabel = ctx.weakestWeekday
    ? WEEKDAY_FULL_LABELS[ctx.weakestWeekday.weekday - 1]
    : null;

  const summaryParts: string[] = [
    `Trong ${ctx.windowDays} ngày gần nhất, bạn đã hoàn thành ${ctx.totalCheckins} lượt check-in với tỷ lệ chung ${ctx.overallRate}%.`,
  ];
  if (topHabit) {
    summaryParts.push(
      `"${topHabit.name}" đang dẫn đầu phong độ (${topHabit.completionRate}%, chuỗi ${topHabit.currentStreak} ngày).`,
    );
  }
  if (weakHabit && weakHabit.habitId !== topHabit?.habitId && weakHabit.completionRate < 75) {
    summaryParts.push(
      `Ngược lại, "${weakHabit.name}" đang có tỷ lệ thấp nhất (${weakHabit.completionRate}%) và cần điều chỉnh lịch nhẹ nhàng hơn.`,
    );
  }

  const highlights: string[] = [];
  if (topHabit) {
    highlights.push(
      `Thói quen vững nhất: "${topHabit.name}" đạt ${topHabit.completionRate}% (chuỗi kỷ lục ${topHabit.longestStreak} ngày).`,
    );
  }
  if (ctx.strongestWeekday && strongDayLabel) {
    highlights.push(
      `${strongDayLabel} là ngày bạn giữ kỷ luật tốt nhất với tỷ lệ ${ctx.strongestWeekday.completionRate}%.`,
    );
  }
  if (ctx.strongestTimeOfDay) {
    highlights.push(
      `${ctx.strongestTimeOfDay.label} đang là khung giờ hiệu quả nhất (${ctx.strongestTimeOfDay.completionRate}%).`,
    );
  }

  const dropoffPatterns: string[] = [];
  if (ctx.weakestWeekday && weakDayLabel && ctx.weakestWeekday.completionRate < ctx.overallRate) {
    dropoffPatterns.push(
      `Điểm rơi theo thứ: ${weakDayLabel} thường bị bỏ lỡ nhiều nhất (chỉ đạt ${ctx.weakestWeekday.completionRate}%).`,
    );
  }
  if (
    ctx.weakestTimeOfDay &&
    ctx.strongestTimeOfDay &&
    ctx.weakestTimeOfDay.timeOfDay !== ctx.strongestTimeOfDay.timeOfDay &&
    ctx.weakestTimeOfDay.completionRate < 75
  ) {
    dropoffPatterns.push(
      `Điểm rơi theo buổi: Các thói quen ${ctx.weakestTimeOfDay.label.toLowerCase()} đạt ${ctx.weakestTimeOfDay.completionRate}%, thấp hơn đáng kể so với ${ctx.strongestTimeOfDay.label.toLowerCase()} (${ctx.strongestTimeOfDay.completionRate}%).`,
    );
  }
  if (weakHabit && weakHabit.missedDays > 0 && weakHabit.completionRate < 75) {
    dropoffPatterns.push(
      `"${weakHabit.name}" đã lỡ ${weakHabit.missedDays} ngày có lịch trong ${ctx.windowDays} ngày qua.`,
    );
  }
  if (ctx.recentNotes.length > 0) {
    const latestNote = ctx.recentNotes[0]!;
    dropoffPatterns.push(
      `Ghi chú gần nhất (${latestNote.habitName}): "${latestNote.note}" — hãy tận dụng ngữ cảnh này khi tinh chỉnh lịch.`,
    );
  }

  const suggestions: AiCoachSuggestionDto[] = [];
  if (weakHabit && weakHabit.completionRate < 75) {
    const canSwitchTimeOfDay =
      ctx.strongestTimeOfDay && ctx.strongestTimeOfDay.timeOfDay !== weakHabit.timeOfDay;
    const suggestedSlot = canSwitchTimeOfDay
      ? ctx.strongestTimeOfDay!.label.toLowerCase()
      : 'khung giờ cố định dễ nhớ hơn';
    suggestions.push({
      title: `Điều chỉnh khung giờ cho "${weakHabit.name}"`,
      detail: `"${weakHabit.name}" mới đạt ${weakHabit.completionRate}% (${weakHabit.missedDays} ngày bỏ lỡ). Thử chuyển sang ${suggestedSlot} hoặc đặt giờ nhắc Web Push để không bị quên.`,
      habitName: weakHabit.name,
      priority: 'high',
      action: canSwitchTimeOfDay
        ? {
            type: 'change_time_of_day',
            label: `Chuyển sang ${ctx.strongestTimeOfDay!.label.toLowerCase()}`,
            timeOfDay: ctx.strongestTimeOfDay!.timeOfDay,
          }
        : {
            type: 'switch_to_weekly_target',
            label: 'Đổi sang 4 ngày/tuần',
            weeklyTarget: 4,
          },
    });
  }

  if (ctx.weakestWeekday && weakDayLabel && ctx.weakestWeekday.completionRate < 70) {
    suggestions.push({
      title: `Giảm tải lịch vào ${weakDayLabel}`,
      detail: `${weakDayLabel} là ngày dễ rớt nhịp nhất (${ctx.weakestWeekday.completionRate}%). Bạn có thể chuyển bớt thói quen không bắt buộc ra khỏi ${weakDayLabel} để bảo vệ chuỗi thông minh.`,
      habitName: null,
      priority: 'medium',
      action: null,
    });
  }

  if (suggestions.length < 2 && topHabit) {
    suggestions.push({
      title: `Ghép thói quen mới ngay sau "${topHabit.name}"`,
      detail: `Vì "${topHabit.name}" đã rất ổn định (${topHabit.completionRate}%), hãy dùng nó làm điểm neo (Habit Stacking) để kéo các thói quen còn yếu đi lên cùng lúc.`,
      habitName: topHabit.name,
      priority: 'low',
      action: null,
    });
  }

  return {
    headline,
    summary: summaryParts.join(' '),
    highlights:
      highlights.length > 0 ? highlights : [`Duy trì ${ctx.totalCheckins} lượt check-in đều đặn.`],
    dropoffPatterns,
    suggestions,
  };
}

function stripJsonCodeFences(raw: string): string {
  const withoutThink = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (withoutThink.startsWith('```')) {
    return withoutThink
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return withoutThink;
}

export function createAiCoachService(options: AiCoachServiceOptions = {}) {
  const habitRepo = options.habitRepo ?? createDrizzleHabitRepository();
  const cacheRepo = options.cacheRepo ?? createDrizzleAiCoachRepository();
  const getNow = options.now ?? (() => new Date());

  const providers: AiProviderConfig[] = [];
  const primaryKey = (options.aiApiKey ?? '').trim();
  if (primaryKey) {
    providers.push({
      baseUrl:
        (options.aiBaseUrl ?? 'https://api.cerebras.ai/v1').trim() || 'https://api.cerebras.ai/v1',
      apiKey: primaryKey,
      model: (options.aiModel ?? 'qwen-3.8-27b').trim() || 'qwen-3.8-27b',
    });
  }
  const fallbackKey = (options.aiFallbackApiKey ?? '').trim();
  if (fallbackKey) {
    providers.push({
      baseUrl:
        (options.aiFallbackBaseUrl ?? options.aiBaseUrl ?? 'https://api.cerebras.ai/v1').trim() ||
        'https://api.cerebras.ai/v1',
      apiKey: fallbackKey,
      model: (options.aiFallbackModel ?? 'gpt-oss-120b').trim() || 'gpt-oss-120b',
    });
  }

  const aiClient: AiClientFn | null =
    options.aiClient ?? (providers.length > 0 ? createOpenAiCompatibleClient(providers) : null);

  return {
    async getCoachReport(
      userId: string,
      timezone: string,
      params: { days: number; refresh: boolean },
    ): Promise<AiCoachReportDto> {
      const now = getNow();
      const reportDate = getDateStringInTimezone(now, timezone);

      if (!params.refresh) {
        const cached = await cacheRepo.findReport(userId, reportDate, params.days);
        if (cached) {
          return {
            ...cached.payload,
            cached: true,
          };
        }
      }

      const activeHabits = await habitRepo.listHabitsByUser(userId, false);
      const habitIds = activeHabits.map((h) => h.id);
      const [allLogs, allFreezes] = await Promise.all([
        habitRepo.findLogsByHabitIds(userId, habitIds),
        habitRepo.findStreakFreezesByHabitIds(userId, habitIds),
      ]);

      const startDate = addDaysToDateString(reportDate, -(params.days - 1));
      const windowDates = enumerateDates(startDate, reportDate);

      const logsByHabit = new Map<string, StoredHabitLog[]>();
      const logByHabitDate = new Map<string, StoredHabitLog>();
      for (const log of allLogs) {
        const list = logsByHabit.get(log.habitId) ?? [];
        list.push(log);
        logsByHabit.set(log.habitId, list);
        logByHabitDate.set(`${log.habitId}:${log.logDate}`, log);
      }

      const freezesByHabit = new Map<string, string[]>();
      for (const freeze of allFreezes) {
        const list = freezesByHabit.get(freeze.habitId) ?? [];
        list.push(freeze.freezeDate);
        freezesByHabit.set(freeze.habitId, list);
      }

      const weekdayBuckets = new Map<number, { scheduled: number; completed: number }>();
      for (let w = 1; w <= 7; w += 1) {
        weekdayBuckets.set(w, { scheduled: 0, completed: 0 });
      }

      const todBuckets = new Map<HabitTimeOfDay, { scheduled: number; completed: number }>([
        ['morning', { scheduled: 0, completed: 0 }],
        ['afternoon', { scheduled: 0, completed: 0 }],
        ['evening', { scheduled: 0, completed: 0 }],
        ['anytime', { scheduled: 0, completed: 0 }],
      ]);

      let totalScheduled = 0;
      let totalCompletedScheduled = 0;
      let totalCheckins = 0;

      const habitSnapshots: AiCoachHabitSnapshotDto[] = activeHabits.map((habit) => {
        const scheduleSet = new Set(habit.scheduleDays);
        const habitLogs = logsByHabit.get(habit.id) ?? [];
        const effectiveStartDate = getHabitEffectiveStartDate(habit, habitLogs, timezone);
        const frozenDates = freezesByHabit.get(habit.id) ?? [];
        const streak = calculateSmartStreak(
          habit.scheduleDays,
          habitLogs,
          reportDate,
          frozenDates,
          {
            frequencyType: habit.frequencyType,
            weeklyTarget: habit.weeklyTarget,
          },
        );

        let habitScheduled = 0;
        let habitCompletedScheduled = 0;

        for (const dateStr of windowDates) {
          const weekday = getIsoWeekday(dateStr);
          const isScheduled = dateStr >= effectiveStartDate && scheduleSet.has(weekday);
          const isCompleted = logByHabitDate.get(`${habit.id}:${dateStr}`)?.completed === true;

          if (isCompleted) {
            totalCheckins += 1;
          }

          if (isScheduled) {
            habitScheduled += 1;
            totalScheduled += 1;
            weekdayBuckets.get(weekday)!.scheduled += 1;
            todBuckets.get(habit.timeOfDay)!.scheduled += 1;

            if (isCompleted) {
              habitCompletedScheduled += 1;
              totalCompletedScheduled += 1;
              weekdayBuckets.get(weekday)!.completed += 1;
              todBuckets.get(habit.timeOfDay)!.completed += 1;
            }
          }
        }

        const completionRate =
          habitScheduled > 0
            ? Math.min(100, Math.round((habitCompletedScheduled / habitScheduled) * 100))
            : 0;

        return {
          habitId: habit.id,
          name: habit.name,
          timeOfDay: habit.timeOfDay,
          completionRate,
          currentStreak: streak.current,
          longestStreak: streak.longest,
          missedDays: Math.max(0, habitScheduled - habitCompletedScheduled),
        };
      });

      const overallRate =
        totalScheduled > 0
          ? Math.min(100, Math.round((totalCompletedScheduled / totalScheduled) * 100))
          : 0;

      const weekdayStats: AiCoachWeekdayStatDto[] = Array.from(weekdayBuckets.entries())
        .map(([weekday, stat]) => ({
          weekday,
          label: WEEKDAY_LABELS[weekday - 1]!,
          scheduledCount: stat.scheduled,
          completedCount: stat.completed,
          completionRate:
            stat.scheduled > 0
              ? Math.min(100, Math.round((stat.completed / stat.scheduled) * 100))
              : 0,
        }))
        .filter((s) => s.scheduledCount > 0);

      const timeOfDayStats: AiCoachTimeOfDayStatDto[] = Array.from(todBuckets.entries())
        .map(([timeOfDay, stat]) => ({
          timeOfDay,
          label: TIME_OF_DAY_LABELS[timeOfDay],
          scheduledCount: stat.scheduled,
          completedCount: stat.completed,
          completionRate:
            stat.scheduled > 0
              ? Math.min(100, Math.round((stat.completed / stat.scheduled) * 100))
              : 0,
        }))
        .filter((s) => s.scheduledCount > 0);

      const sortedWeekdays = [...weekdayStats].sort(
        (a, b) => a.completionRate - b.completionRate || a.weekday - b.weekday,
      );
      const weakestWeekday = sortedWeekdays[0] ?? null;
      const strongestWeekday = sortedWeekdays[sortedWeekdays.length - 1] ?? null;

      const sortedTod = [...timeOfDayStats].sort((a, b) => a.completionRate - b.completionRate);
      const weakestTimeOfDay = sortedTod[0] ?? null;
      const strongestTimeOfDay = sortedTod[sortedTod.length - 1] ?? null;

      const topHabits = [...habitSnapshots].sort(
        (a, b) => b.completionRate - a.completionRate || b.currentStreak - a.currentStreak,
      );
      const needsAttentionHabits = [...habitSnapshots]
        .sort((a, b) => a.completionRate - b.completionRate || b.missedDays - a.missedDays)
        .slice(0, 3);

      const habitNameById = new Map(activeHabits.map((h) => [h.id, h.name]));
      const recentNotes = allLogs
        .filter(
          (l) =>
            l.note !== null &&
            l.note.trim().length > 0 &&
            l.logDate >= startDate &&
            l.logDate <= reportDate,
        )
        .sort((a, b) => b.logDate.localeCompare(a.logDate))
        .slice(0, 12)
        .map((l) => ({
          date: l.logDate,
          habitName: habitNameById.get(l.habitId) ?? 'Thói quen',
          note: l.note!.trim(),
          completed: l.completed,
        }));

      const ctx: AggregatedCoachContext = {
        reportDate,
        windowDays: params.days,
        activeHabitsCount: activeHabits.length,
        totalCheckins,
        overallRate,
        weekdayStats,
        timeOfDayStats,
        habitSnapshots,
        weakestWeekday,
        strongestWeekday,
        weakestTimeOfDay,
        strongestTimeOfDay,
        needsAttentionHabits,
        topHabits,
        recentNotes,
      };

      let narrative: AiCoachNarrative | null = null;
      let source: AiCoachSource = 'fallback';

      if (aiClient && activeHabits.length > 0 && totalCheckins > 0) {
        try {
          const rawText = await aiClient(buildCoachPrompt(ctx));
          const parsedJson: unknown = JSON.parse(stripJsonCodeFences(rawText));
          const validated = aiCoachNarrativeSchema.safeParse(parsedJson);
          if (validated.success) {
            narrative = validated.data;
            source = 'ai';
          }
        } catch {
          // Gracefully fall back to statistical analysis without ever throwing 500
          narrative = null;
          source = 'fallback';
        }
      }

      if (!narrative) {
        narrative = buildFallbackNarrative(ctx);
        source = 'fallback';
      }

      const report: AiCoachReportDto = {
        source,
        cached: false,
        reportDate,
        generatedAt: now.toISOString(),
        windowDays: params.days,
        overallRate,
        headline: narrative.headline,
        summary: narrative.summary,
        highlights: narrative.highlights,
        dropoffPatterns: narrative.dropoffPatterns,
        suggestions: narrative.suggestions,
        weakestWeekday,
        strongestWeekday,
        weakestTimeOfDay,
        strongestTimeOfDay,
        needsAttentionHabits,
      };

      await cacheRepo.upsertReport({
        userId,
        reportDate,
        windowDays: params.days,
        source,
        payload: report,
      });

      return report;
    },
  };
}

export type AiCoachService = ReturnType<typeof createAiCoachService>;
