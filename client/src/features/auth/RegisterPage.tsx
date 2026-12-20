import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import { DEFAULT_TIMEZONE, isValidIanaTimezone, registerSchema } from '@oruva/shared';
import { useRegister } from '@/api/auth';
import { ApiError } from '@/api/http';
import { Button, Input } from '@/components/ui';
import { AuthLayout } from './AuthLayout';
import { GoogleSignInButton } from './GoogleSignInButton';

function detectBrowserTimezone(): string {
  try {
    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (detected && isValidIanaTimezone(detected)) {
      return detected;
    }
  } catch {
    // Fallback below
  }
  return DEFAULT_TIMEZONE;
}

export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegister();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{
    displayName?: string;
    email?: string;
    password?: string;
  }>({});
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError(null);

    const parsed = registerSchema.safeParse({
      displayName,
      email,
      password,
      timezone: detectBrowserTimezone(),
    });

    if (!parsed.success) {
      const nextErrors: { displayName?: string; email?: string; password?: string } = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0];
        if (key === 'displayName' && !nextErrors.displayName)
          nextErrors.displayName = issue.message;
        if (key === 'email' && !nextErrors.email) nextErrors.email = issue.message;
        if (key === 'password' && !nextErrors.password) nextErrors.password = issue.message;
      }
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    try {
      await registerMutation.mutateAsync(parsed.data);
      navigate('/', { replace: true });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.details) {
          setFieldErrors({
            displayName: error.details.displayName?.[0],
            email: error.details.email?.[0],
            password: error.details.password?.[0],
          });
        }
        if (!error.details || Object.keys(error.details).length === 0) {
          setFormError(error.message);
        }
      } else {
        setFormError('Không thể tạo tài khoản. Vui lòng thử lại.');
      }
    }
  };

  return (
    <AuthLayout
      title="Bắt đầu cùng Oruva"
      subtitle="Tạo tài khoản miễn phí để theo dõi thói quen và đồng bộ đa thiết bị."
      footer={
        <>
          Đã có tài khoản?{' '}
          <Link to="/login" className="font-semibold text-accent hover:underline">
            Đăng nhập ngay
          </Link>
        </>
      }
    >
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
          label="Tên hiển thị"
          type="text"
          autoComplete="name"
          placeholder="Ví dụ: Minh Anh"
          value={displayName}
          onChange={(e) => {
            setDisplayName(e.target.value);
            if (fieldErrors.displayName) {
              setFieldErrors((prev) => ({ ...prev, displayName: undefined }));
            }
          }}
          error={fieldErrors.displayName}
          disabled={registerMutation.isPending}
        />

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          placeholder="ban@example.com"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
          }}
          error={fieldErrors.email}
          disabled={registerMutation.isPending}
        />

        <div className="relative">
          <Input
            label="Mật khẩu"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Tối thiểu 8 ký tự"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (fieldErrors.password)
                setFieldErrors((prev) => ({ ...prev, password: undefined }));
            }}
            error={fieldErrors.password}
            helperText="Dùng ít nhất 8 ký tự để bảo vệ tài khoản của bạn."
            disabled={registerMutation.isPending}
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

        <Button
          type="submit"
          variant="primary"
          size="lg"
          loading={registerMutation.isPending}
          className="mt-2 w-full"
        >
          {registerMutation.isPending ? 'Đang tạo tài khoản...' : 'Tạo tài khoản'}
        </Button>

        <GoogleSignInButton label="Đăng ký nhanh với Google" />

        <p className="pt-1 text-center text-xs leading-relaxed text-text-muted">
          Bằng việc tiếp tục, bạn đồng ý với{' '}
          <Link to="/terms" className="text-text-secondary underline hover:text-text-primary">
            Điều khoản sử dụng
          </Link>{' '}
          và{' '}
          <Link to="/privacy" className="text-text-secondary underline hover:text-text-primary">
            Chính sách bảo mật
          </Link>{' '}
          của Oruva.
        </p>
      </form>
    </AuthLayout>
  );
}
