export type MilestoneCategory = 'streak' | 'checkins' | 'perfect_days';
export type MilestoneTier = 'bronze' | 'silver' | 'gold' | 'diamond';

export type MilestoneId =
  | 'streak_7'
  | 'streak_21'
  | 'streak_30'
  | 'streak_100'
  | 'checkins_10'
  | 'checkins_50'
  | 'checkins_100'
  | 'checkins_365'
  | 'perfect_1'
  | 'perfect_7'
  | 'perfect_30';

export interface MilestoneDefinition {
  id: MilestoneId;
  category: MilestoneCategory;
  title: string;
  description: string;
  target: number;
  unitLabel: string;
  tier: MilestoneTier;
}

export interface MilestoneMetrics {
  longestStreak: number;
  totalCompletedCheckins: number;
  totalPerfectDays: number;
}

export interface MilestoneDto extends MilestoneDefinition {
  current: number;
  progress: number; // 0..100
  unlocked: boolean;
}

export interface MilestonesEvaluation {
  unlockedCount: number;
  totalCount: number;
  completionPercentage: number;
  metrics: MilestoneMetrics;
  nextMilestone: MilestoneDto | null;
  items: MilestoneDto[];
}

export const MILESTONE_DEFINITIONS: readonly MilestoneDefinition[] = [
  // Chuỗi ngày liên tiếp (7 / 21 / 30 / 100)
  {
    id: 'streak_7',
    category: 'streak',
    title: 'Khởi động bền bỉ',
    description: 'Duy trì chuỗi 7 ngày liên tiếp ở ít nhất một thói quen',
    target: 7,
    unitLabel: 'ngày',
    tier: 'bronze',
  },
  {
    id: 'streak_21',
    category: 'streak',
    title: 'Hình thành thói quen',
    description: 'Chạm mốc chuỗi 21 ngày liên tiếp không gián đoạn',
    target: 21,
    unitLabel: 'ngày',
    tier: 'silver',
  },
  {
    id: 'streak_30',
    category: 'streak',
    title: 'Kỷ luật vững vàng',
    description: 'Giữ vững chuỗi 30 ngày liên tiếp đầy ấn tượng',
    target: 30,
    unitLabel: 'ngày',
    tier: 'gold',
  },
  {
    id: 'streak_100',
    category: 'streak',
    title: 'Bậc thầy kỷ luật',
    description: 'Chinh phục kỷ lục chuỗi 100 ngày liên tiếp',
    target: 100,
    unitLabel: 'ngày',
    tier: 'diamond',
  },

  // Tổng lượt check-in hoàn thành
  {
    id: 'checkins_10',
    category: 'checkins',
    title: 'Những bước chân đầu',
    description: 'Hoàn thành tổng cộng 10 lượt check-in thói quen',
    target: 10,
    unitLabel: 'lượt',
    tier: 'bronze',
  },
  {
    id: 'checkins_50',
    category: 'checkins',
    title: 'Nhịp điệu ổn định',
    description: 'Tích lũy 50 lượt check-in hoàn thành trên Oruva',
    target: 50,
    unitLabel: 'lượt',
    tier: 'silver',
  },
  {
    id: 'checkins_100',
    category: 'checkins',
    title: 'Cột mốc trăm lần',
    description: 'Đạt 100 lượt check-in hoàn thành đầy kiên trì',
    target: 100,
    unitLabel: 'lượt',
    tier: 'gold',
  },
  {
    id: 'checkins_365',
    category: 'checkins',
    title: 'Hành trình cả năm',
    description: 'Hoàn thành 365 lượt check-in — sức mạnh của tích lũy',
    target: 365,
    unitLabel: 'lượt',
    tier: 'diamond',
  },

  // Ngày đạt 100% lịch trình
  {
    id: 'perfect_1',
    category: 'perfect_days',
    title: 'Ngày trọn vẹn đầu tiên',
    description: 'Hoàn thành 100% các thói quen có lịch trong 1 ngày',
    target: 1,
    unitLabel: 'ngày',
    tier: 'bronze',
  },
  {
    id: 'perfect_7',
    category: 'perfect_days',
    title: 'Tuần lễ rực rỡ',
    description: 'Tích lũy 7 ngày đạt 100% toàn bộ lịch trình',
    target: 7,
    unitLabel: 'ngày',
    tier: 'silver',
  },
  {
    id: 'perfect_30',
    category: 'perfect_days',
    title: 'Tháng vàng kỷ luật',
    description: 'Tích lũy 30 ngày đạt 100% lịch trình hoàn hảo',
    target: 30,
    unitLabel: 'ngày',
    tier: 'gold',
  },
] as const;

function sanitizeMetric(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

/**
 * Pure Milestone Engine: evaluates all gamification milestones from user metrics.
 */
export function evaluateMilestones(rawMetrics: MilestoneMetrics): MilestonesEvaluation {
  const metrics: MilestoneMetrics = {
    longestStreak: sanitizeMetric(rawMetrics.longestStreak),
    totalCompletedCheckins: sanitizeMetric(rawMetrics.totalCompletedCheckins),
    totalPerfectDays: sanitizeMetric(rawMetrics.totalPerfectDays),
  };

  const items: MilestoneDto[] = MILESTONE_DEFINITIONS.map((def) => {
    const rawCurrent =
      def.category === 'streak'
        ? metrics.longestStreak
        : def.category === 'checkins'
          ? metrics.totalCompletedCheckins
          : metrics.totalPerfectDays;

    const current = Math.min(rawCurrent, def.target);
    const unlocked = rawCurrent >= def.target;
    const progress = unlocked ? 100 : Math.min(99, Math.floor((rawCurrent / def.target) * 100));

    return {
      ...def,
      current,
      progress,
      unlocked,
    };
  });

  const unlockedCount = items.filter((item) => item.unlocked).length;
  const totalCount = items.length;
  const completionPercentage =
    totalCount > 0 ? Math.round((unlockedCount / totalCount) * 100) : 0;

  const lockedItems = items.filter((item) => !item.unlocked);
  const nextMilestone =
    lockedItems.length > 0
      ? lockedItems.reduce((best, candidate) =>
          candidate.progress > best.progress ? candidate : best,
        )
      : null;

  return {
    unlockedCount,
    totalCount,
    completionPercentage,
    metrics,
    nextMilestone,
    items,
  };
}
