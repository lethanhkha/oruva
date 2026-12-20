import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { resetPasswordSchema } from '@oruva/shared';
import { useResetPassword } from '@/api/auth';
import { ApiError } from '@/api/http';
import { Button, Input } from '@/components/ui';
import { AuthLayout } from './AuthLayout';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const resetMutation = useResetPassword();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    newPassword?: string;
    confirmPassword?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    if (newPassword !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Mật khẩu xác nhận không khớp' });
      return;
    }

    const parsed = resetPasswordSchema.safeParse({ token, newPassword });
    if (!parsed.success) {
      const next: { newPassword?: string } = {};
      let rootMsg: string | null = null;
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'newPassword') next.newPassword = issue.message;
        else rootMsg = issue.message;
      }
      setFieldErrors(next);
      if (rootMsg) setFormError(rootMsg);
      return;
    }

    setFieldErrors({});
    try {
      await resetMutation.mutateAsync(parsed.data);
      setDone(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Không thể đặt lại mật khẩu. Liên kết có thể đã hết hạn.',
      );
    }
  };

  return (
    <AuthLayout
      title="Đặt lại mật khẩu"
      subtitle="Thiết lập mật khẩu mới để bảo vệ tài khoản Oruva của bạn."
      footer={
        <Link to="/login" className="font-semibold text-accent hover:underline">
          Quay lại đăng nhập
        </Link>
      }
    >
      {!token ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <AlertCircle className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <p className="text-sm text-text-secondary">
            Liên kết đặt lại mật khẩu bị thiếu mã xác thực hoặc không hợp lệ.
          </p>
          <Link to="/forgot-password" className="block">
            <Button variant="primary" size="md" className="w-full">
              Yêu cầu liên kết mới
            </Button>
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <CheckCircle2 className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-text-primary">
              Đặt lại mật khẩu thành công
            </h2>
            <p className="text-sm text-text-secondary">
              Tất cả các phiên đăng nhập cũ đã được thu hồi. Bạn có thể đăng nhập lại bằng mật khẩu
              mới.
            </p>
          </div>
          <Link to="/login" className="block pt-1">
            <Button variant="primary" size="md" className="w-full">
              Đăng nhập ngay
            </Button>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-xl bg-danger-soft px-3.5 py-3 text-sm text-danger"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              <span>{formError}</span>
            </div>
          )}

          <div className="relative">
            <Input
              label="Mật khẩu mới"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Tối thiểu 8 ký tự"
              value={newPassword}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (fieldErrors.newPassword) {
                  setFieldErrors((prev) => ({ ...prev, newPassword: undefined }));
                }
              }}
              error={fieldErrors.newPassword}
              disabled={resetMutation.isPending}
              className="pr-11"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
              className="absolute top-[30px] right-1 flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-text-muted hover:text-text-primary"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              )}
            </button>
          </div>

          <Input
            label="Nhập lại mật khẩu mới"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu mới"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (fieldErrors.confirmPassword) {
                setFieldErrors((prev) => ({ ...prev, confirmPassword: undefined }));
              }
            }}
            error={fieldErrors.confirmPassword}
            disabled={resetMutation.isPending}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={resetMutation.isPending}
            className="w-full"
          >
            {resetMutation.isPending ? 'Đang cập nhật...' : 'Cập nhật mật khẩu'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
