import { useEffect, useState, type FormEvent } from 'react';
import {
  createHabitSchema,
  HABIT_CATEGORIES,
  HABIT_COLOR_TOKENS,
  HABIT_ICON_NAMES,
  updateHabitSchema,
  type HabitCategory,
  type HabitColorToken,
  type HabitFrequencyType,
  type HabitGoalDirection,
  type HabitIconName,
  type HabitTimeOfDay,
  type HabitType,
  type HabitWithStreakDto,
} from '@oruva/shared';
import { Bell, Check, X } from 'lucide-react';
import { useCreateHabit, useUpdateHabit } from '@/api/habits';
import { ApiError } from '@/api/http';
import { Button, Input, Modal, Tooltip, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import {
  formatViNumber,
  HABIT_CATEGORY_META,
  HABIT_COLOR_META,
  HABIT_ICON_MAP,
  HABIT_TIME_OF_DAY_META,
  WEEKDAY_OPTIONS,
} from '@/lib/habitVisuals';

export interface HabitFormModalProps {
  open: boolean;
  onClose: () => void;
  editingHabit?: HabitWithStreakDto | null;
}

type FieldErrors = Partial<
  Record<
    'name' | 'description' | 'targetValue' | 'unit' | 'stepValue' | 'scheduleDays' | 'reminderTime',
    string
  >
>;

export function HabitFormModal({ open, onClose, editingHabit = null }: HabitFormModalProps) {
  const isEditing = Boolean(editingHabit);
  const { showToast } = useToast();
  const createHabit = useCreateHabit();
  const updateHabit = useUpdateHabit();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<HabitType>('boolean');
  const [targetValue, setTargetValue] = useState('2000');
  const [unit, setUnit] = useState('ml');
  const [stepValue, setStepValue] = useState('250');
  const [scheduleDays, setScheduleDays] = useState<number[]>([1, 2, 3, 4, 5, 6, 7]);
  const [frequencyType, setFrequencyType] = useState<HabitFrequencyType>('specific_days');
  const [weeklyTarget, setWeeklyTarget] = useState<number>(3);
  const [goalDirection, setGoalDirection] = useState<HabitGoalDirection>('at_least');
  const [category, setCategory] = useState<HabitCategory>('general');
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDay>('anytime');
  const [reminderTime, setReminderTime] = useState<string>('');
  const [colorToken, setColorToken] = useState<HabitColorToken>('emerald');
  const [iconName, setIconName] = useState<HabitIconName>('check-circle-2');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      setName(editingHabit.name);
      setDescription(editingHabit.description ?? '');
      setType(editingHabit.type);
      setTargetValue(String(editingHabit.targetValue));
      setUnit(editingHabit.unit ?? '');
      setStepValue(String(editingHabit.stepValue));
      setScheduleDays([...editingHabit.scheduleDays]);
      setFrequencyType(editingHabit.frequencyType ?? 'specific_days');
      setWeeklyTarget(editingHabit.weeklyTarget ?? 3);
      setGoalDirection(editingHabit.goalDirection ?? 'at_least');
      setCategory(editingHabit.category ?? 'general');
      setTimeOfDay(editingHabit.timeOfDay);
      setReminderTime(editingHabit.reminderTime ?? '');
      setColorToken(editingHabit.colorToken);
      setIconName(editingHabit.iconName);
    } else {
      setName('');
      setDescription('');
      setType('boolean');
      setTargetValue('2000');
      setUnit('ml');
      setStepValue('250');
      setScheduleDays([1, 2, 3, 4, 5, 6, 7]);
      setFrequencyType('specific_days');
      setWeeklyTarget(3);
      setGoalDirection('at_least');
      setCategory('general');
      setTimeOfDay('anytime');
      setReminderTime('');
      setColorToken('emerald');
      setIconName('check-circle-2');
    }
    setErrors({});
    setFormError(null);
  }, [open, editingHabit]);

  const toggleDay = (day: number) => {
    setScheduleDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b),
    );
    if (errors.scheduleDays) {
      setErrors((prev) => ({ ...prev, scheduleDays: undefined }));
    }
  };

  const isSubmitting = createHabit.isPending || updateHabit.isPending;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);

    const parsedTarget = Number(targetValue);
    const parsedStep = Number(stepValue);

    if (isEditing && editingHabit) {
      const payload = {
        name,
        description: description.trim() || null,
        scheduleDays,
        frequencyType,
        weeklyTarget: frequencyType === 'weekly_target' ? weeklyTarget : null,
        goalDirection: editingHabit.type === 'measurable' ? goalDirection : 'at_least',
        category,
        timeOfDay,
        reminderTime: reminderTime.trim() || null,
        colorToken,
        iconName,
        ...(editingHabit.type === 'measurable'
          ? {
              targetValue: parsedTarget,
              unit: unit.trim() || null,
              stepValue: parsedStep,
            }
          : {}),
      };

      const check = updateHabitSchema.safeParse(payload);
      if (!check.success) {
        const nextErrors: FieldErrors = {};
        for (const issue of check.error.issues) {
          const field = issue.path[0] as keyof FieldErrors | undefined;
          if (field && !nextErrors[field]) {
            nextErrors[field] = issue.message;
          }
        }
        setErrors(nextErrors);
        return;
      }

      try {
        await updateHabit.mutateAsync({ id: editingHabit.id, data: check.data });
        showToast({
          tone: 'success',
          message: `Đã cập nhật "${check.data.name ?? editingHabit.name}".`,
        });
        onClose();
      } catch (err) {
        if (err instanceof ApiError) {
          setFormError(err.message);
        } else {
          setFormError('Không thể cập nhật thói quen. Vui lòng thử lại.');
        }
      }
      return;
    }

    const payload = {
      name,
      description: description.trim() || null,
      type,
      ...(type === 'measurable'
        ? {
            targetValue: parsedTarget,
            unit: unit.trim() || null,
            stepValue: parsedStep,
          }
        : {}),
      scheduleDays,
      frequencyType,
      weeklyTarget: frequencyType === 'weekly_target' ? weeklyTarget : null,
      goalDirection: type === 'measurable' ? goalDirection : 'at_least',
      category,
      timeOfDay,
      reminderTime: reminderTime.trim() || null,
      colorToken,
      iconName,
    };

    const check = createHabitSchema.safeParse(payload);
    if (!check.success) {
      const nextErrors: FieldErrors = {};
      for (const issue of check.error.issues) {
        const field = issue.path[0] as keyof FieldErrors | undefined;
        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    try {
      await createHabit.mutateAsync(check.data);
      showToast({ tone: 'success', message: `Đã tạo thói quen "${check.data.name}".` });
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setFormError(err.message);
      } else {
        setFormError('Không thể tạo thói quen. Vui lòng thử lại.');
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Chỉnh sửa thói quen' : 'Tạo thói quen mới'}
      description={
        isEditing
          ? 'Thay đổi mục tiêu chỉ áp dụng từ hôm nay, lịch sử cũ vẫn được giữ nguyên.'
          : 'Thiết lập nhanh lịch lặp, mục tiêu và phong cách cho thói quen của bạn.'
      }
      footer={
        <>
          <Button variant="secondary" type="button" onClick={onClose} disabled={isSubmitting}>
            Hủy
          </Button>
          <Button variant="primary" type="submit" form="habit-form" loading={isSubmitting}>
            {isEditing ? 'Lưu thay đổi' : 'Tạo thói quen'}
          </Button>
        </>
      }
    >
      <form id="habit-form" onSubmit={(e) => void handleSubmit(e)} className="space-y-5" noValidate>
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-sm text-danger"
          >
            {formError}
          </div>
        )}

        <div className="space-y-3">
          <Input
            label="Tên thói quen"
            placeholder="Ví dụ: Uống đủ nước, Đọc sách buổi tối..."
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
            }}
            error={errors.name}
            maxLength={80}
            autoFocus
          />

          <Input
            label="Mô tả ngắn (tùy chọn)"
            placeholder="Lời nhắc nhỏ giúp bạn giữ động lực"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((prev) => ({ ...prev, description: undefined }));
            }}
            error={errors.description}
            maxLength={240}
          />
        </div>

        {/* Habit Type Segmented Control */}
        <div className="space-y-2">
          <div className="flex items-center gap-1.5">
            <span className="text-sm font-medium text-text-primary">Loại thói quen</span>
            <Tooltip
              align="start"
              ariaLabel="Giải thích loại thói quen"
              content="Chọn 'Đánh dấu xong' cho việc chỉ cần làm/chưa làm (vd: Thiền). Chọn 'Đếm theo số lượng' khi cần tích lũy từng chút trong ngày (vd: uống 2.000 ml nước)."
            />
          </div>
          <div
            role="radiogroup"
            aria-label="Loại thói quen"
            className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1"
          >
            {(
              [
                { value: 'boolean', label: 'Đánh dấu xong' },
                { value: 'measurable', label: 'Đếm theo số lượng' },
              ] as const
            ).map((option) => {
              const active = type === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={isEditing}
                  onClick={() => setType(option.value)}
                  className={cn(
                    'min-h-[40px] cursor-pointer rounded-lg px-3 text-xs font-semibold transition-colors sm:text-sm',
                    active
                      ? 'bg-surface text-text-primary shadow-xs'
                      : 'text-text-secondary hover:text-text-primary',
                    isEditing && 'cursor-not-allowed opacity-70',
                  )}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
          {isEditing && (
            <p className="text-xs text-text-muted">
              Loại thói quen được giữ cố định để bảo toàn dữ liệu lịch sử.
            </p>
          )}
        </div>

        {/* Measurable Fields */}
        {type === 'measurable' && (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text-secondary">
                Kiểu mục tiêu số lượng
              </span>
              <div
                role="radiogroup"
                aria-label="Kiểu mục tiêu số lượng"
                className="grid grid-cols-2 gap-1.5 rounded-xl bg-surface-muted p-1"
              >
                {(
                  [
                    { value: 'at_least', label: 'Đạt tối thiểu (≥)' },
                    { value: 'at_most', label: 'Giới hạn tối đa (≤)' },
                  ] as const
                ).map((opt) => {
                  const active = goalDirection === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setGoalDirection(opt.value)}
                      className={cn(
                        'min-h-[36px] cursor-pointer rounded-lg px-2.5 text-xs font-semibold transition-colors',
                        active
                          ? 'bg-surface text-text-primary shadow-xs'
                          : 'text-text-secondary hover:text-text-primary',
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Input
                label="Mục tiêu/ngày"
                labelTooltip="Con số cần đạt trong 1 ngày để tính là hoàn thành. Ví dụ: 2.000 ml nước hoặc 20 trang sách."
                labelTooltipAlign="start"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={targetValue}
                onChange={(e) => {
                  setTargetValue(e.target.value);
                  if (errors.targetValue)
                    setErrors((prev) => ({ ...prev, targetValue: undefined }));
                }}
                error={errors.targetValue}
                className="font-stat"
              />
              <Input
                label="Đơn vị"
                placeholder="ml, trang, phút..."
                value={unit}
                onChange={(e) => {
                  setUnit(e.target.value);
                  if (errors.unit) setErrors((prev) => ({ ...prev, unit: undefined }));
                }}
                error={errors.unit}
                maxLength={32}
              />
              <Input
                label="Mỗi lần bấm +"
                labelTooltip="Số lượng cộng thêm mỗi lần bạn bấm nút + ở màn Hôm nay. Ví dụ: đặt 250 thì mỗi lần bấm sẽ cộng thêm 250 ml (1 ly nước)."
                labelTooltipAlign="end"
                type="number"
                inputMode="decimal"
                min="0.01"
                step="any"
                value={stepValue}
                onChange={(e) => {
                  setStepValue(e.target.value);
                  if (errors.stepValue) setErrors((prev) => ({ ...prev, stepValue: undefined }));
                }}
                error={errors.stepValue}
                className="font-stat"
              />
            </div>

            {Number(targetValue) > 0 && Number(stepValue) > 0 && (
              <p className="rounded-xl bg-surface-muted px-3 py-2 text-xs text-text-secondary">
                Ví dụ: Mỗi lần bấm nút sẽ cộng{' '}
                <strong className="font-stat text-text-primary">
                  +{formatViNumber(Number(stepValue))}
                  {unit.trim() ? ` ${unit.trim()}` : ''}
                </strong>{' '}
                — cần khoảng{' '}
                <strong className="font-stat text-text-primary">
                  {Math.max(1, Math.ceil(Number(targetValue) / Number(stepValue)))}
                </strong>{' '}
                lần bấm để đạt{' '}
                <span className="font-stat">
                  {formatViNumber(Number(targetValue))}
                  {unit.trim() ? ` ${unit.trim()}` : ''}
                </span>
                .
              </p>
            )}
          </div>
        )}

        {/* Frequency & Schedule */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-medium text-text-primary">Tần suất thực hiện</span>
              <Tooltip
                align="start"
                ariaLabel="Giải thích tần suất thực hiện"
                content="Chọn 'Ngày cố định' để lặp theo thứ cụ thể, hoặc 'Mục tiêu tuần' (vd: 3 ngày/tuần) để linh hoạt chọn ngày bất kỳ trong tuần."
              />
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
              {(
                [
                  { value: 'specific_days', label: 'Ngày cố định' },
                  { value: 'weekly_target', label: 'Mục tiêu tuần' },
                ] as const
              ).map((opt) => {
                const active = frequencyType === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setFrequencyType(opt.value)}
                    className={cn(
                      'cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors',
                      active
                        ? 'bg-surface text-text-primary shadow-xs'
                        : 'text-text-secondary hover:text-text-primary',
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {frequencyType === 'weekly_target' ? (
            <div className="space-y-2 rounded-xl border border-border-subtle bg-surface-muted/50 p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-text-primary">Số ngày hoàn thành mỗi tuần</span>
                <span className="font-stat font-semibold text-accent-text">
                  {weeklyTarget} ngày / tuần
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 7].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setWeeklyTarget(num)}
                    className={cn(
                      'flex min-h-[40px] cursor-pointer items-center justify-center rounded-xl border font-stat text-xs font-semibold transition-colors',
                      weeklyTarget === num
                        ? 'border-accent bg-accent text-accent-on'
                        : 'border-border-subtle bg-surface text-text-secondary hover:border-border-strong',
                    )}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setScheduleDays([1, 2, 3, 4, 5, 6, 7])}
                  className="cursor-pointer rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                >
                  Hàng ngày
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleDays([1, 2, 3, 4, 5])}
                  className="cursor-pointer rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                >
                  T2 – T6
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleDays([6, 7])}
                  className="cursor-pointer rounded-full bg-surface-muted px-2.5 py-1 text-[11px] font-semibold text-text-secondary hover:text-text-primary"
                >
                  Cuối tuần
                </button>
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAY_OPTIONS.map((day) => {
                  const selected = scheduleDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      aria-label={day.full}
                      aria-pressed={selected}
                      onClick={() => toggleDay(day.value)}
                      className={cn(
                        'flex min-h-[44px] cursor-pointer items-center justify-center rounded-xl border text-xs font-semibold transition-colors',
                        selected
                          ? 'border-accent bg-accent text-accent-on'
                          : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary',
                      )}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
              {errors.scheduleDays && (
                <p className="text-xs font-medium text-danger" role="alert">
                  {errors.scheduleDays}
                </p>
              )}
            </>
          )}
        </div>

        {/* Category */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text-primary">Nhóm thói quen</span>
          <div className="flex flex-wrap gap-1.5">
            {HABIT_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={cn(
                    'cursor-pointer rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-subtle bg-surface-muted/50 text-text-secondary hover:border-border-strong',
                  )}
                >
                  {HABIT_CATEGORY_META[cat].label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Time of Day */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text-primary">Khung giờ trong ngày</span>
          <div
            role="radiogroup"
            aria-label="Khung giờ trong ngày"
            className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
          >
            {(['anytime', 'morning', 'afternoon', 'evening'] as const).map((slot) => {
              const meta = HABIT_TIME_OF_DAY_META[slot];
              const SlotIcon = meta.icon;
              const active = timeOfDay === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setTimeOfDay(slot)}
                  className={cn(
                    'flex min-h-[40px] cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors',
                    active
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary',
                  )}
                >
                  <SlotIcon
                    className="h-3.5 w-3.5 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{meta.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Reminder Time (Web Push) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="habit-reminder-time"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-text-primary"
            >
              <Bell className="h-3.5 w-3.5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <span>Giờ nhắc nhở (tùy chọn)</span>
            </label>
            {reminderTime && (
              <button
                type="button"
                onClick={() => {
                  setReminderTime('');
                  if (errors.reminderTime) {
                    setErrors((prev) => ({ ...prev, reminderTime: undefined }));
                  }
                }}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-medium text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary"
              >
                <X className="h-3 w-3" strokeWidth={2} aria-hidden="true" />
                <span>Tắt giờ nhắc</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <input
              id="habit-reminder-time"
              type="time"
              value={reminderTime}
              onChange={(e) => {
                setReminderTime(e.target.value);
                if (errors.reminderTime) {
                  setErrors((prev) => ({ ...prev, reminderTime: undefined }));
                }
              }}
              className="font-stat min-h-[42px] w-40 rounded-xl border border-border-subtle bg-surface px-3 py-2 text-sm text-text-primary transition-colors hover:border-border-hover focus:border-accent focus:outline-none"
            />
            <span className="text-xs text-text-muted">
              Chỉ nhắc nếu hôm nay thuộc lịch và bạn chưa hoàn thành.
            </span>
          </div>
          {errors.reminderTime && (
            <p className="text-xs font-medium text-danger" role="alert">
              {errors.reminderTime}
            </p>
          )}
        </div>

        {/* Color Swatches */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text-primary">Màu sắc</span>
          <div className="flex flex-wrap items-center gap-2.5">
            {HABIT_COLOR_TOKENS.map((token) => {
              const meta = HABIT_COLOR_META[token];
              const selected = colorToken === token;
              return (
                <button
                  key={token}
                  type="button"
                  aria-label={meta.label}
                  aria-pressed={selected}
                  onClick={() => setColorToken(token)}
                  style={{ backgroundColor: meta.cssVar }}
                  className={cn(
                    'flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-white transition-transform hover:scale-105',
                    selected && 'ring-2 ring-text-primary ring-offset-2 ring-offset-surface',
                  )}
                >
                  {selected && <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>

        {/* 16 Lucide Icons */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-text-primary">Biểu tượng</span>
          <div className="grid grid-cols-8 gap-1.5">
            {HABIT_ICON_NAMES.map((key) => {
              const item = HABIT_ICON_MAP[key];
              const Icon = item.icon;
              const selected = iconName === key;
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={item.label}
                  aria-pressed={selected}
                  onClick={() => setIconName(key)}
                  style={
                    selected
                      ? {
                          backgroundColor: HABIT_COLOR_META[colorToken].softBg,
                          color: HABIT_COLOR_META[colorToken].cssVar,
                          borderColor: HABIT_COLOR_META[colorToken].cssVar,
                        }
                      : undefined
                  }
                  className={cn(
                    'flex min-h-[42px] cursor-pointer items-center justify-center rounded-xl border transition-colors',
                    selected
                      ? ''
                      : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary',
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                </button>
              );
            })}
          </div>
        </div>
      </form>
    </Modal>
  );
}
