import { useState } from 'react';
import {
  QUICK_HABIT_TEMPLATES,
  type HabitTimeOfDay,
} from '@oruva/shared';
import { ArrowRight, Check, Sparkles } from 'lucide-react';
import { useCreateHabit } from '@/api/habits';
import { Button, Modal, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { HABIT_TIME_OF_DAY_META, TIME_OF_DAY_ORDER } from '@/lib/habitVisuals';

export interface OnboardingWizardModalProps {
  open: boolean;
  userId: string;
  displayName?: string;
  onClose: () => void;
}

const FOCUS_GOALS = [
  { id: 'health', label: 'Sức khỏe & Năng lượng', desc: 'Uống nước, vận động, ngủ sớm' },
  { id: 'mind', label: 'Tĩnh tâm & Kỷ luật', desc: 'Thiền, hít thở, giảm lướt mạng' },
  { id: 'learning', label: 'Học tập & Phát triển', desc: 'Đọc sách, ngoại ngữ, viết nhật ký' },
  { id: 'productivity', label: 'Tập trung & Hiệu suất', desc: 'Deep work, lập kế hoạch ngày' },
] as const;

export function OnboardingWizardModal({
  open,
  userId,
  displayName,
  onClose,
}: OnboardingWizardModalProps) {
  const { showToast } = useToast();
  const createHabit = useCreateHabit();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [focusGoal, setFocusGoal] = useState<string>('health');
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    QUICK_HABIT_TEMPLATES.slice(0, 2).map((t) => t.id),
  );
  const [preferredTime, setPreferredTime] = useState<HabitTimeOfDay>('morning');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const persistDismissed = () => {
    try {
      localStorage.setItem(`oruva:onboarding-dismissed:${userId}`, '1');
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleDismiss = () => {
    persistDismissed();
    onClose();
  };

  const toggleTemplate = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), id];
      }
      return [...prev, id];
    });
  };

  const handleFinish = async () => {
    const chosenTemplates = QUICK_HABIT_TEMPLATES.filter((t) => selectedIds.includes(t.id));
    if (chosenTemplates.length === 0) return;

    setIsSubmitting(true);
    try {
      for (const template of chosenTemplates) {
        await createHabit.mutateAsync({
          name: template.payload.name,
          description: template.payload.description,
          type: template.payload.type,
          targetValue: template.payload.targetValue,
          unit: template.payload.unit,
          stepValue: template.payload.stepValue,
          scheduleDays: [...template.payload.scheduleDays],
          frequencyType: 'specific_days',
          weeklyTarget: null,
          goalDirection: 'at_least',
          category:
            focusGoal === 'health' ||
            focusGoal === 'mind' ||
            focusGoal === 'learning' ||
            focusGoal === 'productivity'
              ? focusGoal
              : 'general',
          timeOfDay: preferredTime,
          reminderTime: null,
          colorToken: template.payload.colorToken,
          iconName: template.payload.iconName,
        });
      }
      persistDismissed();
      showToast({
        tone: 'success',
        message: `Đã khởi tạo ${chosenTemplates.length} thói quen đầu tiên cho bạn!`,
      });
      onClose();
    } catch {
      showToast({
        tone: 'error',
        message: 'Không thể tạo thói quen khởi đầu. Bạn có thể thử lại hoặc tạo thủ công.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleDismiss}
      title={
        step === 1
          ? `Chào mừng${displayName ? `, ${displayName}` : ''} đến với Oruva`
          : step === 2
            ? 'Chọn 1–3 thói quen khởi đầu'
            : 'Chọn khung giờ nhịp sinh học'
      }
      description={`Bước ${step}/3 — Thiết lập nhanh trong 30 giây để bắt đầu chuỗi đầu tiên.`}
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <Button variant="ghost" size="sm" onClick={handleDismiss} disabled={isSubmitting}>
            Để sau
          </Button>
          <div className="flex items-center gap-2">
            {step > 1 && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setStep((prev) => (prev === 3 ? 2 : 1))}
                disabled={isSubmitting}
              >
                Quay lại
              </Button>
            )}
            {step < 3 ? (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setStep((prev) => (prev === 1 ? 2 : 3))}
              >
                <span>Tiếp tục</span>
                <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                onClick={() => void handleFinish()}
                loading={isSubmitting}
              >
                <Sparkles className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                <span>Bắt đầu ngay</span>
              </Button>
            )}
          </div>
        </div>
      }
    >
      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm text-text-secondary">
            Bạn muốn ưu tiên cải thiện khía cạnh nào nhất trong 21 ngày tới?
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {FOCUS_GOALS.map((goal) => {
              const active = focusGoal === goal.id;
              return (
                <button
                  key={goal.id}
                  type="button"
                  onClick={() => setFocusGoal(goal.id)}
                  className={cn(
                    'flex cursor-pointer flex-col items-start gap-1 rounded-2xl border p-3.5 text-left transition-colors',
                    active
                      ? 'border-accent bg-accent-soft/60'
                      : 'border-border-subtle bg-surface hover:border-border-hover',
                  )}
                >
                  <span className="text-sm font-semibold text-text-primary">{goal.label}</span>
                  <span className="text-xs text-text-secondary">{goal.desc}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm text-text-secondary">
            Chọn từ 1 đến 3 thói quen nhỏ dễ duy trì mỗi ngày (bạn luôn có thể chỉnh sửa sau):
          </p>
          <div className="space-y-2">
            {QUICK_HABIT_TEMPLATES.map((tpl) => {
              const selected = selectedIds.includes(tpl.id);
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => toggleTemplate(tpl.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors',
                    selected
                      ? 'border-accent bg-accent-soft/60'
                      : 'border-border-subtle bg-surface hover:border-border-hover',
                  )}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-text-primary">{tpl.payload.name}</p>
                    <p className="mt-0.5 text-xs text-text-secondary">{tpl.payload.description}</p>
                  </div>
                  <span
                    className={cn(
                      'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                      selected
                        ? 'border-accent bg-accent text-accent-on'
                        : 'border-border-subtle bg-surface',
                    )}
                  >
                    {selected && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-sm text-text-secondary">
            Bạn thường dễ hoàn thành thói quen nhất vào khung giờ nào?
          </p>
          <div className="grid grid-cols-2 gap-2">
            {TIME_OF_DAY_ORDER.map((slot) => {
              const meta = HABIT_TIME_OF_DAY_META[slot];
              const SlotIcon = meta.icon;
              const active = preferredTime === slot;
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setPreferredTime(slot)}
                  className={cn(
                    'flex min-h-[52px] cursor-pointer items-center gap-2.5 rounded-2xl border px-3.5 py-2.5 text-left transition-colors',
                    active
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover',
                  )}
                >
                  <SlotIcon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <span className="text-sm font-medium">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Modal>
  );
}
