import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { useAuthUser, useVerifyEmail } from '@/api/auth';
import { ApiError } from '@/api/http';
import { Button } from '@/components/ui';
import { AuthLayout } from './AuthLayout';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { data: user } = useAuthUser();
  const verifyMutation = useVerifyEmail();
  const attemptedRef = useRef(false);
  const [status, setStatus] = useState<'pending' | 'success' | 'error'>(() =>
    token ? 'pending' : 'error',
  );
  const [errorMessage, setErrorMessage] = useState<string>(
    token ? '' : 'Liên kết xác thực email bị thiếu hoặc không hợp lệ.',
  );

  useEffect(() => {
    if (!token || attemptedRef.current) return;
    attemptedRef.current = true;

    verifyMutation
      .mutateAsync({ token })
      .then(() => setStatus('success'))
      .catch((error) => {
        setStatus('error');
        setErrorMessage(
          error instanceof ApiError
            ? error.message
            : 'Liên kết xác thực không hợp lệ hoặc đã hết hạn.',
        );
      });
  }, [token, verifyMutation]);

  return (
    <AuthLayout
      title="Xác thực email"
      subtitle="Hoàn tất bước bảo mật cho tài khoản Oruva của bạn."
      footer={
        <Link to={user ? '/' : '/login'} className="font-semibold text-accent hover:underline">
          {user ? 'Về màn hình Hôm nay' : 'Đi tới đăng nhập'}
        </Link>
      }
    >
      {status === 'pending' && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <Loader2
            className="h-8 w-8 animate-spin text-accent"
            strokeWidth={1.75}
            aria-hidden="true"
          />
          <p className="text-sm text-text-secondary">Đang xác thực địa chỉ email của bạn...</p>
        </div>
      )}

      {status === 'success' && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-text-primary">Email đã được xác thực</h2>
            <p className="text-sm text-text-secondary">
              Tài khoản của bạn đã sẵn sàng với đầy đủ tính năng bảo mật và khôi phục mật khẩu.
            </p>
          </div>
          <Link to={user ? '/' : '/login'} className="block pt-1">
            <Button variant="primary" size="md" className="w-full">
              {user ? 'Vào màn hình Hôm nay' : 'Đăng nhập ngay'}
            </Button>
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <AlertCircle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-text-primary">Xác thực không thành công</h2>
            <p className="text-sm text-text-secondary">{errorMessage}</p>
          </div>
          <Link to={user ? '/' : '/login'} className="block pt-1">
            <Button variant="secondary" size="md" className="w-full">
              {user ? 'Về màn hình Hôm nay' : 'Về trang đăng nhập'}
            </Button>
          </Link>
        </div>
      )}
    </AuthLayout>
  );
}
