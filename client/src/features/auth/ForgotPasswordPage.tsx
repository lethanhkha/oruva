import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, MailCheck } from 'lucide-react';
import { forgotPasswordSchema } from '@oruva/shared';
import { useForgotPassword } from '@/api/auth';
import { ApiError } from '@/api/http';
import { Button, Input } from '@/components/ui';
import { AuthLayout } from './AuthLayout';

export function ForgotPasswordPage() {
  const forgotMutation = useForgotPassword();
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>();
  const [formError, setFormError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setEmailError(parsed.error.issues[0]?.message);
      return;
    }

    setEmailError(undefined);
    try {
      await forgotMutation.mutateAsync(parsed.data);
      setSent(true);
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Không thể gửi yêu cầu lúc này. Vui lòng thử lại.',
      );
    }
  };

  return (
    <AuthLayout
      title="Quên mật khẩu"
      subtitle="Nhập email đăng ký để nhận liên kết đặt lại mật khẩu mới."
      footer={
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
        >
          <ArrowLeft className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          <span>Quay lại đăng nhập</span>
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-accent-soft text-accent">
            <MailCheck className="h-6 w-6" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-text-primary">
              Đã gửi hướng dẫn qua email
            </h2>
            <p className="text-sm leading-relaxed text-text-secondary">
              Nếu địa chỉ <span className="font-medium text-text-primary">{email}</span> tồn tại
              trên Oruva, bạn sẽ nhận được liên kết đặt lại mật khẩu trong ít phút (hiệu lực 30
              phút).
            </p>
          </div>
          <Link to="/login" className="block pt-1">
            <Button variant="secondary" size="md" className="w-full">
              Về trang đăng nhập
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

          <Input
            label="Email tài khoản"
            type="email"
            autoComplete="email"
            placeholder="ban@example.com"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(undefined);
            }}
            error={emailError}
            disabled={forgotMutation.isPending}
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            loading={forgotMutation.isPending}
            className="w-full"
          >
            {forgotMutation.isPending ? 'Đang gửi...' : 'Gửi liên kết đặt lại'}
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}
