import type { ReactNode } from 'react';
import { CalendarCheck2, Flame, Grid3X3, Moon, Sun } from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { useTheme } from '@/hooks/useTheme';

export interface AuthLayoutProps {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const VALUE_PILLARS = [
  {
    icon: CalendarCheck2,
    title: 'Check-in gọn dưới 5 giây',
    desc: 'Hỗ trợ cả thói quen Có/Không lẫn đo lường mục tiêu số với bước cộng nhanh.',
  },
  {
    icon: Flame,
    title: 'Smart Streak công bằng',
    desc: 'Ngày nghỉ theo lịch không làm gãy chuỗi; làm thêm ngày nghỉ được thưởng +1.',
  },
  {
    icon: Grid3X3,
    title: 'Heatmap & Đồng bộ đa thiết bị',
    desc: 'Theo dõi bức tranh 6 tháng trực quan, đăng nhập mượt giữa PC và Mobile PWA.',
  },
] as const;

export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  return (
    <div className="relative flex min-h-dvh items-center justify-center bg-canvas px-4 py-10 text-text-primary sm:px-6 lg:px-10">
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

      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12">
        {/* Left column (Desktop): Brand & product value summary */}
        <section className="hidden lg:col-span-6 lg:block" aria-label="Giới thiệu Oruva">
          <div className="flex items-center gap-3">
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-on"
              aria-hidden="true"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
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
            <span className="text-xl font-bold tracking-tight text-text-primary">Oruva</span>
          </div>

          <h2 className="mt-6 max-w-md text-3xl leading-tight font-bold tracking-tight text-text-primary">
            Giữ nhịp thói quen nhẹ nhàng mỗi ngày, không áp lực.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-text-secondary">
            Ghi nhận tiến độ tức thì, nhìn rõ chuỗi ngày tích lũy trên Heatmap 6 tháng và đồng bộ
            xuyên suốt giữa máy tính và điện thoại.
          </p>

          <ul className="mt-8 space-y-4">
            {VALUE_PILLARS.map(({ icon: Icon, title: itemTitle, desc }) => (
              <li key={itemTitle} className="flex items-start gap-3.5">
                <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-text-primary">{itemTitle}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-text-secondary">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>

        {/* Right column: Auth Form Card */}
        <div className="mx-auto w-full max-w-[440px] space-y-5 lg:col-span-6 lg:mr-0 lg:ml-auto">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <span
              className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent text-accent-on lg:hidden"
              aria-hidden="true"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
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
            <h1 className="text-headline-lg mt-4 text-text-primary lg:mt-0">{title}</h1>
            <p className="mt-1.5 text-sm text-text-secondary">{subtitle}</p>
          </div>

          <Card padding="lg">{children}</Card>

          <div className="text-center text-sm text-text-secondary lg:text-left">{footer}</div>
        </div>
      </div>
    </div>
  );
}
