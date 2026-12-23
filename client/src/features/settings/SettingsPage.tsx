import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Download,
  Globe,
  Monitor,
  Moon,
  Palette,
  Smartphone,
  Sun,
  User,
} from 'lucide-react';
import { COMMON_TIMEZONES, type ThemePreference } from '@oruva/shared';
import { useAuthUser, useUpdateProfile } from '@/api/auth';
import { ApiError } from '@/api/http';
import { DataPortabilityControls } from '@/components/data/DataPortabilityControls';
import { PushNotificationCard } from '@/components/settings/PushNotificationCard';
import { Button, Card, Tooltip, useToast } from '@/components/ui';
import { usePwaInstall } from '@/hooks/usePwaInstall';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';
import { SPRING_NAV } from '@/lib/motionConfig';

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
  const { data: user } = useAuthUser();
  const { preference, setPreference } = useTheme();
  const { showToast } = useToast();

  const updateProfileMutation = useUpdateProfile();
  const { canInstall, isInstalled, promptInstall } = usePwaInstall();
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Ho_Chi_Minh');

  useEffect(() => {
    if (user) {
      setTimezone(user.timezone);
    }
  }, [user]);

  const hasTimezoneChange = timezone !== user?.timezone;

  const handleSaveTimezone = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await updateProfileMutation.mutateAsync({ timezone });
      showToast({ tone: 'success', message: 'Đã lưu múi giờ mới.' });
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể cập nhật múi giờ. Vui lòng thử lại.';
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
        error instanceof ApiError ? error.message : 'Không thể đồng bộ giao diện lên máy chủ.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const timezoneOptions = COMMON_TIMEZONES.some((t) => t.value === timezone)
    ? COMMON_TIMEZONES
    : [...COMMON_TIMEZONES, { value: timezone, label: timezone }];

  return (
    <div className="w-full space-y-5">
      <div>
        <h1 className="text-headline-lg text-text-primary">Cài đặt ứng dụng</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Tùy chỉnh giao diện, múi giờ tính mốc ngày mới và trợ giúp sử dụng Oruva.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Cột trái (7/12): Giao diện & Múi giờ */}
        <div className="space-y-5 lg:col-span-7">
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
                      'relative flex min-h-[78px] cursor-pointer flex-col justify-between rounded-xl border p-3.5 text-left transition-colors duration-150',
                      active
                        ? 'border-transparent text-accent'
                        : 'border-border-subtle bg-surface text-text-primary hover:border-border-hover',
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="settings-theme-active"
                        transition={SPRING_NAV}
                        className="absolute inset-0 rounded-xl border-2 border-accent bg-accent-soft"
                        aria-hidden="true"
                      />
                    )}
                    <div className="relative z-10 flex w-full items-center justify-between gap-2">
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
                        'relative z-10 mt-1.5 text-xs',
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

          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Globe className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-headline-md text-text-primary">Múi giờ</h2>
                  <Tooltip
                    align="start"
                    ariaLabel="Giải thích Múi giờ"
                    content="Oruva dùng múi giờ này để xác định thời điểm qua ngày mới (00:00), giúp tính đúng ngày hoàn thành và chuỗi ngày của bạn."
                  />
                </div>
                <p className="text-xs text-text-secondary">
                  Đồng bộ mốc 00:00 mỗi ngày khi tính ngày check-in và Streak.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveTimezone} className="space-y-4">
              <select
                id="settings-timezone"
                aria-label="Múi giờ hiện tại"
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

              <div className="flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  loading={updateProfileMutation.isPending}
                  disabled={!hasTimezoneChange}
                >
                  Lưu múi giờ
                </Button>
              </div>
            </form>
          </Card>

          <PushNotificationCard />
        </div>

        {/* Cột phải (5/12): Liên kết nhanh */}
        <div className="space-y-4 lg:col-span-5">
          <Card padding="lg" className="space-y-3">
            <h2 className="text-headline-md text-text-primary">Liên kết nhanh</h2>
            <p className="text-xs text-text-secondary">
              Truy cập hồ sơ cá nhân, bảo mật hoặc tài liệu hướng dẫn.
            </p>

            <div className="space-y-2 pt-1">
              <Link
                to="/profile"
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface px-3.5 py-3 text-sm font-medium text-text-primary transition-colors hover:border-border-hover hover:bg-surface-muted"
              >
                <span className="flex items-center gap-2.5">
                  <User className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>Hồ sơ cá nhân & Đổi mật khẩu</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 text-text-muted"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>

              <Link
                to="/guide"
                className="flex items-center justify-between rounded-xl border border-border-subtle bg-surface px-3.5 py-3 text-sm font-medium text-text-primary transition-colors hover:border-border-hover hover:bg-surface-muted"
              >
                <span className="flex items-center gap-2.5">
                  <BookOpen className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
                  <span>Hướng dẫn sử dụng Oruva</span>
                </span>
                <ArrowRight
                  className="h-4 w-4 text-text-muted"
                  strokeWidth={1.75}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </Card>

          <DataPortabilityControls variant="card" />

          <Card padding="lg" className="space-y-3">
            <div className="flex items-center gap-2">
              <Smartphone className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-headline-md text-text-primary">Ứng dụng cài đặt (PWA)</h2>
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              {isInstalled
                ? 'Oruva đang chạy ở chế độ ứng dụng độc lập trên thiết bị của bạn.'
                : 'Cài Oruva lên màn hình chính để mở nhanh 1 chạm, hỗ trợ ngoại tuyến và nhận thông báo đẩy mượt mà hơn.'}
            </p>
            {canInstall && (
              <Button variant="secondary" size="sm" onClick={() => void promptInstall()}>
                <Download className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                <span>Cài đặt Oruva lên thiết bị</span>
              </Button>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
