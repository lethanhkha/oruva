import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Globe, KeyRound, LogOut, Monitor, Moon, Palette, Sun, User } from 'lucide-react';
import {
  COMMON_TIMEZONES,
  changePasswordSchema,
  displayNameFieldSchema,
  type ThemePreference,
} from '@oruva/shared';
import {
  useAuthUser,
  useChangePassword,
  useLogout,
  useUpdateProfile,
} from '@/api/auth';
import { ApiError } from '@/api/http';
import { Button, Card, Input, Tooltip, useToast } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';

const THEME_OPTIONS: {
  value: ThemePreference;
  label: string;
  desc: string;
  icon: typeof Sun;
  swatches: [string, string];
}[] = [
  {
    value: 'system',
    label: 'Theo hệ thống',
    desc: 'Tự động theo máy',
    icon: Monitor,
    swatches: ['#F7F8F6', '#0F1216'],
  },
  {
    value: 'light',
    label: 'Fresh Mint',
    desc: 'Giao diện Sáng',
    icon: Sun,
    swatches: ['#F7F8F6', '#0F9D78'],
  },
  {
    value: 'dark',
    label: 'Cozy Midnight',
    desc: 'Giao diện Tối',
    icon: Moon,
    swatches: ['#0F1216', '#34D399'],
  },
];

export function SettingsPage() {
  const navigate = useNavigate();
  const { data: user } = useAuthUser();
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();

  const updateProfileMutation = useUpdateProfile();
  const changePasswordMutation = useChangePassword();
  const logoutMutation = useLogout();

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [displayNameError, setDisplayNameError] = useState<string | undefined>();
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Ho_Chi_Minh');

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
      setTimezone(user.timezone);
    }
  }, [user]);

  const trimmedName = displayName.trim();
  const hasProfileChanges =
    (trimmedName.length > 0 && trimmedName !== user?.displayName) || timezone !== user?.timezone;

  const handleSaveProfileAndTimezone = async (event: FormEvent<HTMLFormElement>) => {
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
        timezone,
      });
      showToast({ tone: 'success', message: 'Đã lưu thông tin cá nhân và múi giờ.' });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể cập nhật thông tin. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const handleThemeChange = async (nextTheme: ThemePreference) => {
    setPreference(nextTheme);
    try {
      await updateProfileMutation.mutateAsync({ themePreference: nextTheme });
      showToast({ tone: 'success', message: 'Đã lưu chế độ giao diện vào tài khoản.' });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể đồng bộ giao diện lên máy chủ.';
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

  const timezoneOptions = COMMON_TIMEZONES.some((t) => t.value === timezone)
    ? COMMON_TIMEZONES
    : [...COMMON_TIMEZONES, { value: timezone, label: timezone }];

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-headline-lg text-text-primary">Cài đặt</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Quản lý hồ sơ cá nhân, múi giờ, giao diện và bảo mật tài khoản Oruva.
        </p>
      </div>

      {/* 2-column Desktop workspace grid (7/5) to eliminate dead space & vertical scroll */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left column (7/12): Profile + Timezone & Appearance */}
        <div className="space-y-5 lg:col-span-7">
          {/* 1. Unified Profile & Timezone Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <User className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <h2 className="text-headline-md text-text-primary">Thông tin cá nhân & Múi giờ</h2>
                <p className="text-xs text-text-secondary">
                  Đồng bộ tên hiển thị và mốc 00:00 mỗi ngày khi tính ngày check-in và Streak.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveProfileAndTimezone} className="space-y-4" noValidate>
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

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="settings-timezone"
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-text-primary"
                  >
                    <Globe className="h-4 w-4 text-text-muted" strokeWidth={1.75} aria-hidden="true" />
                    <span>Múi giờ hiện tại</span>
                  </label>
                  <Tooltip
                    align="start"
                    ariaLabel="Giải thích Múi giờ"
                    content="Oruva dùng múi giờ này để xác định thời điểm qua ngày mới (00:00), giúp tính đúng ngày hoàn thành và chuỗi ngày của bạn."
                  />
                </div>
                <select
                  id="settings-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-border-subtle bg-surface px-3.5 py-2.5 text-sm text-text-primary transition-colors hover:border-border-hover focus:border-accent focus:outline-none"
                >
                  {timezoneOptions.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfileMutation.isPending}
                  disabled={!hasProfileChanges || !trimmedName}
                >
                  Lưu thay đổi
                </Button>
              </div>
            </form>
          </Card>

          {/* 2. Theme Appearance Card */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Palette className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <h2 className="text-headline-md text-text-primary">Giao diện</h2>
                <p className="text-xs text-text-secondary">
                  Chế độ bạn chọn sẽ tự động đồng bộ trên mọi thiết bị cùng tài khoản.
                </p>
              </div>
            </div>

            <div
              className="grid grid-cols-1 gap-2.5 sm:grid-cols-3"
              role="radiogroup"
              aria-label="Chế độ giao diện"
            >
              {THEME_OPTIONS.map(({ value, label, desc, icon: Icon, swatches }) => {
                const active = preference === value;
                return (
                  <button
                    key={value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => void handleThemeChange(value)}
                    className={cn(
                      'flex min-h-[76px] cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150',
                      active
                        ? 'border-accent bg-accent-soft text-accent'
                        : 'border-border-subtle bg-surface text-text-primary hover:border-border-hover',
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <Icon className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span className="text-sm font-semibold">{label}</span>
                      </span>
                      <span className="flex items-center gap-1" aria-hidden="true">
                        <span
                          className="h-3 w-3 rounded-full border border-border-subtle"
                          style={{ backgroundColor: swatches[0] }}
                        />
                        <span
                          className="h-3 w-3 rounded-full border border-border-subtle"
                          style={{ backgroundColor: swatches[1] }}
                        />
                      </span>
                    </div>
                    <span
                      className={cn(
                        'mt-1.5 text-xs',
                        active ? 'text-accent/85' : 'text-text-secondary',
                      )}
                    >
                      {desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Right column (5/12): Security & Session */}
        <div className="space-y-5 lg:col-span-5">
          {/* 3. Change Password */}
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

          {/* 4. Logout */}
          <Card padding="lg" className="flex flex-col gap-3.5 sm:flex-row sm:items-center sm:justify-between">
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
