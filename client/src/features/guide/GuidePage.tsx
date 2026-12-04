import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  CalendarCheck2,
  Check,
  ChevronDown,
  Flame,
  Grid3X3,
  Plus,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { Button, Card } from '@/components/ui';
import { cn } from '@/lib/cn';

const QUICK_START_STEPS = [
  {
    step: '1',
    icon: Plus,
    title: 'Tạo thói quen đầu tiên',
    desc: 'Chọn nhanh 1 trong 3 mẫu có sẵn (Uống nước, Đọc sách, Thiền) hoặc tự đặt tên, lịch lặp và mục tiêu riêng.',
  },
  {
    step: '2',
    icon: CalendarCheck2,
    title: 'Đánh dấu dưới 5 giây',
    desc: 'Ở màn Hôm nay, chạm 1 lần để xong việc đơn giản, hoặc bấm nút + (hay bấm vào số) để cộng tiến độ.',
  },
  {
    step: '3',
    icon: Grid3X3,
    title: 'Theo dõi chuỗi & Lịch màu',
    desc: 'Xem tỷ lệ hoàn thành, Chuỗi thông minh và Lịch màu 6 tháng tại mục Thống kê để giữ động lực bền bỉ.',
  },
] as const;

const HEATMAP_LEGEND = [
  { level: 0, label: '0%', desc: 'Chưa hoàn thành mục nào', cssVar: 'var(--heatmap-0)' },
  { level: 1, label: '1–25%', desc: 'Mới khởi động nhẹ', cssVar: 'var(--heatmap-1)' },
  { level: 2, label: '26–50%', desc: 'Hoàn thành gần nửa lịch', cssVar: 'var(--heatmap-2)' },
  { level: 3, label: '51–75%', desc: 'Giữ nhịp rất tốt', cssVar: 'var(--heatmap-3)' },
  { level: 4, label: '76–100%', desc: 'Hoàn thành trọn vẹn', cssVar: 'var(--heatmap-4)' },
] as const;

const STREAK_DEMO_DAYS = [
  { day: 'T2', state: 'done', note: 'Có lịch · Đã xong (+1)' },
  { day: 'T3', state: 'done', note: 'Có lịch · Đã xong (+1)' },
  { day: 'T4', state: 'done', note: 'Có lịch · Đã xong (+1)' },
  { day: 'T5', state: 'done', note: 'Có lịch · Đã xong (+1)' },
  { day: 'T6', state: 'done', note: 'Có lịch · Đã xong (+1)' },
  { day: 'T7', state: 'bonus', note: 'Ngày nghỉ · Làm thêm (+1 thưởng!)' },
  { day: 'CN', state: 'rest', note: 'Ngày nghỉ · Không đứt chuỗi' },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Đổi mục tiêu mới (ví dụ đọc 10 trang lên 20 trang) có làm hỏng kết quả những ngày cũ không?',
    a: 'Không! Oruva lưu lại mục tiêu của từng ngày ngay tại thời điểm bạn đánh dấu. Những ngày trước đó bạn đã đạt 10/10 trang vẫn giữ nguyên trạng thái Hoàn thành.',
  },
  {
    q: 'Hôm qua quên đánh dấu trên app thì hôm nay có bổ sung lại được không?',
    a: 'Được. Trên màn hình Hôm nay, bạn chỉ cần bấm vào ngày hôm qua (hoặc mũi tên < để xem tuần trước) trên dải 7 ngày ở đầu trang rồi đánh dấu bổ sung như bình thường.',
  },
  {
    q: 'Nên chọn "Lưu trữ" hay "Xóa vĩnh viễn" khi muốn tạm dừng một thói quen?',
    a: 'Hãy chọn Lưu trữ nếu bạn chỉ muốn tạm ẩn thói quen khỏi màn Hôm nay mà vẫn giữ lại toàn bộ lịch sử và chuỗi kỷ lục. Chỉ chọn Xóa vĩnh viễn khi bạn muốn xóa sạch dữ liệu không khôi phục.',
  },
  {
    q: 'Giao diện Sáng / Tối và dữ liệu có tự đồng bộ giữa điện thoại và máy tính không?',
    a: 'Có. Chỉ cần đăng nhập cùng một tài khoản trên cả máy tính và điện thoại, toàn bộ thói quen, lịch sử đánh dấu và chế độ giao diện sẽ tự động đồng bộ.',
  },
] as const;

export function GuidePage() {
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  return (
    <div className="w-full space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-headline-lg text-text-primary">Hướng dẫn sử dụng Oruva</h1>
          <p className="mt-0.5 text-sm text-text-secondary">
            Tóm tắt nhanh các tính năng cốt lõi để bạn làm quen và giữ nhịp thói quen dễ dàng.
          </p>
        </div>
        <Link to="/" className="self-start sm:self-auto">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" strokeWidth={2} aria-hidden="true" />
            <span>Về màn Hôm nay</span>
          </Button>
        </Link>
      </div>

      {/* Section 1: 3-Step Quick Start */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {QUICK_START_STEPS.map(({ step, icon: Icon, title, desc }) => (
          <Card key={step} className="space-y-2.5">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
                <Icon className="h-4.5 w-4.5" strokeWidth={1.75} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span className="font-stat text-[11px] font-semibold text-accent uppercase">
                  Bước {step}
                </span>
                <h2 className="text-sm font-semibold text-text-primary">{title}</h2>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">{desc}</p>
          </Card>
        ))}
      </div>

      {/* Section 2: 2-Column Deep Dive (7/5) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Left column (7/12) */}
        <div className="space-y-5 lg:col-span-7">
          {/* 2 Habit Types + "Mỗi lần bấm +" explained */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Sparkles className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-headline-md text-text-primary">
                2 loại thói quen & cách đặt &ldquo;Mỗi lần bấm +&rdquo;
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-border-subtle bg-surface-muted/60 p-3.5">
                <p className="text-sm font-semibold text-text-primary">1. Đánh dấu xong</p>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Dùng cho việc chỉ cần làm hoặc chưa làm trong ngày. Chỉ cần chạm 1 lần vào vòng
                  tròn là hoàn thành.
                </p>
                <p className="mt-2 text-[11px] font-medium text-accent">
                  Ví dụ: Thiền 10 phút, Dọn bàn làm việc, Học 15 từ vựng.
                </p>
              </div>

              <div className="rounded-xl border border-border-subtle bg-surface-muted/60 p-3.5">
                <p className="text-sm font-semibold text-text-primary">2. Đếm theo số lượng</p>
                <p className="mt-1 text-xs leading-relaxed text-text-secondary">
                  Dùng khi bạn chia nhỏ mục tiêu cả ngày thành nhiều lần.{' '}
                  <strong>Mỗi lần bấm +</strong> là số lượng cộng thêm cho 1 lần chạm nút.
                </p>
                <p className="mt-2 text-[11px] font-medium text-accent">
                  Ví dụ: Mục tiêu 2.000 ml nước, đặt Mỗi lần bấm + là 250 ml (1 ly nước).
                </p>
              </div>
            </div>

            <p className="rounded-xl bg-accent-soft px-3.5 py-2.5 text-xs leading-relaxed text-text-primary">
              <strong>Mẹo nhập nhanh:</strong> Với thói quen đếm theo số lượng, bạn có thể bấm trực
              tiếp vào con số (ví dụ <span className="font-stat font-semibold">0 / 2.000 ml</span>)
              để gõ thẳng số mới thay vì bấm nút + nhiều lần.
            </p>
          </Card>

          {/* Smart Streak Visual Guide */}
          <Card padding="lg" className="space-y-4">
            <div className="flex items-center gap-2.5">
              <Flame className="h-5 w-5 text-streak" strokeWidth={1.75} aria-hidden="true" />
              <div>
                <h2 className="text-headline-md text-text-primary">
                  Chuỗi thông minh hoạt động thế nào?
                </h2>
                <p className="text-xs text-text-secondary">
                  Ví dụ với thói quen có lịch lặp <strong>Thứ 2 – Thứ 6</strong> (nghỉ Thứ 7 & Chủ
                  nhật):
                </p>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1.5">
              {STREAK_DEMO_DAYS.map((item) => (
                <div
                  key={item.day}
                  title={item.note}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-xl border px-1 py-2.5 text-center',
                    item.state === 'done' && 'border-accent/40 bg-accent-soft text-accent',
                    item.state === 'bonus' && 'border-streak/40 bg-streak-soft text-streak',
                    item.state === 'rest' &&
                      'border-border-subtle bg-surface-muted text-text-muted',
                  )}
                >
                  <span className="text-[11px] font-semibold">{item.day}</span>
                  <span className="mt-1 flex h-5 w-5 items-center justify-center rounded-full">
                    {item.state === 'done' && <Check className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    {item.state === 'bonus' && <Plus className="h-3.5 w-3.5" strokeWidth={2.5} />}
                    {item.state === 'rest' && <span className="text-xs">—</span>}
                  </span>
                </div>
              ))}
            </div>

            <ul className="space-y-1.5 text-xs leading-relaxed text-text-secondary">
              <li>
                • <strong>Ngày nghỉ theo lịch:</strong> Không làm vẫn{' '}
                <strong className="text-text-primary">không bị đứt chuỗi</strong>.
              </li>
              <li>
                • <strong>Làm thêm vào ngày nghỉ (T7):</strong> Chuỗi được{' '}
                <strong className="text-streak">thưởng thêm +1 ngày</strong>.
              </li>
              <li>
                • <strong>Hôm nay chưa bấm:</strong> Chuỗi vẫn được giữ nguyên cho đến hết ngày hôm
                nay (không bị reset về 0 sớm).
              </li>
            </ul>
          </Card>
        </div>

        {/* Right column (5/12) */}
        <div className="space-y-5 lg:col-span-5">
          {/* 5-Level Heatmap Legend */}
          <Card padding="lg" className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <Grid3X3 className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-headline-md text-text-primary">Cách đọc Lịch màu (Heatmap)</h2>
            </div>
            <p className="text-xs leading-relaxed text-text-secondary">
              Mỗi ô vuông là 1 ngày. Chạm hoặc di chuột vào bất kỳ ô nào để xem số thói quen bạn đã
              hoàn thành trong ngày hôm đó.
            </p>
            <div className="space-y-2">
              {HEATMAP_LEGEND.map((item) => (
                <div
                  key={item.level}
                  className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-4 w-4 shrink-0 rounded-[4px] border border-border-subtle/50"
                      style={{ backgroundColor: item.cssVar }}
                      aria-hidden="true"
                    />
                    <span className="font-stat text-xs font-semibold text-text-primary">
                      {item.label}
                    </span>
                  </div>
                  <span className="text-xs text-text-secondary">{item.desc}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Archive vs Delete & PWA Install */}
          <Card padding="lg" className="space-y-3.5">
            <div className="flex items-center gap-2.5">
              <Smartphone className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
              <h2 className="text-headline-md text-text-primary">Mẹo hay & Cài đặt như App</h2>
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed text-text-secondary">
              <div className="flex items-start gap-2.5">
                <Archive className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                <p>
                  <strong className="text-text-primary">Lưu trữ vs Xóa:</strong> Muốn tạm nghỉ một
                  thói quen mà vẫn giữ lịch sử, hãy bấm <strong>Lưu trữ</strong> ở trang Thói quen
                  và khôi phục lại bất cứ lúc nào.
                </p>
              </div>
              <div className="flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />
                <p>
                  <strong className="text-text-primary">Cài lên điện thoại (PWA):</strong> Mở Oruva
                  bằng Chrome (Android) hoặc Safari (iPhone) → bấm <strong>Chia sẻ / Menu</strong> →
                  chọn <strong>Thêm vào Màn hình chính</strong> để dùng mượt như app cài đặt.
                </p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Section 3: FAQ Accordion */}
      <Card padding="lg" className="space-y-3">
        <h2 className="text-headline-md text-text-primary">Câu hỏi thường gặp</h2>
        <div className="divide-y divide-border-subtle">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div key={item.q} className="py-2.5 first:pt-1 last:pb-1">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="flex min-h-[40px] w-full cursor-pointer items-center justify-between gap-3 text-left text-sm font-semibold text-text-primary transition-colors hover:text-accent"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-text-muted transition-transform duration-150',
                      isOpen && 'rotate-180 text-accent',
                    )}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="mt-1.5 pr-6 text-xs leading-relaxed text-text-secondary">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
