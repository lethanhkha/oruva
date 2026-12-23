import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertCircle,
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  BarChart3,
  CalendarDays,
  Flame,
  GripVertical,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { HABIT_CATEGORIES, type HabitCategory, type HabitWithStreakDto } from '@oruva/shared';
import { useArchiveHabit, useDeleteHabit, useHabits, useReorderHabits } from '@/api/habits';
import { ApiError } from '@/api/http';
import { QuickTemplateChips } from '@/components/habits/QuickTemplateChips';
import { Button, Card, Modal, Skeleton, Tooltip, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  formatScheduleLabel,
  formatViNumber,
  HABIT_CATEGORY_META,
  HABIT_COLOR_META,
  HABIT_ICON_MAP,
  HABIT_TIME_OF_DAY_META,
} from '@/lib/habitVisuals';
import { SPRING_NAV, STAGGER_CONTAINER, STAGGER_ITEM } from '@/lib/motionConfig';

export interface HabitsPageProps {
  onOpenCreateModal: () => void;
  onEditHabit: (habit: HabitWithStreakDto) => void;
}

export function HabitsPage({ onOpenCreateModal, onEditHabit }: HabitsPageProps) {
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<'all' | HabitCategory>('all');
  const [draggedHabitId, setDraggedHabitId] = useState<string | null>(null);
  const [dragOverHabitId, setDragOverHabitId] = useState<string | null>(null);
  const [deletingHabit, setDeletingHabit] = useState<HabitWithStreakDto | null>(null);
  const { showToast } = useToast();

  const activeQuery = useHabits(false);
  const archivedQuery = useHabits(true);
  const archiveMutation = useArchiveHabit();
  const deleteMutation = useDeleteHabit();
  const reorderMutation = useReorderHabits();

  const currentQuery = tab === 'active' ? activeQuery : archivedQuery;
  const habits = useMemo(() => currentQuery.data ?? [], [currentQuery.data]);
  const isFiltered = searchQuery.trim().length > 0 || selectedCategory !== 'all';

  const filteredHabits = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return habits.filter((habit) => {
      if (selectedCategory !== 'all' && habit.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const matchName = habit.name.toLowerCase().includes(q);
        const matchDesc = habit.description?.toLowerCase().includes(q) ?? false;
        return matchName || matchDesc;
      }
      return true;
    });
  }, [habits, searchQuery, selectedCategory]);

  const handleDropReorder = async (targetHabitId: string) => {
    if (!draggedHabitId || draggedHabitId === targetHabitId || isFiltered || tab !== 'active') {
      setDraggedHabitId(null);
      setDragOverHabitId(null);
      return;
    }
    const fromIndex = habits.findIndex((h) => h.id === draggedHabitId);
    const toIndex = habits.findIndex((h) => h.id === targetHabitId);
    setDraggedHabitId(null);
    setDragOverHabitId(null);
    if (fromIndex === -1 || toIndex === -1) return;

    const nextOrder = [...habits];
    const [moved] = nextOrder.splice(fromIndex, 1);
    if (!moved) return;
    nextOrder.splice(toIndex, 0, moved);

    try {
      await reorderMutation.mutateAsync(nextOrder.map((h) => h.id));
    } catch (err) {
      showToast({
        tone: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Không thể cập nhật thứ tự thói quen. Vui lòng thử lại.',
      });
    }
  };

  const handleMoveHabit = async (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= habits.length) return;
    const nextOrder = [...habits];
    const [moved] = nextOrder.splice(index, 1);
    if (!moved) return;
    nextOrder.splice(targetIndex, 0, moved);

    try {
      await reorderMutation.mutateAsync(nextOrder.map((h) => h.id));
    } catch (err) {
      showToast({
        tone: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Không thể cập nhật thứ tự thói quen. Vui lòng thử lại.',
      });
    }
  };

  const handleToggleArchive = async (habit: HabitWithStreakDto, archived: boolean) => {
    try {
      await archiveMutation.mutateAsync({ id: habit.id, archived });
      showToast({
        tone: 'success',
        message: archived
          ? `Đã lưu trữ "${habit.name}". Lịch sử vẫn được bảo toàn.`
          : `Đã khôi phục "${habit.name}" về danh sách theo dõi.`,
      });
    } catch (err) {
      showToast({
        tone: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Không thể cập nhật trạng thái lưu trữ. Vui lòng thử lại.',
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingHabit) return;
    try {
      await deleteMutation.mutateAsync(deletingHabit.id);
      showToast({
        tone: 'info',
        message: `Đã xóa vĩnh viễn "${deletingHabit.name}".`,
      });
      setDeletingHabit(null);
    } catch (err) {
      showToast({
        tone: 'error',
        message:
          err instanceof ApiError ? err.message : 'Không thể xóa thói quen. Vui lòng thử lại.',
      });
    }
  };

  return (
    <div className="space-y-5">
      {/* Header + Inline Tabs + Create Button */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-headline-lg text-text-primary">Thói quen của bạn</h1>
          <p className="mt-0.5 text-sm text-text-secondary">
            Quản lý lịch lặp, mục tiêu và xem thống kê riêng từng thói quen
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Tabs: Đang theo dõi / Đã lưu trữ */}
          <div
            role="tablist"
            aria-label="Trạng thái thói quen"
            className="inline-flex rounded-xl border border-border-subtle bg-surface p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'active'}
              onClick={() => setTab('active')}
              className={cn(
                'relative inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors',
                tab === 'active' ? 'text-accent-on' : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {tab === 'active' && (
                <motion.span
                  layoutId="habits-tab-active"
                  transition={SPRING_NAV}
                  className="absolute inset-0 rounded-lg bg-accent"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Đang theo dõi</span>
              <span
                className={cn(
                  'font-stat relative z-10 rounded-full px-2 py-0.5 text-xs',
                  tab === 'active'
                    ? 'bg-black/15 text-accent-on'
                    : 'bg-surface-muted text-text-muted',
                )}
              >
                {activeQuery.data?.length ?? 0}
              </span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={tab === 'archived'}
              onClick={() => setTab('archived')}
              className={cn(
                'relative inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg px-3.5 text-sm font-semibold transition-colors',
                tab === 'archived'
                  ? 'text-accent-on'
                  : 'text-text-secondary hover:text-text-primary',
              )}
            >
              {tab === 'archived' && (
                <motion.span
                  layoutId="habits-tab-active"
                  transition={SPRING_NAV}
                  className="absolute inset-0 rounded-lg bg-accent"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">Đã lưu trữ</span>
              <span
                className={cn(
                  'font-stat relative z-10 rounded-full px-2 py-0.5 text-xs',
                  tab === 'archived'
                    ? 'bg-black/15 text-accent-on'
                    : 'bg-surface-muted text-text-muted',
                )}
              >
                {archivedQuery.data?.length ?? 0}
              </span>
            </button>
          </div>

          <Tooltip
            side="bottom"
            align="end"
            ariaLabel="Giải thích Lưu trữ thói quen"
            content="Lưu trữ giúp tạm ẩn thói quen khỏi màn Hôm nay nhưng giữ nguyên lịch sử và chuỗi kỷ lục. Bạn có thể khôi phục bất cứ lúc nào."
          />

          <Button variant="primary" size="md" onClick={onOpenCreateModal}>
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Tạo thói quen mới</span>
          </Button>
        </div>
      </div>

      {/* 1. Loading State */}
      {currentQuery.isPending && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Card key={idx} className="space-y-3">
              <div className="flex items-center gap-3">
                <Skeleton className="h-10 w-10 rounded-xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
              <Skeleton className="h-8 w-full rounded-xl" />
            </Card>
          ))}
        </div>
      )}

      {/* 2. Error State */}
      {!currentQuery.isPending && currentQuery.isError && (
        <Card className="border-danger/30 bg-danger-soft">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} />
              <div>
                <p className="text-sm font-semibold text-danger">
                  Không thể tải danh sách thói quen
                </p>
                <p className="mt-0.5 text-xs text-text-secondary">
                  {currentQuery.error instanceof Error
                    ? currentQuery.error.message
                    : 'Vui lòng kiểm tra kết nối mạng và thử lại.'}
                </p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={() => void currentQuery.refetch()}>
              <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              <span>Thử lại</span>
            </Button>
          </div>
        </Card>
      )}

      {/* 3. Empty State */}
      {!currentQuery.isPending && !currentQuery.isError && habits.length === 0 && (
        <Card className="flex flex-col items-center justify-center px-6 py-12 text-center">
          {tab === 'active' ? (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
                <CalendarDays className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h2 className="text-headline-md mt-4 text-text-primary">Bạn chưa có thói quen nào</h2>
              <p className="mt-1.5 max-w-md text-sm text-text-secondary">
                Bắt đầu nhẹ nhàng với một trong 3 gợi ý phổ biến dưới đây chỉ bằng 1 chạm, hoặc tự
                tạo thói quen theo nhịp sống riêng của bạn.
              </p>

              <div className="mt-5">
                <QuickTemplateChips />
              </div>

              <Button variant="primary" size="md" onClick={onOpenCreateModal} className="mt-5">
                <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Tạo thói quen đầu tiên</span>
              </Button>
            </>
          ) : (
            <>
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-muted text-text-muted">
                <Archive className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
              </div>
              <h2 className="text-headline-md mt-4 text-text-primary">
                Chưa có thói quen nào được lưu trữ
              </h2>
              <p className="mt-1.5 max-w-md text-sm text-text-secondary">
                Khi bạn tạm dừng một thói quen, hãy chọn Lưu trữ để ẩn khỏi màn hình Hôm nay mà vẫn
                giữ nguyên lịch sử và chuỗi ngày kỷ lục.
              </p>
            </>
          )}
        </Card>
      )}

      {/* Search & Category Filters */}
      {!currentQuery.isPending && !currentQuery.isError && habits.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-muted"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm thói quen..."
              aria-label="Tìm thói quen"
              className="min-h-[40px] w-full rounded-xl border border-border-subtle bg-surface py-2 pr-8 pl-9 text-sm text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer text-text-muted hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2} />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={cn(
                'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                selectedCategory === 'all'
                  ? 'border-accent bg-accent-soft text-accent-text'
                  : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover',
              )}
            >
              Tất cả
            </button>
            {HABIT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={cn(
                  'cursor-pointer rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                  selectedCategory === cat
                    ? 'border-accent bg-accent-soft text-accent-text'
                    : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover',
                )}
              >
                {HABIT_CATEGORY_META[cat].label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4. Populated List (3 columns on wide Desktop) */}
      {!currentQuery.isPending &&
        !currentQuery.isError &&
        habits.length > 0 &&
        (filteredHabits.length === 0 ? (
          <Card className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-text-primary">
              Không tìm thấy thói quen nào khớp với bộ lọc hiện tại.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
            >
              Đặt lại bộ lọc
            </Button>
          </Card>
        ) : (
          <motion.div
            key={`${tab}-${selectedCategory}`}
            variants={STAGGER_CONTAINER}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
          >
            {filteredHabits.map((habit, index) => {
              const colorMeta = HABIT_COLOR_META[habit.colorToken];
              const Icon = HABIT_ICON_MAP[habit.iconName].icon;
              const timeMeta = HABIT_TIME_OF_DAY_META[habit.timeOfDay];
              const TimeIcon = timeMeta.icon;
              const unitSuffix = habit.unit ? ` ${habit.unit}` : '';
              const canDragReorder = tab === 'active' && !isFiltered && habits.length > 1;

              return (
                <motion.div
                  key={habit.id}
                  variants={STAGGER_ITEM}
                  draggable={canDragReorder}
                  onDragStart={() => setDraggedHabitId(habit.id)}
                  onDragOver={(e) => {
                    if (!canDragReorder) return;
                    e.preventDefault();
                    if (dragOverHabitId !== habit.id) setDragOverHabitId(habit.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverHabitId === habit.id) setDragOverHabitId(null);
                  }}
                  onDrop={(e) => {
                    if (!canDragReorder) return;
                    e.preventDefault();
                    void handleDropReorder(habit.id);
                  }}
                  onDragEnd={() => {
                    setDraggedHabitId(null);
                    setDragOverHabitId(null);
                  }}
                  className={cn(
                    draggedHabitId === habit.id && 'opacity-50',
                    dragOverHabitId === habit.id && 'ring-2 ring-accent rounded-2xl',
                  )}
                >
                  <Card interactive className="flex h-full flex-col justify-between gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        {canDragReorder && (
                          <span
                            title="Kéo thả để sắp xếp thứ tự"
                            className="mt-2.5 hidden cursor-grab text-text-muted sm:inline-flex"
                          >
                            <GripVertical
                              className="h-4 w-4"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                          </span>
                        )}
                        <span
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                          style={{ backgroundColor: colorMeta.softBg, color: colorMeta.cssVar }}
                        >
                          <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                        </span>

                        <div className="min-w-0">
                          <Link
                            to={`/habits/${habit.id}`}
                            className="block truncate text-base font-semibold text-text-primary transition-colors hover:text-accent"
                          >
                            {habit.name}
                          </Link>
                          {habit.description && (
                            <p className="mt-0.5 line-clamp-2 text-xs text-text-secondary">
                              {habit.description}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-text-secondary">
                              {habit.frequencyType === 'weekly_target' && habit.weeklyTarget
                                ? `${habit.weeklyTarget} ngày/tuần`
                                : formatScheduleLabel(habit.scheduleDays)}
                            </span>
                            <span className="font-stat rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-text-secondary">
                              {habit.type === 'measurable'
                                ? `${habit.goalDirection === 'at_most' ? '≤ ' : ''}${formatViNumber(habit.targetValue)}${unitSuffix} (mỗi lần +${formatViNumber(habit.stepValue)})`
                                : 'Đánh dấu xong'}
                            </span>
                            {habit.category && habit.category !== 'general' && (
                              <span className="rounded-full bg-surface-muted px-2.5 py-0.5 font-medium text-text-secondary">
                                {HABIT_CATEGORY_META[habit.category].label}
                              </span>
                            )}
                            {habit.timeOfDay !== 'anytime' && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-accent-soft px-2.5 py-0.5 font-medium text-accent">
                                <TimeIcon
                                  className="h-3 w-3"
                                  strokeWidth={1.75}
                                  aria-hidden="true"
                                />
                                <span>{timeMeta.shortLabel}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {habit.streak.current > 0 && (
                        <span className="font-stat inline-flex shrink-0 items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak">
                          <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                          {habit.streak.current} ngày
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border-subtle pt-3">
                      <Link
                        to={`/habits/${habit.id}`}
                        className="font-stat inline-flex items-center gap-1.5 text-xs text-text-muted transition-colors hover:text-accent"
                      >
                        <BarChart3 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                        <span>Kỷ lục: {habit.streak.longest} ngày</span>
                      </Link>

                      <div className="flex items-center gap-1">
                        {tab === 'active' ? (
                          <>
                            {canDragReorder && (
                              <>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => void handleMoveHabit(index, -1)}
                                  disabled={index === 0 || reorderMutation.isPending}
                                  aria-label={`Đưa ${habit.name} lên trên`}
                                  title="Đưa lên trên"
                                  className="h-8 w-8 text-text-muted hover:text-text-primary"
                                >
                                  <ArrowUp
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => void handleMoveHabit(index, 1)}
                                  disabled={
                                    index === habits.length - 1 || reorderMutation.isPending
                                  }
                                  aria-label={`Đưa ${habit.name} xuống dưới`}
                                  title="Đưa xuống dưới"
                                  className="h-8 w-8 text-text-muted hover:text-text-primary"
                                >
                                  <ArrowDown
                                    className="h-3.5 w-3.5"
                                    strokeWidth={1.75}
                                    aria-hidden="true"
                                  />
                                </Button>
                              </>
                            )}
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => onEditHabit(habit)}
                              aria-label={`Sửa ${habit.name}`}
                            >
                              <Pencil
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Sửa</span>
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => void handleToggleArchive(habit, true)}
                              disabled={archiveMutation.isPending}
                              aria-label={`Lưu trữ ${habit.name}`}
                            >
                              <Archive
                                className="h-3.5 w-3.5"
                                strokeWidth={1.75}
                                aria-hidden="true"
                              />
                              <span>Lưu trữ</span>
                            </Button>
                          </>
                        ) : (
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => void handleToggleArchive(habit, false)}
                            disabled={archiveMutation.isPending}
                          >
                            <ArchiveRestore
                              className="h-3.5 w-3.5"
                              strokeWidth={1.75}
                              aria-hidden="true"
                            />
                            <span>Khôi phục</span>
                          </Button>
                        )}

                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setDeletingHabit(habit)}
                          aria-label={`Xóa vĩnh viễn ${habit.name}`}
                          className="text-text-muted hover:bg-danger-soft hover:text-danger"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </Button>
                      </div>
                    </div>
                  </Card>
                </motion.div>
              );
            })}
          </motion.div>
        ))}

      {/* Permanent Delete Confirmation Modal */}
      <Modal
        open={Boolean(deletingHabit)}
        onClose={() => setDeletingHabit(null)}
        title="Xóa vĩnh viễn thói quen?"
        description={
          deletingHabit
            ? `Thói quen "${deletingHabit.name}" cùng toàn bộ lịch sử check-in sẽ bị xóa và không thể khôi phục.`
            : undefined
        }
        footer={
          <>
            {deletingHabit && !deletingHabit.isArchived && (
              <Button
                variant="secondary"
                onClick={() => {
                  const target = deletingHabit;
                  setDeletingHabit(null);
                  void handleToggleArchive(target, true);
                }}
              >
                Lưu trữ thay thế
              </Button>
            )}
            <Button variant="secondary" onClick={() => setDeletingHabit(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => void handleConfirmDelete()}
            >
              Xóa vĩnh viễn
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-text-secondary">
          Nếu bạn chỉ muốn tạm ngừng theo dõi mà vẫn giữ nguyên biểu đồ Heatmap và chuỗi kỷ lục,
          Oruva khuyên bạn nên chọn <strong>Lưu trữ</strong> thay vì xóa vĩnh viễn.
        </p>
      </Modal>
    </div>
  );
}
