import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  BarChart3,
  BookOpen,
  CalendarCheck2,
  ListChecks,
  MailWarning,
  Moon,
  Plus,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useAuthUser, useResendVerification, useUpdateProfile } from '@/api/auth';
import { OfflineSyncBadge } from '@/components/layout/OfflineSyncBadge';
import { ProfileMenu } from '@/components/layout/ProfileMenu';
import { Button, useToast } from '@/components/ui';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';
import { SPRING_NAV } from '@/lib/motionConfig';

const NAV_ITEMS = [
  { to: '/', label: 'Hôm nay', icon: CalendarCheck2, end: true },
  { to: '/insights', label: 'Thống kê', icon: BarChart3, end: false },
  { to: '/habits', label: 'Thói quen', icon: ListChecks, end: false },
] as const;

export interface AppShellProps {
  children: ReactNode;
  onCreateHabit?: () => void;
}

function getPageTitle(pathname: string): string {
  if (pathname === '/') return 'Hôm nay';
  if (pathname.startsWith('/insights')) return 'Thống kê';
  if (pathname.startsWith('/habits')) return 'Thói quen';
  if (pathname.startsWith('/profile')) return 'Hồ sơ cá nhân';
  if (pathname.startsWith('/settings')) return 'Cài đặt';
  if (pathname.startsWith('/guide')) return 'Hướng dẫn';
  return 'Oruva';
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
  const location = useLocation();
  const { resolvedTheme, setPreference } = useTheme();
  const { data: user } = useAuthUser();
  const updateProfile = useUpdateProfile();
  const resendVerification = useResendVerification();
  const { showToast } = useToast();
  const [verifyBannerDismissed, setVerifyBannerDismissed] = useState(false);
  const { isOnline, pendingCount, isSyncing, syncNow } = useOfflineSync(Boolean(user));
  const isDark = resolvedTheme === 'dark';

  const handleResendVerification = async () => {
    try {
      const res = await resendVerification.mutateAsync();
      showToast({
        tone: 'success',
        message: res.alreadyVerified
          ? 'Email của bạn đã được xác thực.'
          : 'Đã gửi lại email xác thực. Vui lòng kiểm tra hộp thư.',
      });
      if (res.alreadyVerified) {
        setVerifyBannerDismissed(true);
      }
    } catch {
      showToast({
        tone: 'error',
        message: 'Không thể gửi lại email xác thực lúc này. Vui lòng thử lại sau.',
      });
    }
  };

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
              Nhịp sống mỗi ngày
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
                  'relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
                  isActive
                    ? 'text-accent'
                    : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="desktop-nav-active"
                      transition={SPRING_NAV}
                      className="absolute inset-0 rounded-xl bg-accent-soft"
                      aria-hidden="true"
                    />
                  )}
                  <Icon
                    className="relative z-10 h-[18px] w-[18px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span className="relative z-10">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto border-t border-border-subtle pt-3">
          <NavLink
            to="/guide"
            className={({ isActive }) =>
              cn(
                'relative flex min-h-[42px] items-center gap-2.5 rounded-xl px-3 text-sm font-medium transition-colors duration-150',
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )
            }
          >
            <BookOpen className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <span>Hướng dẫn</span>
          </NavLink>
        </div>
      </aside>

      {/* Mobile Header (< 1024px) */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border-subtle bg-surface/90 px-4 backdrop-blur-md lg:hidden">
        <div className="flex items-center gap-2.5">
          <OruvaMark />
          <span className="text-base font-bold tracking-tight text-text-primary">Oruva</span>
        </div>

        <div className="flex items-center gap-1.5">
          <OfflineSyncBadge
            isOnline={isOnline}
            pendingCount={pendingCount}
            isSyncing={isSyncing}
            onSyncNow={() => void syncNow()}
            compact
          />
          <Button
            variant="primary"
            size="icon"
            onClick={onCreateHabit}
            aria-label="Tạo thói quen mới"
            className="h-10 w-10 min-h-[40px] min-w-[40px]"
          >
            <Plus className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </Button>
          <NavLink
            to="/settings"
            aria-label="Cài đặt"
            className={({ isActive }) =>
              cn(
                'group inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors',
                isActive
                  ? 'bg-accent-soft text-accent'
                  : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
              )
            }
          >
            <Settings
              className="h-5 w-5 transition-transform duration-200 group-hover:rotate-45"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </NavLink>
          <ProfileMenu compact />
        </div>
      </header>

      {/* Main Content Area + Desktop Top Header */}
      <div className="lg:pl-[240px]">
        <header className="sticky top-0 z-20 hidden h-[60px] items-center justify-between border-b border-border-subtle/70 bg-canvas/85 px-8 backdrop-blur-md lg:flex xl:px-10">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-text-secondary">
              {getPageTitle(location.pathname)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <OfflineSyncBadge
              isOnline={isOnline}
              pendingCount={pendingCount}
              isSyncing={isSyncing}
              onSyncNow={() => void syncNow()}
            />
            <button
              type="button"
              onClick={handleQuickToggleTheme}
              aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
              className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-transparent text-text-secondary transition-colors hover:bg-surface-muted hover:text-text-primary"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={isDark ? 'sun' : 'moon'}
                  initial={{ rotate: -45, opacity: 0, scale: 0.8 }}
                  animate={{ rotate: 0, opacity: 1, scale: 1 }}
                  exit={{ rotate: 45, opacity: 0, scale: 0.8 }}
                  transition={{ duration: 0.16 }}
                  className="inline-flex"
                >
                  {isDark ? (
                    <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
                  )}
                </motion.span>
              </AnimatePresence>
            </button>

            <NavLink
              to="/settings"
              aria-label="Cài đặt"
              className={({ isActive }) =>
                cn(
                  'group inline-flex h-10 w-10 items-center justify-center rounded-xl transition-colors duration-150',
                  isActive
                    ? 'bg-accent-soft text-accent'
                    : 'text-text-secondary hover:bg-surface-muted hover:text-text-primary',
                )
              }
            >
              <Settings
                className="h-[18px] w-[18px] transition-transform duration-200 group-hover:rotate-45"
                strokeWidth={1.75}
                aria-hidden="true"
              />
            </NavLink>

            <ProfileMenu />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1380px] px-4 pt-5 pb-24 sm:px-6 lg:px-8 lg:py-6 xl:px-10">
          {user && !user.emailVerified && !verifyBannerDismissed && (
            <div className="mb-4 flex flex-col gap-2.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <MailWarning
                  className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <p className="text-xs leading-relaxed text-text-primary sm:text-sm">
                  Email <span className="font-semibold">{user.email}</span> chưa được xác thực. Hãy
                  kiểm tra hộp thư để bảo vệ khả năng khôi phục tài khoản.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2 self-end sm:self-auto">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={resendVerification.isPending}
                  onClick={() => void handleResendVerification()}
                >
                  Gửi lại email
                </Button>
                <button
                  type="button"
                  onClick={() => setVerifyBannerDismissed(true)}
                  aria-label="Ẩn thông báo xác thực email"
                  className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-text-primary"
                >
                  <X className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation Bar (< 1024px) */}
      <nav
        aria-label="Điều hướng dưới cùng"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border-subtle bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid h-[68px] grid-cols-3 px-2">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-[44px] flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors duration-150',
                  isActive ? 'text-accent' : 'text-text-muted hover:text-text-primary',
                )
              }
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-indicator"
                      transition={SPRING_NAV}
                      className="absolute top-0 h-[3px] w-10 rounded-full bg-accent"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  <span className="truncate">{label}</span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
