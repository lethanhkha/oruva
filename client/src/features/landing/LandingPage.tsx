import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BellRing,
  Check,
  Droplets,
  Flame,
  Grid3X3,
  Moon,
  Plus,
  ShieldCheck,
  Sparkles,
  Sun,
  WifiOff,
} from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';
import { cn } from '@/lib/cn';

const FEATURE_PILLARS = [
  {
    icon: Flame,
    title: 'Smart Streak & Lá chắn bảo vệ',
    desc: 'Ngày nghỉ theo lịch không làm đứt chuỗi. Kèm 2 lượt Lá chắn mỗi tháng để giữ nhịp khi ốm hoặc bận đột xuất.',
  },
  {
    icon: Grid3X3,
    title: 'Bản đồ nhiệt 6 tháng trực quan',
    desc: 'Quan sát kỷ luật tích lũy qua 5 cấp độ màu, so sánh biến động theo tuần/tháng và xem nhật ký từng thói quen.',
  },
  {
    icon: Sparkles,
    title: 'Oruva AI Habit Coach',
    desc: 'Phân tích thứ mạnh/yếu, khung giờ dễ rớt nhịp và đề xuất điều chỉnh lịch cụ thể từ dữ liệu check-in thật của bạn.',
  },
  {
    icon: WifiOff,
    title: 'Offline-First PWA & Nhắc giờ',
    desc: 'Cài như app trên điện thoại, check-in cả khi mất mạng qua IndexedDB và nhận thông báo Web Push đúng múi giờ.',
  },
] as const;

export function LandingPage() {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  // Interactive demo state so visitors can feel Oruva's tactile check-in right on the landing page
  const [meditateDone, setMeditateDone] = useState(true);
  const [waterMl, setWaterMl] = useState(1500);
  const waterDone = waterMl >= 2000;
  const completedCount = (meditateDone ? 1 : 0) + (waterDone ? 1 : 0);
  const percentage = Math.round((completedCount / 2) * 100);

  return (
    <div className="min-h-dvh bg-canvas text-text-primary">
      {/* Top Navbar */}
      <header className="sticky top-0 z-20 border-b border-border-subtle/80 bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-on"
              aria-hidden="true"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <circle
                  cx="12"
                  cy="12"
                  r="8.5"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  opacity="0.35"
                />
                <path
                  d="M8.5 12.2L11 14.7L16.2 9.2"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="text-lg font-bold tracking-tight text-text-primary">Oruva</span>
          </Link>

          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              aria-label={isDark ? 'Chuyển sang giao diện Sáng' : 'Chuyển sang giao diện Tối'}
            >
              {isDark ? (
                <Sun className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Moon className="h-[18px] w-[18px]" strokeWidth={1.75} aria-hidden="true" />
              )}
            </Button>
            <Link to="/login">
              <Button variant="secondary" size="sm">
                Đăng nhập
              </Button>
            </Link>
            <Link to="/register" className="hidden sm:inline-flex">
              <Button variant="primary" size="sm">
                Bắt đầu miễn phí
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* Hero + Interactive Preview */}
        <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 lg:px-8 lg:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-border-subtle bg-surface px-3 py-1.5 text-xs font-semibold text-accent">
                <ShieldCheck className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                <span>PWA Offline-First · Đồng bộ đa thiết bị · Miễn phí</span>
              </div>

              <h1 className="text-3xl leading-tight font-bold tracking-tight text-text-primary sm:text-4xl lg:text-[42px]">
                Giữ nhịp thói quen nhẹ nhàng mỗi ngày, không áp lực.
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-text-secondary">
                Check-in dưới 5 giây cho cả thói quen Có/Không lẫn mục tiêu đo lường, theo dõi chuỗi
                ngày công bằng với Smart Streak và nhận gợi ý điều chỉnh lịch từ Oruva AI.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link to="/register">
                  <Button variant="primary" size="lg">
                    <span>Tạo tài khoản miễn phí</span>
                    <ArrowRight className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button variant="secondary" size="lg">
                    Đã có tài khoản? Đăng nhập
                  </Button>
                </Link>
              </div>
            </div>

            {/* Interactive Mini Preview */}
            <div className="lg:col-span-6">
              <Card padding="lg" className="space-y-4">
                <div className="flex items-center justify-between border-b border-border-subtle pb-3.5">
                  <div>
                    <p className="text-xs font-semibold tracking-wide text-text-muted uppercase">
                      Trải nghiệm thử ngay
                    </p>
                    <h2 className="text-headline-md mt-0.5 text-text-primary">
                      Hôm nay · {percentage}%
                    </h2>
                  </div>
                  <span className="font-stat inline-flex items-center gap-1 rounded-full bg-streak-soft px-3 py-1 text-xs font-semibold text-streak">
                    <Flame className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                    14 ngày
                  </span>
                </div>

                {/* Sample Boolean Habit */}
                <button
                  type="button"
                  onClick={() => setMeditateDone((prev) => !prev)}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3.5 text-left transition-colors',
                    meditateDone
                      ? 'border-accent/30 bg-surface-muted'
                      : 'border-border-subtle bg-surface hover:border-border-hover',
                  )}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={cn(
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors',
                        meditateDone
                          ? 'border-accent bg-accent text-accent-on'
                          : 'border-border-hover bg-surface text-transparent',
                      )}
                    >
                      <Check className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
                    </span>
                    <div>
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          meditateDone ? 'text-text-secondary line-through' : 'text-text-primary',
                        )}
                      >
                        Thiền 10 phút buổi sáng
                      </p>
                      <p className="text-xs text-text-muted">Chạm để đánh dấu hoàn thành</p>
                    </div>
                  </div>
                  <span className="font-stat text-xs font-semibold text-accent">
                    {meditateDone ? 'Xong' : 'Chưa xong'}
                  </span>
                </button>

                {/* Sample Measurable Habit */}
                <div
                  className={cn(
                    'flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors',
                    waterDone
                      ? 'border-accent/30 bg-surface-muted'
                      : 'border-border-subtle bg-surface',
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                      <Droplets className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-text-primary">
                        Uống đủ nước
                      </p>
                      <p className="font-stat text-xs text-text-secondary">
                        {waterMl.toLocaleString('vi-VN')} / 2.000 ml
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => setWaterMl((prev) => Math.max(0, prev - 250))}
                    >
                      -250
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={() => setWaterMl((prev) => Math.min(3000, prev + 250))}
                    >
                      <Plus className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                      <span>250 ml</span>
                    </Button>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-accent-soft/60 px-3.5 py-2.5 text-xs text-text-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <BellRing
                      className="h-3.5 w-3.5 text-accent"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    Nhắc tự động lúc 08:30 nếu bạn chưa check-in
                  </span>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Feature Grid */}
        <section className="border-t border-border-subtle bg-surface/60 py-14 sm:py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl space-y-2">
              <h2 className="text-headline-lg text-text-primary">Thiết kế cho sự bền bỉ lâu dài</h2>
              <p className="text-sm leading-relaxed text-text-secondary">
                Mọi chi tiết trong Oruva đều tập trung vào việc giảm ma sát check-in và giúp bạn
                nhìn thấy tiến bộ thật mỗi ngày.
              </p>
            </div>

            <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {FEATURE_PILLARS.map(({ icon: Icon, title, desc }) => (
                <Card key={title} className="space-y-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                    <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
                  </span>
                  <h3 className="text-base font-semibold text-text-primary">{title}</h3>
                  <p className="text-xs leading-relaxed text-text-secondary">{desc}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border-subtle bg-canvas py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 text-xs text-text-muted sm:flex-row sm:px-6 lg:px-8">
          <p>© {new Date().getFullYear()} Oruva — Personal Habit Tracker.</p>
          <nav className="flex flex-wrap items-center gap-4" aria-label="Liên kết pháp lý">
            <Link to="/privacy" className="hover:text-text-primary">
              Chính sách bảo mật
            </Link>
            <Link to="/terms" className="hover:text-text-primary">
              Điều khoản sử dụng
            </Link>
            <Link to="/login" className="hover:text-text-primary">
              Đăng nhập
            </Link>
            <Link to="/register" className="font-semibold text-accent hover:underline">
              Đăng ký
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
