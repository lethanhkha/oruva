import { useEffect, useState } from 'react';
import { Bell, BellOff, BellRing, Send } from 'lucide-react';
import { ApiError } from '@/api/http';
import {
  urlBase64ToUint8Array,
  usePushStatus,
  useSendTestPush,
  useSubscribePush,
  useUnsubscribePush,
} from '@/api/push';
import { Button, Card, Skeleton, Tooltip, useToast } from '@/components/ui';

function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function PushNotificationCard() {
  const { showToast } = useToast();
  const statusQuery = usePushStatus();
  const subscribeMutation = useSubscribePush();
  const unsubscribeMutation = useUnsubscribePush();
  const testPushMutation = useSendTestPush();

  const [browserSupported] = useState<boolean>(() => isWebPushSupported());
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification !== 'undefined' ? Notification.permission : 'default',
  );
  const [localEndpoint, setLocalEndpoint] = useState<string | null>(null);
  const [toggling, setToggling] = useState(false);

  useEffect(() => {
    if (!browserSupported) return;
    let mounted = true;
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (mounted) {
          setLocalEndpoint(sub?.endpoint ?? null);
        }
      })
      .catch(() => undefined);

    return () => {
      mounted = false;
    };
  }, [browserSupported]);

  const status = statusQuery.data;
  const isDeviceSubscribed = Boolean(
    localEndpoint && status?.endpoints.includes(localEndpoint),
  );

  const handleEnablePush = async () => {
    if (!browserSupported || !status?.configured || !status.vapidPublicKey) return;

    setToggling(true);
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);

      if (nextPermission !== 'granted') {
        showToast({
          tone: 'error',
          message:
            'Trình duyệt chưa cấp quyền thông báo. Vui lòng cho phép Thông báo trong cài đặt trang web.',
        });
        return;
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(status.vapidPublicKey),
        });
      }

      const json = subscription.toJSON();
      if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
        throw new Error('Trình duyệt không trả về đầy đủ khóa Web Push.');
      }

      await subscribeMutation.mutateAsync({
        endpoint: json.endpoint,
        keys: {
          p256dh: json.keys.p256dh,
          auth: json.keys.auth,
        },
      });

      setLocalEndpoint(json.endpoint);
      showToast({
        tone: 'success',
        message: 'Đã bật thông báo nhắc nhở trên thiết bị này.',
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : error instanceof Error
            ? error.message
            : 'Không thể bật thông báo đẩy lúc này.';
      showToast({ tone: 'error', message: msg });
    } finally {
      setToggling(false);
    }
  };

  const handleDisablePush = async () => {
    setToggling(true);
    try {
      let endpointToRemove = localEndpoint ?? undefined;
      if (browserSupported) {
        const registration = await navigator.serviceWorker.ready;
        const existing = await registration.pushManager.getSubscription();
        if (existing) {
          endpointToRemove = existing.endpoint;
          await existing.unsubscribe();
        }
      }

      await unsubscribeMutation.mutateAsync(endpointToRemove);
      setLocalEndpoint(null);
      showToast({
        tone: 'success',
        message: 'Đã tắt thông báo đẩy trên thiết bị này.',
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể tắt thông báo đẩy. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    } finally {
      setToggling(false);
    }
  };

  const handleSendTest = async () => {
    try {
      const res = await testPushMutation.mutateAsync();
      if (res.sent > 0) {
        showToast({
          tone: 'success',
          message: `Đã gửi thông báo thử nghiệm tới ${res.sent} thiết bị.`,
        });
      } else {
        showToast({
          tone: 'error',
          message: 'Không gửi được thông báo thử nghiệm. Hãy thử bật lại thông báo.',
        });
      }
    } catch (error) {
      const msg =
        error instanceof ApiError ? error.message : 'Không thể gửi thông báo thử nghiệm.';
      showToast({ tone: 'error', message: msg });
    }
  };

  return (
    <Card padding="lg" className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {isDeviceSubscribed ? (
            <BellRing className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Bell className="h-5 w-5 text-accent" strokeWidth={1.75} aria-hidden="true" />
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-headline-md text-text-primary">Thông báo nhắc nhở</h2>
              <Tooltip
                align="start"
                ariaLabel="Giải thích Thông báo nhắc nhở"
                content="Oruva chỉ gửi nhắc nhở đúng giờ đã đặt theo múi giờ của bạn cho những thói quen có lịch hôm nay và chưa hoàn thành."
              />
            </div>
            <p className="text-xs text-text-secondary">
              Nhận thông báo đẩy đúng giờ ngay cả khi bạn đã đóng tab trình duyệt.
            </p>
          </div>
        </div>

        {status && (
          <span
            className={
              isDeviceSubscribed
                ? 'shrink-0 rounded-full bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent'
                : 'shrink-0 rounded-full bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-muted'
            }
          >
            {isDeviceSubscribed ? 'Đang bật' : 'Đang tắt'}
          </span>
        )}
      </div>

      {statusQuery.isPending && !status ? (
        <Skeleton className="h-12 w-full rounded-xl" />
      ) : !browserSupported ? (
        <p className="rounded-xl bg-surface-muted/70 px-3.5 py-3 text-xs text-text-secondary">
          Trình duyệt hiện tại không hỗ trợ Web Push Notification. Trên iOS, hãy thêm Oruva vào màn
          hình chính (PWA) để nhận thông báo đẩy.
        </p>
      ) : status && !status.configured ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-700 dark:text-amber-300">
          Máy chủ chưa cấu hình khóa <code>VAPID_PUBLIC_KEY</code> /{' '}
          <code>VAPID_PRIVATE_KEY</code>. Bổ sung cặp khóa VAPID vào tệp môi trường để kích hoạt
          thông báo đẩy.
        </p>
      ) : (
        <div className="space-y-3">
          {permission === 'denied' && (
            <p className="rounded-xl border border-danger/30 bg-danger-soft px-3.5 py-2.5 text-xs text-danger">
              Bạn đã chặn quyền Thông báo cho trang này. Hãy mở cài đặt trình duyệt (biểu tượng ổ
              khóa trên thanh địa chỉ) và chuyển Thông báo sang Cho phép.
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-subtle bg-surface-muted/40 px-3.5 py-3">
            <div className="text-xs text-text-secondary">
              {isDeviceSubscribed ? (
                <span>
                  Thiết bị này đã sẵn sàng nhận nhắc nhở (tổng{' '}
                  <strong className="font-stat font-semibold text-text-primary">
                    {status?.subscribedCount ?? 1}
                  </strong>{' '}
                  thiết bị đang bật). Đặt giờ nhắc trong phần tạo/sửa từng thói quen.
                </span>
              ) : (
                <span>
                  Bật thông báo đẩy trên thiết bị này rồi đặt giờ nhắc cho từng thói quen bạn muốn
                  nhớ đúng giờ.
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isDeviceSubscribed && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  loading={testPushMutation.isPending}
                  onClick={() => void handleSendTest()}
                >
                  <Send className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Gửi thử</span>
                </Button>
              )}

              {isDeviceSubscribed ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  loading={toggling || unsubscribeMutation.isPending}
                  onClick={() => void handleDisablePush()}
                  className="text-text-secondary hover:bg-danger-soft hover:text-danger"
                >
                  <BellOff className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Tắt thông báo</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  loading={toggling || subscribeMutation.isPending}
                  disabled={permission === 'denied'}
                  onClick={() => void handleEnablePush()}
                >
                  <Bell className="h-3.5 w-3.5" strokeWidth={1.75} aria-hidden="true" />
                  <span>Bật thông báo đẩy</span>
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
