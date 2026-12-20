import { useEffect, useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { Check, Flame, MessageSquareText, Minus, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { HabitWithStreakDto, TodayHabitItemDto } from '@oruva/shared';
import { Tooltip } from '@/components/ui';
import { cn } from '@/lib/cn';
import { formatViNumber, HABIT_COLOR_META, HABIT_ICON_MAP } from '@/lib/habitVisuals';
import { SPRING_TACTILE } from '@/lib/motionConfig';

export interface TodayHabitCardProps {
  item: TodayHabitItemDto;
  onUpdateValue: (habitId: string, nextValue: number) => void;
  onUpdateNote?: (habitId: string, nextNote: string | null) => void;
  onEditHabit?: (habit: HabitWithStreakDto) => void;
}

export function TodayHabitCard({
  item,
  onUpdateValue,
  onUpdateNote,
  onEditHabit,
}: TodayHabitCardProps) {
  const { habit, log, weeklyProgress } = item;
  const colorMeta = HABIT_COLOR_META[habit.colorToken];
  const Icon = HABIT_ICON_MAP[habit.iconName].icon;

  const [editingNumber, setEditingNumber] = useState(false);
  const [draftNumber, setDraftNumber] = useState(String(log.value));
  const [editingNote, setEditingNote] = useState(false);
  const [draftNote, setDraftNote] = useState(log.note ?? '');

  useEffect(() => {
    if (!editingNumber) {
      setDraftNumber(String(log.value));
    }
  }, [log.value, editingNumber]);

  useEffect(() => {
    if (!editingNote) {
      setDraftNote(log.note ?? '');
    }
  }, [log.note, editingNote]);

  const handleOpenNoteEditor = () => {
    setDraftNote(log.note ?? '');
    setEditingNote(true);
  };

  const handleSaveNote = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = draftNote.trim();
    const nextNote = trimmed.length > 0 ? trimmed : null;
    if (nextNote !== (log.note ?? null)) {
      onUpdateNote?.(habit.id, nextNote);
    }
    setEditingNote(false);
  };

  const handleClearNote = () => {
    setDraftNote('');
    if (log.note) {
      onUpdateNote?.(habit.id, null);
    }
    setEditingNote(false);
  };

  const noteButtonAriaLabel = log.note ? `Sửa ghi chú ${habit.name}` : `Thêm ghi chú ${habit.name}`;

  const renderNoteArea = () => {
    if (editingNote) {
      return (
        <form onSubmit={handleSaveNote} className="mt-2.5 flex items-center gap-1.5">
          <input
            type="text"
            maxLength={240}
            value={draftNote}
            onChange={(e) => setDraftNote(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                setEditingNote(false);
                setDraftNote(log.note ?? '');
              }
            }}
            placeholder="Ghi chú nhanh cho ngày này..."
            autoFocus
            aria-label={`Nhập ghi chú cho ${habit.name}`}
            className="min-h-[36px] min-w-0 flex-1 rounded-xl border border-border-subtle bg-surface px-3 py-1.5 text-xs text-text-primary placeholder:text-text-muted focus:border-accent focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Lưu ghi chú"
            className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1 rounded-xl bg-accent px-2.5 text-xs font-semibold text-accent-on transition-colors hover:bg-accent-hover"
          >
            <Check className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span>Lưu</span>
          </button>
          {log.note && (
            <button
              type="button"
              onClick={handleClearNote}
              aria-label="Xóa ghi chú"
              title="Xóa ghi chú"
              className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border-subtle bg-surface text-text-muted transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
            >
              <Trash2 className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setEditingNote(false);
              setDraftNote(log.note ?? '');
            }}
            aria-label="Đóng ô ghi chú"
            className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-xl text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
          >
            <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </form>
      );
    }

    if (log.note) {
      return (
        <button
          type="button"
          onClick={handleOpenNoteEditor}
          className="mt-2 flex w-full cursor-pointer items-center gap-1.5 rounded-xl bg-surface-muted/70 px-2.5 py-1.5 text-left text-xs text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
        >
          <MessageSquareText
            className="h-3.5 w-3.5 shrink-0 text-accent"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <span className="line-clamp-1">{log.note}</span>
        </button>
      );
    }

    return null;
  };

  const handleToggleBoolean = () => {
    onUpdateValue(habit.id, log.completed ? 0 : 1);
  };

  const handleStep = (delta: number) => {
    const next = Math.max(0, Math.round((log.value + delta) * 100) / 100);
    onUpdateValue(habit.id, next);
  };

  const handleDirectNumberSubmit = (event: FormEvent) => {
    event.preventDefault();
    const parsed = Number(draftNumber.replace(',', '.'));
    if (Number.isFinite(parsed) && parsed >= 0) {
      onUpdateValue(habit.id, Math.round(parsed * 100) / 100);
    } else {
      setDraftNumber(String(log.value));
    }
    setEditingNumber(false);
  };

  const progressPercent =
    habit.type === 'measurable' && log.targetSnapshot > 0
      ? Math.min(100, Math.round((log.value / log.targetSnapshot) * 100))
      : log.completed
        ? 100
        : 0;

  if (habit.type === 'boolean') {
    return (
      <motion.div
        layout
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.18 }}
        className={cn(
          'group rounded-2xl border p-3.5 transition-colors sm:p-4',
          log.completed
            ? 'border-border-subtle bg-surface-muted'
            : 'border-border-subtle bg-surface hover:border-border-hover',
        )}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            {/* 1-tap spring check button (min 44x44 touch target) */}
            <motion.button
              type="button"
              onClick={handleToggleBoolean}
              whileTap={{ scale: 0.92 }}
              aria-label={
                log.completed
                  ? `Bỏ đánh dấu hoàn thành ${habit.name}`
                  : `Đánh dấu hoàn thành ${habit.name}`
              }
              aria-pressed={log.completed}
              className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
              <motion.span
                animate={{
                  scale: log.completed ? [0.85, 1.08, 1] : 1,
                  backgroundColor: log.completed ? 'var(--accent-primary)' : 'transparent',
                  borderColor: log.completed ? 'var(--accent-primary)' : 'var(--border-hover)',
                }}
                transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                className="flex h-8 w-8 items-center justify-center rounded-full border-2"
              >
                {log.completed ? (
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                    <motion.path
                      d="M3.5 8.2L6.6 11.3L12.6 4.8"
                      stroke="var(--accent-on-primary)"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      initial={{ pathLength: 0 }}
                      animate={{ pathLength: 1 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                    />
                  </svg>
                ) : (
                  <Icon
                    className="h-4 w-4"
                    style={{ color: colorMeta.cssVar }}
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                )}
              </motion.span>
            </motion.button>

            <button
              type="button"
              onClick={handleToggleBoolean}
              className="min-w-0 flex-1 cursor-pointer text-left"
            >
              <p
                className={cn(
                  'truncate text-base font-medium transition-colors',
                  log.completed ? 'text-text-secondary line-through' : 'text-text-primary',
                )}
              >
                {habit.name}
              </p>
              {habit.description && (
                <p className="mt-0.5 truncate text-xs text-text-muted">{habit.description}</p>
              )}
            </button>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {weeklyProgress && (
              <span
                className={cn(
                  'font-stat inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
                  weeklyProgress.met
                    ? 'bg-accent-soft text-accent'
                    : 'bg-surface-muted text-text-secondary',
                )}
                title={`Mục tiêu tuần: ${weeklyProgress.completed}/${weeklyProgress.target} ngày`}
              >
                {weeklyProgress.completed}/{weeklyProgress.target} tuần
              </span>
            )}
            {habit.streak.current > 0 && (
              <span
                className="font-stat inline-flex items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak"
                title={`Chuỗi dài nhất: ${habit.streak.longest} ngày`}
              >
                <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                {habit.streak.current} ngày
              </span>
            )}
            {onUpdateNote && (
              <button
                type="button"
                onClick={handleOpenNoteEditor}
                aria-label={noteButtonAriaLabel}
                title={noteButtonAriaLabel}
                className={cn(
                  'flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-surface-muted hover:text-text-primary',
                  log.note
                    ? 'text-accent opacity-100'
                    : 'text-text-muted opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100',
                )}
              >
                <MessageSquareText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
            {onEditHabit && (
              <button
                type="button"
                onClick={() => onEditHabit(habit)}
                aria-label={`Chỉnh sửa ${habit.name}`}
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-muted opacity-80 transition-colors hover:bg-surface-muted hover:text-text-primary sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        {renderNoteArea()}
      </motion.div>
    );
  }

  // Measurable Habit Card
  const stepLabel = formatViNumber(habit.stepValue);
  const unitSuffix = habit.unit ? ` ${habit.unit}` : '';
  const exceeded = log.value > log.targetSnapshot;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.18 }}
      className={cn(
        'group space-y-3 rounded-2xl border p-4 transition-colors',
        log.completed
          ? 'border-border-subtle bg-surface-muted'
          : 'border-border-subtle bg-surface hover:border-border-hover',
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{
              backgroundColor: log.completed ? 'var(--accent-primary-soft)' : colorMeta.softBg,
              color: log.completed ? 'var(--accent-primary)' : colorMeta.cssVar,
            }}
          >
            <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </span>

          <div className="min-w-0">
            <p
              className={cn(
                'truncate text-base font-medium',
                log.completed ? 'text-text-secondary' : 'text-text-primary',
              )}
            >
              {habit.name}
            </p>

            {editingNumber ? (
              <form
                onSubmit={handleDirectNumberSubmit}
                className="mt-1 flex items-center gap-1.5"
              >
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={draftNumber}
                  onChange={(e) => setDraftNumber(e.target.value)}
                  onBlur={handleDirectNumberSubmit}
                  autoFocus
                  aria-label={`Nhập số lượng cho ${habit.name}`}
                  className="font-stat h-7 w-24 rounded-lg border border-accent bg-surface px-2 text-xs font-medium text-text-primary outline-none"
                />
                <span className="font-stat text-xs text-text-muted">
                  / {formatViNumber(log.targetSnapshot)}
                  {unitSuffix}
                </span>
              </form>
            ) : (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setEditingNumber(true)}
                  className="font-stat inline-flex cursor-pointer flex-wrap items-center gap-x-1.5 gap-y-1 text-left text-xs text-text-secondary hover:text-text-primary"
                >
                  <span className="whitespace-nowrap">
                    <strong className="font-semibold text-text-primary">
                      {formatViNumber(log.value)}
                    </strong>{' '}
                    / {habit.goalDirection === 'at_most' ? '≤ ' : ''}
                    {formatViNumber(log.targetSnapshot)}
                    {unitSuffix}
                  </span>
                  {exceeded && (
                    <span
                      className={cn(
                        'whitespace-nowrap rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                        habit.goalDirection === 'at_most'
                          ? 'bg-danger-soft text-danger'
                          : 'bg-accent-soft text-accent',
                      )}
                    >
                      {habit.goalDirection === 'at_most' ? 'Vượt giới hạn' : 'Vượt mục tiêu'}
                    </span>
                  )}
                </button>
                <Tooltip
                  side="top"
                  align="start"
                  ariaLabel="Mẹo nhập số nhanh"
                  content="Bấm trực tiếp vào con số để gõ tay nhanh (ví dụ nhập thẳng 1500) thay vì bấm nút + nhiều lần."
                />
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {weeklyProgress && (
            <span
              className={cn(
                'font-stat inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium',
                weeklyProgress.met
                  ? 'bg-accent-soft text-accent'
                  : 'bg-surface-muted text-text-secondary',
              )}
              title={`Mục tiêu tuần: ${weeklyProgress.completed}/${weeklyProgress.target} ngày`}
            >
              {weeklyProgress.completed}/{weeklyProgress.target} tuần
            </span>
          )}
          {habit.streak.current > 0 && (
            <span
              className="font-stat inline-flex items-center gap-1 rounded-full bg-streak-soft px-2.5 py-1 text-xs font-medium text-streak"
              title={`Chuỗi dài nhất: ${habit.streak.longest} ngày`}
            >
              <Flame className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              {habit.streak.current} ngày
            </span>
          )}
          {onUpdateNote && (
            <button
              type="button"
              onClick={handleOpenNoteEditor}
              aria-label={noteButtonAriaLabel}
              title={noteButtonAriaLabel}
              className={cn(
                'flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl transition-colors hover:bg-surface-muted hover:text-text-primary',
                log.note
                  ? 'text-accent opacity-100'
                  : 'text-text-muted opacity-80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100',
              )}
            >
              <MessageSquareText className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
          {onEditHabit && (
            <button
              type="button"
              onClick={() => onEditHabit(habit)}
              aria-label={`Chỉnh sửa ${habit.name}`}
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl text-text-muted opacity-80 transition-colors hover:bg-surface-muted hover:text-text-primary sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
            >
              <Pencil className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Progress bar + Stepper controls */}
      <div className="flex items-center gap-3">
        <div
          className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-muted"
          role="progressbar"
          aria-valuenow={log.value}
          aria-valuemin={0}
          aria-valuemax={log.targetSnapshot}
          aria-label={`Tiến độ ${habit.name}`}
        >
          <motion.div
            className="h-full origin-left rounded-full"
            initial={false}
            animate={{ scaleX: progressPercent / 100 }}
            transition={SPRING_TACTILE}
            style={{
              width: '100%',
              backgroundColor: log.completed ? 'var(--accent-primary)' : colorMeta.cssVar,
            }}
          />
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => handleStep(-habit.stepValue)}
            disabled={log.value <= 0}
            aria-label={`Giảm ${stepLabel}${unitSuffix} cho ${habit.name}`}
            className="font-stat inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-0.5 rounded-xl border border-border-subtle bg-surface px-2.5 text-xs font-semibold text-text-secondary transition-colors hover:border-border-hover hover:text-text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            <span className="hidden sm:inline">{stepLabel}</span>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => handleStep(habit.stepValue)}
            aria-label={`Cộng ${stepLabel}${unitSuffix} cho ${habit.name}`}
            className="font-stat inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center gap-0.5 rounded-xl bg-accent px-3 text-xs font-semibold text-accent-on transition-colors hover:bg-accent-hover"
          >
            <Plus className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />
            <span>
              {stepLabel}
              {unitSuffix}
            </span>
          </motion.button>
        </div>
      </div>
      {renderNoteArea()}
    </motion.div>
  );
}
