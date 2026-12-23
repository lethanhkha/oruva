import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui';

export function PwaUpdateBanner() {
  const [waitingRegistration, setWaitingRegistration] = useState<ServiceWorkerRegistration | null>(
    null,
  );
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    const handleSwUpdate = (event: Event) => {
      const customEvent = event as CustomEvent<{ registration?: ServiceWorkerRegistration }>;
      if (customEvent.detail?.registration) {
        setWaitingRegistration(customEvent.detail.registration);
      }
    };

    window.addEventListener('oruva:sw-update', handleSwUpdate);
    return () => {
      window.removeEventListener('oruva:sw-update', handleSwUpdate);
    };
  }, []);

  if (!waitingRegistration) return null;

  const handleApplyUpdate = () => {
    setUpdating(true);
    let reloaded = false;
    const onControllerChange = () => {
      if (reloaded) return;
      reloaded = true;
      window.location.reload();
    };

    navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange, {
      once: true,
    });
    waitingRegistration.waiting?.postMessage({ type: 'SKIP_WAITING' });

    window.setTimeout(() => {
      if (!reloaded) {
        reloaded = true;
        window.location.reload();
      }
    }, 1500);
  };

  return (
    <div
      role="status"
      className="fixed right-4 bottom-20 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-accent/30 bg-surface px-4 py-3 shadow-lg sm:bottom-5"
    >
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-text-primary">Đã có phiên bản Oruva mới</p>
        <p className="mt-0.5 text-[11px] text-text-secondary">
          Tải lại nhanh để áp dụng các cải tiến mới nhất.
        </p>
      </div>
      <Button
        variant="primary"
        size="sm"
        onClick={handleApplyUpdate}
        loading={updating}
        className="shrink-0"
      >
        <RefreshCw className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        <span>Cập nhật</span>
      </Button>
    </div>
  );
}
