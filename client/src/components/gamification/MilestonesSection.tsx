import { useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarCheck2,
  CheckCircle2,
  Flame,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import type { MilestoneCategory, MilestoneDto, MilestoneTier } from '@oruva/shared';
import { useMilestones } from '@/api/stats';
import { Button, Card, Skeleton, Tooltip } from '@/components/ui';
import { cn } from '@/lib/cn';

type FilterTab = 'all' | MilestoneCategory;

const FILTER_TABS: readonly { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'streak', label: 'Chuỗi ngày' },
  { value: 'checkins', label: 'Lượt check-in' },
  { value: 'perfect_days', label: 'Ngày 100%' },
] as const;

const TIER_STYLES: Record<
  MilestoneTier,
  { badgeBg: string; badgeText: string; iconBg: string; iconText: string; label: string }
> = {
  bronze: {
    badgeBg: 'bg-amber-500/12',
    badgeText: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-amber-500/15',
    iconText: 'text-amber-600 dark:text-amber-400',
    label: 'Đồng',
  },
  silver: {
    badgeBg: 'bg-sky-500/12',
    badgeText: 'text-sky-600 dark:text-sky-400',
    iconBg: 'bg-sky-500/15',
    iconText: 'text-sky-600 dark:text-sky-400',
    label: 'Bạc',
  },
  gold: {
    badgeBg: 'bg-yellow-500/15',
    badgeText: 'text-yellow-700 dark:text-yellow-400',
    iconBg: 'bg-yellow-500/18',
    iconText: 'text-yellow-700 dark:text-yellow-400',
    label: 'Vàng',
  },
  diamond: {
    badgeBg: 'bg-violet-500/15',
    badgeText: 'text-violet-600 dark:text-violet-400',
    iconBg: 'bg-violet-500/18',
    iconText: 'text-violet-600 dark:text-violet-400',
    label: 'Kim cương',
  },
};

function getCategoryIcon(category: MilestoneCategory) {
  if (category === 'streak') return Flame;
  if (category === 'checkins') return CheckCircle2;
  return CalendarCheck2;
}

function MilestoneCard({ item }: { item: MilestoneDto }) {
  const Icon = getCategoryIcon(item.category);
  const tierStyle = TIER_STYLES[item.tier];

  return (
    <div
      className={cn(
        'flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors',
        item.unlocked ? 'border-accent/35 bg-accent-soft/25' : 'border-border-subtle bg-surface',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
            item.unlocked
              ? cn(tierStyle.iconBg, tierStyle.iconText)
              : 'bg-surface-muted text-text-muted',
          )}
        >
          {item.unlocked ? (
            <Icon className="h-5 w-5" strokeWidth={1.85} aria-hidden="true" />
          ) : (
            <Lock className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          )}
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3
              className={cn(
                'truncate text-sm font-semibold',
                item.unlocked ? 'text-text-primary' : 'text-text-secondary',
              )}
            >
              {item.title}
            </h3>
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[10px] font-semibold',
                item.unlocked
                  ? cn(tierStyle.badgeBg, tierStyle.badgeText)
                  : 'bg-surface-muted text-text-muted',
              )}
            >
              {tierStyle.label}
            </span>
          </div>
          <p className="mt-0.5 line-clamp-2 text-xs text-text-muted">{item.description}</p>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-stat font-medium text-text-secondary">
            {item.current} / {item.target} {item.unitLabel}
          </span>
          {item.unlocked ? (
            <span className="inline-flex items-center gap-1 font-semibold text-accent">
              <Award className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
              Đã đạt
            </span>
          ) : (
            <span className="font-stat font-semibold text-text-muted">{item.progress}%</span>
          )}
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          aria-valuenow={item.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`Tiến độ huy hiệu ${item.title}`}
        >
          <div
            className={cn(
              'h-full rounded-full transition-all duration-300',
              item.unlocked ? 'bg-accent' : 'bg-accent/55',
            )}
            style={{ width: `${item.progress}%` }}
          />
        </div>
      </div>
    </div>
  );
}

export interface MilestonesSectionProps {
  /** 'profile' renders a 2-column grid suited for ProfilePage's 7/12 column; 'wide' renders 3 columns on desktop for InsightsPage. */
  layout?: 'profile' | 'wide';
}

export function MilestonesSection({ layout = 'wide' }: MilestonesSectionProps) {
  const [activeTab, setActiveTab] = useState<FilterTab>('all');
  const milestonesQuery = useMilestones();
  const data = milestonesQuery.data;

  const filteredItems = useMemo(() => {
    if (!data) return [];
    const list =
      activeTab === 'all'
        ? data.milestones.items
        : data.milestones.items.filter((item) => item.category === activeTab);

    return [...list].sort((a, b) => {
      if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
      if (!a.unlocked && !b.unlocked && b.progress !== a.progress) return b.progress - a.progress;
      return a.target - b.target;
    });
  }, [data, activeTab]);

  return (
    <Card padding="lg" className="space-y-4">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Trophy className="h-4 w-4" strokeWidth={1.85} aria-hidden="true" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-headline-md text-text-primary">Huy hiệu & Cột mốc</h2>
              {data && (
                <span className="font-stat rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent">
                  {data.milestones.unlockedCount} / {data.milestones.totalCount}
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-text-secondary">
              Ghi nhận các cột mốc chuỗi ngày, tổng check-in và ngày đạt 100% lịch trình
            </p>
          </div>
        </div>

        {/* Streak Freeze Monthly Quota Pill */}
        {data && (
          <div className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-xl border border-border-subtle bg-surface-muted/70 px-3 py-1.5 text-xs">
            <Shield
              className={cn(
                'h-4 w-4',
                data.streakFreeze.remaining > 0 ? 'text-sky-500' : 'text-text-muted',
              )}
              strokeWidth={1.85}
              aria-hidden="true"
            />
            <span className="font-medium text-text-secondary">Lá chắn tháng này:</span>
            <span
              className={cn(
                'font-stat font-semibold',
                data.streakFreeze.remaining > 0 ? 'text-text-primary' : 'text-danger',
              )}
            >
              {data.streakFreeze.remaining}/{data.streakFreeze.monthlyLimit}
            </span>
            <Tooltip
              align="end"
              ariaLabel="Giải thích Lá chắn bảo vệ chuỗi"
              content="Mỗi tháng bạn có 2 lượt Lá chắn (Streak Freeze) để bảo vệ chuỗi khi lỡ bỏ qua 1 ngày có lịch. Kích hoạt ngay trong trang chi tiết từng thói quen."
            />
          </div>
        )}
      </div>

      {/* Loading */}
      {milestonesQuery.isPending && !data && (
        <div className="space-y-3">
          <Skeleton className="h-2.5 w-full rounded-full" />
          <div
            className={cn(
              'grid grid-cols-1 gap-3 sm:grid-cols-2',
              layout === 'wide' && 'lg:grid-cols-3',
            )}
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <Skeleton key={idx} className="h-28 w-full rounded-xl" />
            ))}
          </div>
        </div>
      )}

      {/* Error */}
      {milestonesQuery.isError && !data && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-danger">
            <AlertCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Không thể tải danh sách huy hiệu.</span>
          </div>
          <Button variant="secondary" size="sm" onClick={() => void milestonesQuery.refetch()}>
            <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            <span>Thử lại</span>
          </Button>
        </div>
      )}

      {/* Populated */}
      {data && (
        <>
          {/* Overall progress + Next milestone callout */}
          <div className="space-y-2.5 rounded-xl border border-border-subtle bg-surface-muted/40 p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-text-secondary">
                Tiến độ mở khóa toàn bộ huy hiệu
              </span>
              <span className="font-stat font-semibold text-accent">
                {data.milestones.completionPercentage}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all duration-300"
                style={{ width: `${data.milestones.completionPercentage}%` }}
              />
            </div>

            {data.milestones.nextMilestone ? (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-text-secondary">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles
                    className="h-3.5 w-3.5 text-accent"
                    strokeWidth={1.85}
                    aria-hidden="true"
                  />
                  <span>
                    Sắp mở khóa:{' '}
                    <strong className="font-semibold text-text-primary">
                      {data.milestones.nextMilestone.title}
                    </strong>
                  </span>
                </span>
                <span className="font-stat font-medium text-text-muted">
                  {data.milestones.nextMilestone.current}/{data.milestones.nextMilestone.target}{' '}
                  {data.milestones.nextMilestone.unitLabel} (
                  {data.milestones.nextMilestone.progress}%)
                </span>
              </div>
            ) : (
              <p className="pt-1 text-xs font-medium text-accent">
                Tuyệt vời! Bạn đã chinh phục trọn bộ huy hiệu của Oruva.
              </p>
            )}
          </div>

          {/* Category filter pills */}
          <div
            role="tablist"
            aria-label="Lọc huy hiệu theo nhóm"
            className="flex flex-wrap gap-1.5"
          >
            {FILTER_TABS.map((tab) => {
              const active = activeTab === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.value)}
                  className={cn(
                    'min-h-[34px] cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors',
                    active
                      ? 'bg-accent text-accent-on'
                      : 'bg-surface-muted text-text-secondary hover:text-text-primary',
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {/* Badges grid */}
          <div
            className={cn(
              'grid grid-cols-1 gap-3 sm:grid-cols-2',
              layout === 'wide' && 'lg:grid-cols-3',
            )}
          >
            {filteredItems.map((item) => (
              <MilestoneCard key={item.id} item={item} />
            ))}
          </div>
        </>
      )}
    </Card>
  );
}
