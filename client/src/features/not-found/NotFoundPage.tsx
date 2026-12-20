import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Button, Card } from '@/components/ui';

export function NotFoundPage() {
  return (
    <Card className="mx-auto my-8 flex max-w-lg flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-accent-soft text-accent">
        <Compass className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
      </div>
      <p className="font-stat mt-4 text-xs font-semibold tracking-wider text-accent uppercase">
        Lỗi 404
      </p>
      <h1 className="text-headline-md mt-1 text-text-primary">Không tìm thấy trang này</h1>
      <p className="mt-1.5 text-sm leading-relaxed text-text-secondary">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển. Hãy quay về màn hình Hôm nay để
        tiếp tục giữ nhịp thói quen nhé.
      </p>
      <Link to="/" className="mt-6">
        <Button variant="primary" size="md">
          <Home className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Về màn hình Hôm nay</span>
        </Button>
      </Link>
    </Card>
  );
}
