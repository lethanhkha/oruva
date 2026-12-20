import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export function TermsPage() {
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
            <h1 className="text-headline-lg text-text-primary">Điều khoản sử dụng</h1>
            <p className="mt-1 text-xs text-text-muted">Cập nhật lần cuối: 20/12/2026</p>
          </div>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">1. Phạm vi dịch vụ</h2>
            <p>
              Oruva là ứng dụng hỗ trợ theo dõi và xây dựng thói quen cá nhân. Các phân tích từ
              Oruva AI Habit Coach mang tính tham khảo để giúp bạn điều chỉnh nhịp sinh hoạt, không
              thay thế tư vấn y tế hoặc chuyên môn.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">2. Trách nhiệm tài khoản</h2>
            <p>
              Bạn chịu trách nhiệm bảo mật thông tin đăng nhập của mình và không sử dụng hệ thống
              vào mục đích gây quá tải, tự động hóa trái phép hoặc làm gián đoạn dịch vụ của người
              dùng khác.
            </p>
          </section>

          <section className="space-y-2 text-sm leading-relaxed text-text-secondary">
            <h2 className="text-base font-semibold text-text-primary">3. Chấm dứt & Sao lưu</h2>
            <p>
              Bạn có thể ngừng sử dụng dịch vụ và tự xóa vĩnh viễn tài khoản bất kỳ lúc nào. Oruva
              khuyến khích bạn tải bản sao lưu JSON trước khi thực hiện xóa tài khoản vì thao tác
              này không thể khôi phục.
            </p>
          </section>
        </Card>
      </div>
    </div>
  );
}
