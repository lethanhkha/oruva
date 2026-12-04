import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ListChecks,
  Moon,
  Plus,
  Settings,
  Sun,
} from 'lucide-react';
import { useAuthUser, useUpdateProfile } from '@/api/auth';
import { Button } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';

const NAV_ITEMS = [
  { to: '/', label: 'Hôm nay', icon: CalendarCheck2, end: true },
  { to: '/insights', label: 'Thống kê', icon: BarChart3, end: false },
  { to: '/habits', label: 'Thói quen', icon: ListChecks, end: false },
  { to: '/settings', label: 'Cài đặt', icon: Settings, end: false },
] as const;

export interface AppShellProps {
  children: ReactNode;
  onCreateHabit?: () => void;
}

function OruvaMark() {
  return (
    <span
      className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-accent text-accent-on"
      aria-hidden="true"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none">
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
  );
}

export function AppShell({ children, onCreateHabit }: AppShellProps) {
  const { resolvedTheme, setPreference } = useTheme();
  const { data: user } = useAuthUser();
  const updateProfile = useUpdateProfile();
  const isDark = resolvedTheme === 'dark';

  const handleQuickToggleTheme = () => {
    const next = isDark ? 'light' : 'dark';
    setPreference(next);
    if (user) {
      updateProfile.mutate({ themePreference: next });
    }
  };

  return (
    <div className="min-h-dvh bg-canvas text-text-primary">
      {/* Desktop Sidebar (>= 1024px, fixed 240px) */}
      <aside
        aria-label="Điều hướng chính"
        className="fixed inset-y-0 left-0 z-30 hidden w-[240px] flex-col border-r border-border-subtle bg-surface px-4 py-5 lg:flex"
      >
        <div className="flex items-center gap-2.5 px-2">
          <OruvaMark />
          <div className="min-w-0">
            <span className="block text-base font-bold tracking-tight text-text-primary">
              Oruva
            </span>
            <span className="block truncate text-[11px] font-medium text-text-muted">
              {user ? user.displayName : 'Nhịp sống mỗi ngày'}
            </span>
          </div>
        </div>

        <div className="mt-6">
          <Button
            variant="primary"
            size="md"
            onClick={onCreateHabit}
            className="w-full justify-center"
          >
            <Plus className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Tạo thói quen mới</span>
          </Button>
        </div>

        <nav className="mt-5 flex flex-1 flex-col gap-1" aria-label="Danh mục trang">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                )
              }
            >
              <Icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto space-y-1.5 border-t border-border-subtle pt-3">
          <NavLink
            to="/guide"
            className={({ isActive }) =>
              cn(
                'flex min-h-[42px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )
            }
          >
            <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Hướng dẫn</span>
          </NavLink>

          <button
            type="button"
            onClick={handleQuickToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            className="flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-xl px-3 text-sm font-medium text-text-secondary transition-colors duration-150 hover:bg-surface-muted hover:text-text-primary"
          >
            <span className="flex items-center gap-2.5">
              {isDark ? (
                <Moon className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              )}
              <span>{isDark ? 'Cozy Midnight' : 'Fresh Mint'}</span>
            </span>
            <span className="rounded-full bg-surface-muted px-2 py-0.5 text-[11px] font-medium text-text-muted">
              {isDark ? 'Tối' : 'Sáng'}
            </span>
          </button>
        </div>
      </aside>

      {/* Mobile Header (< 1024px) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border-subtle bg-surface px-4 lg:hidden">
        <div className="flex items-center gap-2.5">
          <OruvaMark />
          <span className="text-base font-bold tracking-tight text-text-primary">Oruva</span>
        </div>

        <div className="flex items-center gap-1.5">
          <NavLink
            to="/guide"
            aria-label="Hướng dẫn sử dụng"
            className={({ isActive }) =>
              cn(
                'inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )
            }
          >
            <BookOpen className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
          </NavLink>
          <Button
            variant="ghost"
            size="icon"
            onClick={handleQuickToggleTheme}
            aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
          >
            {isDark ? (
              <Sun className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <Moon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            )}
          </Button>
          <Button
            variant="primary"
            size="icon"
            onClick={onCreateHabit}
            aria-label="Tạo thói quen mới"
          >
            <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <div className="lg:pl-[240px]">
        <main className="mx-auto w-full max-w-[1380px] px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-6 xl:px-10">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label="Điều hướng dưới cùng"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <div className="grid h-[68px] grid-cols-4 px-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors duration-150',
                  isActive ? 'text-accent' : 'text-text-muted hover:text-text-primary',
                )
              }
            >
              <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
