import { useEffect, useId, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, ChevronDown, Flame, LogOut, User } from 'lucide-react';
import { useAuthUser, useLogout } from '@/api/auth';
import { useStatsOverview } from '@/api/stats';
import { UserAvatar, useToast } from '@/components/ui';
import { cn } from '@/lib/cn';
import { SPRING_POPOVER } from '@/lib/motionConfig';

export interface ProfileMenuProps {
  compact?: boolean;
}

export function ProfileMenu({ compact = false }: ProfileMenuProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const navigate = useNavigate();
  const location = useLocation();
  const { data: user } = useAuthUser();
  const logoutMutation = useLogout();
  const { showToast } = useToast();
  const statsQuery = useStatsOverview('week', 2);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const handleOpenProfile = () => {
    setOpen(false);
    navigate('/profile');
  };

  const handleLogout = async () => {
    setOpen(false);
    try {
      await logoutMutation.mutateAsync();
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Không thể đăng xuất. Vui lòng thử lại.' });
    }
  };

  const longestStreak = statsQuery.data?.summary.longestStreak ?? 0;
  const totalCheckins = statsQuery.data?.summary.totalCompletedCheckins ?? 0;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        aria-haspopup="menu"
        aria-label={`Tài khoản ${user.displayName}`}
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-surface p-1 transition-colors duration-150 hover:border-border-hover hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent',
          !compact && 'pr-2.5',
          open && 'border-accent/50 bg-surface-muted',
        )}
      >
        <UserAvatar
          displayName={user.displayName}
          avatarColor={user.avatarColor}
          avatarEmoji={user.avatarEmoji}
          size="sm"
        />

        {!compact && (
          <>
            <span className="max-w-[140px] truncate text-sm font-medium text-text-primary">
              {user.displayName}
            </span>
            <motion.span
              animate={{ rotate: open ? 180 : 0 }}
              transition={{ duration: 0.18 }}
              className="inline-flex text-text-muted"
              aria-hidden="true"
            >
              <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} />
            </motion.span>
          </>
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            id={menuId}
            role="menu"
            aria-label="Menu tài khoản cá nhân"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.96 }}
            transition={SPRING_POPOVER}
            style={{ boxShadow: 'var(--shadow-elevated)', transformOrigin: 'top right' }}
            className="absolute right-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-border-subtle bg-surface"
          >
            {/* Header thông tin cá nhân */}
            <div className="flex items-center gap-3 border-b border-border-subtle p-3.5">
              <UserAvatar
                displayName={user.displayName}
                avatarColor={user.avatarColor}
                avatarEmoji={user.avatarEmoji}
                size="md"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-text-primary">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-text-muted">{user.email}</p>
              </div>
            </div>

            {/* Thành tích nhanh */}
            <div className="grid grid-cols-2 gap-2 border-b border-border-subtle bg-surface-muted/50 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <Flame
                  className="h-4 w-4 shrink-0 text-streak"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-stat text-xs font-bold text-text-primary">
                    {longestStreak} ngày
                  </p>
                  <p className="truncate text-[11px] text-text-muted">Chuỗi dài nhất</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="font-stat text-xs font-bold text-text-primary">{totalCheckins}</p>
                  <p className="truncate text-[11px] text-text-muted">Check-in tuần</p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-1.5">
              <button
                type="button"
                role="menuitem"
                onClick={handleOpenProfile}
                className="flex min-h-[40px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-text-primary transition-colors hover:bg-surface-muted"
              >
                <User
                  className="h-4 w-4 text-text-secondary"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <span>Hồ sơ cá nhân</span>
              </button>

              <button
                type="button"
                role="menuitem"
                disabled={logoutMutation.isPending}
                onClick={() => void handleLogout()}
                className="flex min-h-[40px] w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-danger transition-colors hover:bg-danger-soft disabled:opacity-50"
              >
                <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>{logoutMutation.isPending ? 'Đang đăng xuất...' : 'Đăng xuất'}</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
