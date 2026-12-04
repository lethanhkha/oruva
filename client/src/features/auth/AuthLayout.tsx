import type { ReactNode } from 'react';
import { Moon, Sun } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-canvas px-4 py-10 text-text-primary">
      <div className="fixed top-4 right-4 z-10">
        <Button
          variant="secondary"
          size="icon"
          onClick={toggleTheme}
          aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
        >
          {isDark ? (
            <Sun className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Moon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </Button>
      </div>

      <div className="w-full max-w-[420px] space-y-6">
        <div className="flex flex-col items-center text-center">
          <span
            className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-on"
            aria-hidden="true"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="2.4" opacity="0.35" />
              <path
                d="M8.5 12.2L11 14.7L16.2 9.2"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <h1 className="text-headline-lg mt-4 text-text-primary">{title}</h1>
          <p className="mt-1.5 text-sm text-text-secondary">{subtitle}</p>
        </div>

        <Card padding="lg">{children}</Card>

        <div className="text-center text-sm text-text-secondary">{footer}</div>
      </div>
    </div>
  );
}
