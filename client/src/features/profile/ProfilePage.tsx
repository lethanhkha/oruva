import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  KeyRound,
  LogOut,
  Monitor,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  User,
} from 'lucide-react';
import {
  AVATAR_COLOR_TOKENS,
  changePasswordSchema,
  displayNameFieldSchema,
  type AvatarColorToken,
} from '@oruva/shared';
import {
  useAuthSessions,
  useAuthUser,
  useChangePassword,
  useDeleteAccount,
  useLogout,
  useRevokeOtherSessions,
  useRevokeSession,
  useUpdateProfile,
} from '@/api/auth';
import { ApiError } from '@/api/http';
import { useStatsOverview } from '@/api/stats';
import { MilestonesSection } from '@/components/gamification/MilestonesSection';
import { ShareProgressButton } from '@/components/insights/ShareProgressButton';
import {
  AVATAR_COLOR_STYLES,
  Button,
  Card,
  Input,
  Modal,
  Skeleton,
  UserAvatar,
  useToast,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { parseUserAgent } from '@/lib/deviceLabel';
import { SPRING_TACTILE } from '@/lib/motionConfig';

const AVATAR_EMOJIS = [
  '🌱',
  '🔥',
  '⚡',
  '🎯',
  '🌿',
  '🦊',
  '🌊',
  '✨',
  '🏔️',
  '☕',
  '📚',
  '🏃',
] as const;

export function ProfilePage() {
  const navigate = useNavigate();
  const { data: user } = useAuthUser();
  const { showToast } = useToast();

  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const deleteAccountMutation = useDeleteAccount();
  const logoutMutation = useLogout();
  const sessionsQuery = useAuthSessions();
  const overviewStatsQuery = useStatsOverview('month', 6, 0);
  const revokeSessionMutation = useRevokeSession();
  const revokeOtherSessionsMutation = useRevokeOtherSessions();

  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmEmail, setDeleteConfirmEmail] = useState('');
  const [deleteError, setDeleteError] = useState<string | undefined>();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [displayNameError, setDisplayNameError] = useState<string | undefined>();
  const [avatarColor, setAvatarColor] = useState<AvatarColorToken>(user?.avatarColor ?? 'emerald');
  const [avatarEmoji, setAvatarEmoji] = useState<string | null>(user?.avatarEmoji ?? null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordErrors, setPasswordErrors] = useState<{
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  }>({});

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName);
      setAvatarColor(user.avatarColor);
      setAvatarEmoji(user.avatarEmoji);
    }
  }, [user]);

  const trimmedName = displayName.trim();
  const hasProfileChanges =
    (trimmedName.length > 0 && trimmedName !== user?.displayName) ||
    avatarColor !== user?.avatarColor ||
    avatarEmoji !== (user?.avatarEmoji ?? null);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = displayNameFieldSchema.safeParse(displayName);
    if (!parsed.success) {
      setDisplayNameError(parsed.error.issues[0]?.message);
      return;
    }

    setDisplayNameError(undefined);
    try {
      await updateProfileMutation.mutateAsync({
        displayName: parsed.data,
        avatarColor,
        avatarEmoji,
      });
      showToast({ tone: 'success', message: 'Đã cập nhật hồ sơ cá nhân.' });
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (newPassword !== confirmPassword) {
      setPasswordErrors({ confirmPassword: 'Mật khẩu xác nhận không khớp' });
      return;
    }

    const parsed = changePasswordSchema.safeParse({ currentPassword, newPassword });
    if (!parsed.success) {
      const next: { currentPassword?: string; newPassword?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'currentPassword' && !next.currentPassword) {
          next.currentPassword = issue.message;
        }
        if (key === 'newPassword' && !next.newPassword) {
          next.newPassword = issue.message;
        }
      }
      setPasswordErrors(next);
      return;
    }

    setPasswordErrors({});
    try {
      await changePasswordMutation.mutateAsync(parsed.data);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      showToast({
        tone: 'success',
        message: 'Đã đổi mật khẩu và đăng xuất các thiết bị khác.',
      });
    } catch (error) {
      if (error instanceof ApiError && error.details) {
        setPasswordErrors({
          currentPassword: error.details.currentPassword?.[0],
          newPassword: error.details.newPassword?.[0],
        });
      }
      const msg =
        error instanceof ApiError ? error.message : 'Không thể đổi mật khẩu. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const handleLogout = async () => {
    try {
      await logoutMutation.mutateAsync();
      navigate('/login', { replace: true });
    } catch {
      showToast({ tone: 'error', message: 'Không thể đăng xuất. Vui lòng thử lại.' });
    }
  };

  const handleConfirmDeleteAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setDeleteError(undefined);

    try {
      await deleteAccountMutation.mutateAsync(
        user?.hasPassword
          ? { password: deletePassword }
          : { confirmationEmail: deleteConfirmEmail },
      );
      setDeleteModalOpen(false);
      showToast({ tone: 'info', message: 'Tài khoản của bạn đã được xóa vĩnh viễn.' });
      navigate('/', { replace: true });
    } catch (error) {
      setDeleteError(
        error instanceof ApiError
          ? error.message
          : 'Không thể xóa tài khoản lúc này. Vui lòng thử lại.',
      );
    }
  };

  const handleRevokeSession = async (sessionId: string, deviceLabel: string) => {
    setRevokingSessionId(sessionId);
    try {
      await revokeSessionMutation.mutateAsync(sessionId);
      showToast({ tone: 'success', message: `Đã đăng xuất khỏi ${deviceLabel}.` });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể đăng xuất thiết bị này. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    } finally {
      setRevokingSessionId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    try {
      await revokeOtherSessionsMutation.mutateAsync();
      showToast({
        tone: 'success',
        message: 'Đã đăng xuất khỏi tất cả các thiết bị khác.',
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể đăng xuất các thiết bị khác. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const activeSessions = sessionsQuery.data ?? [];
  const otherSessionsCount = activeSessions.filter((s) => !s.isCurrent).length;

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-headline-lg text-text-primary">Hồ sơ cá nhân</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Tùy chỉnh ảnh đại diện, tên hiển thị và bảo mật tài khoản của bạn.
          </p>
        </div>
        {overviewStatsQuery.data && (
          <ShareProgressButton
            displayName={displayName.trim() || user?.displayName || 'Bạn'}
            completionRate={overviewStatsQuery.data.summary.completionRate}
            bestStreak={overviewStatsQuery.data.summary.longestStreak}
            totalCheckins={overviewStatsQuery.data.summary.totalCompletedCheckins}
            periodLabel={overviewStatsQuery.data.period.label}
          />
        )}
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Cột trái (7/12): Avatar cá nhân hóa & Thông tin cá nhân */}
        <div className="space-y-5 lg:col-span-7">
          <Card padding="lg" className="space-y-5">
            <div className="flex items-center gap-4 border-b border-border-subtle pb-4">
              <motion.div
                key={`${avatarColor}-${avatarEmoji ?? 'initials'}`}
                initial={{ scale: 0.9, opacity: 0.7 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={SPRING_TACTILE}
              >
                <UserAvatar
                  displayName={trimmedName || user?.displayName || 'Oruva'}
                  avatarColor={avatarColor}
                  avatarEmoji={avatarEmoji}
                  size="xl"
                />
              </motion.div>

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-headline-md text-text-primary">
                  {trimmedName || user?.displayName || 'Bạn'}
                </h2>
                <p className="truncate text-sm text-text-secondary">{user?.email ?? ''}</p>
              </div>
            </div>

            {/* Bộ chọn màu nền Avatar */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <span className="text-sm font-medium text-text-primary">Màu nền đại diện</span>
              </div>
              <div
                className="flex flex-wrap gap-2.5"
                role="radiogroup"
                aria-label="Màu nền đại diện"
              >
                {AVATAR_COLOR_TOKENS.map((token) => {
                  const style = AVATAR_COLOR_STYLES[token];
                  const active = avatarColor === token;
                  return (
                    <button
                      key={token}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={style.label}
                      onClick={() => setAvatarColor(token)}
                      className={cn(
                        'relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-transform duration-150 hover:scale-105',
                        active && 'ring-2 ring-accent ring-offset-2 ring-offset-surface',
                      )}
                      style={{ backgroundColor: style.swatchHex }}
                    />
                  );
                })}
              </div>
            </div>

            {/* Bộ chọn Biểu tượng hoặc Chữ cái đầu */}
            <div className="space-y-2.5">
              <span className="block text-sm font-medium text-text-primary">
                Hiển thị trên Avatar
              </span>
              <div
                className="flex flex-wrap gap-2"
                role="radiogroup"
                aria-label="Biểu tượng Avatar"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={avatarEmoji === null}
                  onClick={() => setAvatarEmoji(null)}
                  className={cn(
                    'flex h-10 cursor-pointer items-center justify-center rounded-xl border px-3 text-xs font-semibold transition-colors',
                    avatarEmoji === null
                      ? 'border-accent bg-accent-soft text-accent'
                      : 'border-border-subtle bg-surface text-text-secondary hover:border-border-hover hover:text-text-primary',
                  )}
                >
                  Chữ cái đầu
                </button>
                {AVATAR_EMOJIS.map((emoji) => {
                  const active = avatarEmoji === emoji;
                  return (
                    <button
                      key={emoji}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      aria-label={`Chọn biểu tượng ${emoji}`}
                      onClick={() => setAvatarEmoji(emoji)}
                      className={cn(
                        'flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border text-lg transition-all',
                        active
                          ? 'scale-105 border-accent bg-accent-soft'
                          : 'border-border-subtle bg-surface hover:border-border-hover',
                      )}
                    >
                      {emoji}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Form Tên hiển thị & Email */}
            <form
              onSubmit={handleSaveProfile}
              className="space-y-4 border-t border-border-subtle pt-4"
              noValidate
            >
              <div className="flex items-center gap-2">
                <User className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <h3 className="text-sm font-semibold text-text-primary">Thông tin cơ bản</h3>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Input label="Email tài khoản" value={user?.email ?? ''} disabled />

                <Input
                  label="Tên hiển thị"
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    if (displayNameError) setDisplayNameError(undefined);
                  }}
                  error={displayNameError}
                  placeholder="Nhập tên bạn muốn hiển thị"
                />
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfileMutation.isPending}
                  disabled={!hasProfileChanges || !trimmedName}
                >
                  Lưu hồ sơ
                </Button>
              </div>
            </form>
          </Card>

          <MilestonesSection layout="profile" />
        </div>

        {/* Cột phải (5/12): Bảo mật & Phiên đăng nhập */}
        <div className="space-y-5 lg:col-span-5">
          {user?.hasPassword ? (
            <Card padding="lg" className="space-y-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <div>
                  <h2 className="text-headline-md text-text-primary">Đổi mật khẩu</h2>
                  <p className="text-xs text-text-secondary">
                    Các thiết bị khác sẽ tự động được đăng xuất để đảm bảo an toàn.
                  </p>
                </div>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-3.5" noValidate>
                <Input
                  label="Mật khẩu hiện tại"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => {
                    setCurrentPassword(e.target.value);
                    if (passwordErrors.currentPassword) {
                      setPasswordErrors((prev) => ({ ...prev, currentPassword: undefined }));
                    }
                  }}
                  error={passwordErrors.currentPassword}
                />

                <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
                  <Input
                    label="Mật khẩu mới"
                    type="password"
                    autoComplete="new-password"
                    placeholder="Tối thiểu 8 ký tự"
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      if (passwordErrors.newPassword) {
                        setPasswordErrors((prev) => ({ ...prev, newPassword: undefined }));
                      }
                    }}
                    error={passwordErrors.newPassword}
                  />

                  <Input
                    label="Nhập lại mật khẩu"
                    type="password"
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      if (passwordErrors.confirmPassword) {
                        setPasswordErrors((prev) => ({ ...prev, confirmPassword: undefined }));
                      }
                    }}
                    error={passwordErrors.confirmPassword}
                  />
                </div>

                <div className="flex justify-end pt-1">
                  <Button
                    type="submit"
                    variant="secondary"
                    loading={changePasswordMutation.isPending}
                    disabled={!currentPassword || !newPassword || !confirmPassword}
                  >
                    Cập nhật mật khẩu
                  </Button>
                </div>
              </form>
            </Card>
          ) : (
            <Card padding="lg" className="space-y-2">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
                <h2 className="text-headline-md text-text-primary">Đăng nhập bằng Google</h2>
              </div>
              <p className="text-xs leading-relaxed text-text-secondary">
                Tài khoản của bạn đang liên kết trực tiếp với Google OAuth và không sử dụng mật khẩu
                riêng.
              </p>
            </Card>
          )}

          <Card padding="lg" className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <ShieldCheck
                  className="h-5 w-5 text-accent"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
                <div>
                  <h2 className="text-headline-md text-text-primary">Thiết bị đang đăng nhập</h2>
                  <p className="text-xs text-text-secondary">
                    Quản lý các phiên đang hoạt động trên tài khoản của bạn.
                  </p>
                </div>
              </div>
            </div>

            {sessionsQuery.isPending && !sessionsQuery.data && (
              <div className="space-y-2.5">
                {Array.from({ length: 2 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 rounded-xl border border-border-subtle p-3"
                  >
                    <Skeleton className="h-9 w-9 rounded-xl" />
                    <div className="flex-1 space-y-1.5">
                      <Skeleton className="h-4 w-40" />
                      <Skeleton className="h-3 w-28" />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {sessionsQuery.isError && !sessionsQuery.data && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger-soft p-3">
                <p className="text-xs font-medium text-danger">
                  Không thể tải danh sách thiết bị đang đăng nhập.
                </p>
                <Button variant="secondary" size="sm" onClick={() => void sessionsQuery.refetch()}>
                  <RefreshCw className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Thử lại</span>
                </Button>
              </div>
            )}

            {sessionsQuery.data && (
              <div className="space-y-2.5">
                {activeSessions.map((session) => {
                  const device = parseUserAgent(session.userAgent);
                  const DeviceIcon = device.kind === 'mobile' ? Smartphone : Monitor;
                  const createdLabel = new Intl.DateTimeFormat('vi-VN', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  }).format(new Date(session.createdAt));

                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface-muted text-text-secondary">
                          <DeviceIcon className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-sm font-semibold text-text-primary">
                              {device.label}
                            </p>
                            {session.isCurrent && (
                              <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-semibold text-accent">
                                Thiết bị này
                              </span>
                            )}
                          </div>
                          <p className="font-stat mt-0.5 text-xs text-text-muted">
                            Đăng nhập lúc {createdLabel}
                          </p>
                        </div>
                      </div>

                      {!session.isCurrent && (
                        <Button
                          variant="ghost"
                          size="sm"
                          loading={revokingSessionId === session.id}
                          onClick={() => void handleRevokeSession(session.id, device.label)}
                          className="shrink-0 text-text-secondary hover:bg-danger-soft hover:text-danger"
                        >
                          Đăng xuất
                        </Button>
                      )}
                    </div>
                  );
                })}

                {otherSessionsCount > 0 && (
                  <div className="flex justify-end pt-1">
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={revokeOtherSessionsMutation.isPending}
                      onClick={() => void handleRevokeOtherSessions()}
                    >
                      Đăng xuất tất cả thiết bị khác ({otherSessionsCount})
                    </Button>
                  </div>
                )}
              </div>
            )}
          </Card>

          <Card
            padding="lg"
            className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-text-primary">
                Đăng xuất khỏi thiết bị này
              </h2>
              <p className="mt-0.5 text-xs text-text-secondary">
                Phiên đăng nhập trên các thiết bị khác vẫn được giữ nguyên.
              </p>
            </div>

            <Button
              variant="danger"
              loading={logoutMutation.isPending}
              onClick={() => void handleLogout()}
              className="shrink-0"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Đăng xuất</span>
            </Button>
          </Card>

          <Card padding="lg" className="space-y-3 border-danger/25">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-danger" strokeWidth={1.75} />
              <div>
                <h2 className="text-base font-semibold text-danger">
                  Vùng nguy hiểm — Xóa tài khoản
                </h2>
                <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">
                  Xóa vĩnh viễn tài khoản cùng toàn bộ thói quen, lịch sử check-in, chuỗi ngày và
                  huy hiệu. Hành động này không thể hoàn tác.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setDeletePassword('');
                  setDeleteConfirmEmail('');
                  setDeleteError(undefined);
                  setDeleteModalOpen(true);
                }}
                className="text-danger hover:bg-danger-soft"
              >
                <Trash2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Xóa tài khoản vĩnh viễn</span>
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Xác nhận xóa tài khoản vĩnh viễn"
        description="Toàn bộ dữ liệu thói quen, nhật ký check-in và phiên đăng nhập sẽ bị xóa ngay lập tức."
      >
        <form onSubmit={handleConfirmDeleteAccount} className="space-y-4" noValidate>
          <div className="rounded-xl bg-surface-muted p-3 text-xs leading-relaxed text-text-secondary">
            Khuyên dùng: Bạn có thể{' '}
            <Link
              to="/settings"
              onClick={() => setDeleteModalOpen(false)}
              className="font-semibold text-accent underline"
            >
              tải bản sao lưu JSON tại Cài đặt
            </Link>{' '}
            trước khi xóa để lưu giữ lịch sử cá nhân.
          </div>

          {user?.hasPassword ? (
            <Input
              label="Nhập mật khẩu hiện tại để xác nhận"
              type="password"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(e) => {
                setDeletePassword(e.target.value);
                if (deleteError) setDeleteError(undefined);
              }}
              error={deleteError}
              disabled={deleteAccountMutation.isPending}
            />
          ) : (
            <Input
              label={`Nhập lại email (${user?.email ?? ''}) để xác nhận`}
              type="email"
              placeholder={user?.email ?? ''}
              value={deleteConfirmEmail}
              onChange={(e) => {
                setDeleteConfirmEmail(e.target.value);
                if (deleteError) setDeleteError(undefined);
              }}
              error={deleteError}
              disabled={deleteAccountMutation.isPending}
            />
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDeleteModalOpen(false)}
              disabled={deleteAccountMutation.isPending}
            >
              Hủy
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={deleteAccountMutation.isPending}
              disabled={
                user?.hasPassword ? !deletePassword : deleteConfirmEmail.trim().length === 0
              }
            >
              Xóa vĩnh viễn
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
