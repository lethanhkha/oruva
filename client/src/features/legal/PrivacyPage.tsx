import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export function PrivacyPage() {
  return (
    <div className="min-h-dvh bg-canvas px-4 py-10 text-text-primary sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link to="/" className="inline-flex">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
            <span>Quay lại Oruva</span>
          </Button>
        </Link>

        <Card padding="lg" className="space-y-5">
          <div>
            <h1 className="text-headline-lg text-text-primary">Chính sách bảo mật</h1>
            <p className="mt-1 text-xs text-text-muted">Cập nhật lần cuối: 20/12/2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">
              1. Dữ liệu chúng tôi thu thập
            </h2>
            <p>
              Oruva chỉ lưu trữ các thông tin cần thiết để vận hành tài khoản và đồng bộ thói quen
              của bạn: email, tên hiển thị, múi giờ, danh sách thói quen, lịch sử check-in, ghi chú
              ngắn và thông tin đăng ký nhận thông báo Web Push (nếu bạn chủ động bật).
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">2. Bảo mật & Lưu trữ</h2>
            <p>
              Mật khẩu được băm một chiều bằng bcrypt; phiên đăng nhập sử dụng cookie{' '}
              <code className="rounded bg-surface-muted px-1.5 py-0.5 text-xs">HttpOnly</code> và
              chỉ lưu mã băm SHA-256 trên máy chủ. Nếu bạn dùng Oruva AI Habit Coach, chỉ số liệu
              thống kê tóm tắt và tên thói quen trong 14–30 ngày gần nhất được gửi tới Gemini API để
              tạo nhận xét.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">
              3. Quyền kiểm soát dữ liệu
            </h2>
            <p>
              Bạn có toàn quyền xuất toàn bộ dữ liệu cá nhân dưới dạng CSV hoặc JSON bất kỳ lúc nào
              tại trang Cài đặt, quản lý/thu hồi phiên đăng nhập đa thiết bị và xóa vĩnh viễn tài
              khoản cùng toàn bộ dữ liệu liên quan ngay trong trang Hồ sơ cá nhân.
            </p>
          </section>
        </Card>
      </div>
    </div>
  );
}
