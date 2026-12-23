import { CloudOff, CloudUpload, RefreshCw, WifiOff } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface OfflineSyncBadgeProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
  compact?: boolean;
}

export function OfflineSyncBadge({
  isOnline,
  pendingCount,
  isSyncing,
  onSyncNow,
  compact = false,
}: OfflineSyncBadgeProps) {
  if (isOnline && pendingCount === 0 && !isSyncing) {
    return null;
  }

  if (isSyncing) {
    return (
      <span
        role="status"
        aria-live="polite"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-soft px-2.5 py-1 text-xs font-semibold text-accent',
          compact && 'px-2 py-1 text-[11px]',
        )}
      >
        <RefreshCw className="h-3.5 w-3.5 animate-spin" strokeWidth={2} aria-hidden="true" />
        <span className="font-stat">
          {compact ? `Đồng bộ (${pendingCount})` : `Đang đồng bộ (${pendingCount})...`}
        </span>
      </span>
    );
  }

  if (pendingCount > 0) {
    if (isOnline) {
      return (
        <button
          type="button"
          onClick={onSyncNow}
          title="Nhấn để đồng bộ ngay các thao tác đang chờ"
          className={cn(
            'inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/20 dark:text-amber-300',
            compact && 'px-2 py-1 text-[11px]',
          )}
        >
          <CloudUpload className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="font-stat">
            {compact ? `Chờ (${pendingCount})` : `Đang chờ đồng bộ (${pendingCount})`}
          </span>
        </button>
      );
    }

    return (
      <span
        role="status"
        aria-live="polite"
        title="Đang ngoại tuyến — thao tác của bạn đã được lưu an toàn và sẽ tự đồng bộ khi có mạng"
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-amber-500/35 bg-amber-500/12 px-2.5 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300',
          compact && 'px-2 py-1 text-[11px]',
        )}
      >
        <CloudOff className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span className="font-stat">
          {compact ? `Chờ (${pendingCount})` : `Đang chờ đồng bộ (${pendingCount})`}
        </span>
      </span>
    );
  }

  return (
    <span
      role="status"
      aria-live="polite"
      title="Không có kết nối mạng — bạn vẫn có thể check-in bình thường, Oruva sẽ tự đồng bộ khi có mạng"
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-surface-muted px-2.5 py-1 text-xs font-medium text-text-secondary',
        compact && 'px-2 py-1 text-[11px]',
      )}
    >
      <WifiOff
        className="h-3.5 w-3.5 shrink-0 text-text-muted"
        strokeWidth={2}
        aria-hidden="true"
      />
      <span>Ngoại tuyến</span>
    </span>
  );
}
