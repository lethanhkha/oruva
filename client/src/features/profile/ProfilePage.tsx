import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { KeyRound, LogOut, Sparkles, User } from 'lucide-react';
import {
  AVATAR_COLOR_TOKENS,
  changePasswordSchema,
  displayNameFieldSchema,
  type AvatarColorToken,
} from '@oruva/shared';
import {
  useAuthUser,
  useChangePassword,
  useLogout,
  useUpdateProfile,
} from '@/api/auth';
import { ApiError } from '@/api/http';
import {
  AVATAR_COLOR_STYLES,
  Button,
  Card,
  Input,
  UserAvatar,
  useToast,
} from '@/components/ui';
import { cn } from '@/lib/cn';
import { SPRING_TACTILE } from '@/lib/motion';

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
  const logoutMutation = useLogout();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [displayNameError, setDisplayNameError] = useState<string | undefined>();
  const [avatarColor, setAvatarColor] = useState<AvatarColorToken>(
    user?.avatarColor ?? 'emerald',
  );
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
        error instanceof ApiError
          ? error.message
          : 'Không thể cập nhật hồ sơ. Vui lòng thử lại.';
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

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-headline-lg text-text-primary">Hồ sơ cá nhân</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Tùy chỉnh ảnh đại diện, tên hiển thị và bảo mật tài khoản của bạn.
        </p>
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
              <div className="flex flex-wrap gap-2.5" role="radiogroup" aria-label="Màu nền đại diện">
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
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Biểu tượng Avatar">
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
            <form onSubmit={handleSaveProfile} className="space-y-4 border-t border-border-subtle pt-4" noValidate>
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
        </div>

        {/* Cột phải (5/12): Bảo mật & Phiên đăng nhập */}
        <div className="space-y-5 lg:col-span-5">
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
        </div>
      </div>
    </div>
  );
}
