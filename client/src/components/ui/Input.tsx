import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';
import { Tooltip } from './Tooltip';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  labelTooltip?: string;
  labelTooltipAlign?: 'center' | 'start' | 'end';
  helperText?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, label, labelTooltip, labelTooltipAlign = 'center', helperText, error, id, ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const descriptionId = error || helperText ? `${inputId}-desc` : undefined;

  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <div className="flex items-center gap-1.5">
          <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
            {label}
          </label>
          {labelTooltip && (
            <Tooltip
              content={labelTooltip}
              align={labelTooltipAlign}
              ariaLabel={`Giải thích ${label}`}
            />
          )}
        </div>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={descriptionId}
        className={cn(
          'min-h-[44px] w-full rounded-xl border bg-surface px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors duration-150 focus:outline-none',
          error
            ? 'border-danger focus:border-danger'
            : 'border-border-subtle hover:border-border-hover focus:border-accent',
          'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-60',
          className,
        )}
        {...props}
      />
      {error ? (
        <p id={descriptionId} role="alert" className="text-xs font-medium text-danger">
          {error}
        </p>
      ) : helperText ? (
        <p id={descriptionId} className="text-xs text-text-muted">
          {helperText}
        </p>
      ) : null}
    </div>
  );
});
