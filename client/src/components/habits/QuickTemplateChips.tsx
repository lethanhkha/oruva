import { useState } from 'react';
import { QUICK_HABIT_TEMPLATES, type HabitTemplate } from '@oruva/shared';
import { Loader2, Plus } from 'lucide-react';
import { useCreateHabit } from '@/api/habits';
import { ApiError } from '@/api/http';
import { useToast } from '@/components/ui';
import { HABIT_COLOR_META, HABIT_ICON_MAP } from '@/lib/habitVisuals';

export function QuickTemplateChips() {
  const createHabit = useCreateHabit();
  const { showToast } = useToast();
  const [creatingId, setCreatingId] = useState<string | null>(null);

  const handleQuickCreate = async (template: HabitTemplate) => {
    if (creatingId) return;
    setCreatingId(template.id);
    try {
      await createHabit.mutateAsync({
        ...template.payload,
        frequencyType: 'specific_days',
        weeklyTarget: null,
        goalDirection: 'at_least',
        category: 'general',
      });
      showToast({
        tone: 'success',
        message: `Đã thêm nhanh "${template.payload.name}".`,
      });
    } catch (err) {
      showToast({
        tone: 'error',
        message:
          err instanceof ApiError
            ? err.message
            : 'Không thể tạo nhanh thói quen mẫu. Vui lòng thử lại.',
      });
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      {QUICK_HABIT_TEMPLATES.map((template) => {
        const iconEntry = HABIT_ICON_MAP[template.payload.iconName];
        const Icon = iconEntry.icon;
        const colorMeta = HABIT_COLOR_META[template.payload.colorToken];
        const isPending = creatingId === template.id;

        return (
          <button
            key={template.id}
            type="button"
            disabled={Boolean(creatingId)}
            onClick={() => void handleQuickCreate(template)}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-border-hover hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-60"
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full"
              style={{ backgroundColor: colorMeta.softBg, color: colorMeta.cssVar }}
            >
              {isPending ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Icon className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
              )}
            </span>
            <span>{template.label}</span>
            <Plus className="h-3.5 w-3.5 text-text-muted" strokeWidth={2} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
