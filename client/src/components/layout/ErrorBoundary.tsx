import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';
import { Button, Card } from '@/components/ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[oruva] Uncaught UI error:', error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  public render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-12 text-text-primary">
        <Card padding="lg" className="w-full max-w-md space-y-5 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-danger-soft text-danger">
            <AlertTriangle className="h-7 w-7" strokeWidth={1.75} aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-headline-md text-text-primary">Đã xảy ra sự cố hiển thị</h1>
            <p className="text-sm leading-relaxed text-text-secondary">
              Oruva vừa gặp một lỗi ngoài ý muốn trên giao diện. Dữ liệu thói quen của bạn vẫn được
              lưu an toàn.
            </p>
          </div>
          <div className="flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <Button variant="primary" size="md" onClick={this.handleReload}>
              <RotateCcw className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Tải lại trang</span>
            </Button>
            <Button variant="secondary" size="md" onClick={this.handleGoHome}>
              <Home className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
              <span>Về màn hình chính</span>
            </Button>
          </div>
        </Card>
      </div>
    );
  }
}
