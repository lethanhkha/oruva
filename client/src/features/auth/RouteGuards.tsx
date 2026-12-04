import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthUser } from '@/api/auth';
import { Skeleton } from '@/components/ui';

function AuthLoadingScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4">
      <div className="w-full max-w-md space-y-4">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-24 w-full" rounded="2xl" />
        <Skeleton className="h-24 w-full" rounded="2xl" />
      </div>
    </div>
  );
}

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useAuthUser();

  if (isPending) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function GuestRoute({ children }: { children: ReactNode }) {
  const { data: user, isPending } = useAuthUser();

  if (isPending) {
    return <AuthLoadingScreen />;
  }

  if (user) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
