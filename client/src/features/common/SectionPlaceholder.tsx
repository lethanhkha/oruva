import { Card } from '@/components/ui';

export interface SectionPlaceholderProps {
  title: string;
  description: string;
  sliceLabel: string;
}

export function SectionPlaceholder({ title, description, sliceLabel }: SectionPlaceholderProps) {
  return (
    <div className="space-y-4">
      <div>
        <span className="text-label-sm text-accent">{sliceLabel}</span>
        <h1 className="text-headline-lg mt-1 text-text-primary">{title}</h1>
      </div>
      <Card>
        <p className="text-sm leading-relaxed text-text-secondary">{description}</p>
      </Card>
    </div>
  );
}
