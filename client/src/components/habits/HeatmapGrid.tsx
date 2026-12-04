import { useMemo, useState } from 'react';
import type { HeatmapLevel } from '@oruva/shared';
import { cn } from '@/lib/cn';

export interface HeatmapCellItem {
  date: string; // YYYY-MM-DD
  level: HeatmapLevel;
  tooltipTitle: string;
  tooltipDetail: string;
}

export interface HeatmapGridProps {
  cells: HeatmapCellItem[];
  compact?: boolean;
  showMonthLabels?: boolean;
  showLegend?: boolean;
  ariaLabel?: string;
}

const HEATMAP_LEVEL_VARS: Record<HeatmapLevel, string> = {
  0: 'var(--heatmap-0)',
  1: 'var(--heatmap-1)',
  2: 'var(--heatmap-2)',
  3: 'var(--heatmap-3)',
  4: 'var(--heatmap-4)',
};

const WEEKDAY_ROW_LABELS = ['T2', '', 'T4', '', 'T6', '', 'CN'] as const;

function getMonthShortLabel(dateStr: string): string {
  const month = Number(dateStr.split('-')[1]);
  return `Th${month}`;
}

export function HeatmapGrid({
  cells,
  compact = false,
  showMonthLabels = !compact,
  showLegend = true,
  ariaLabel = 'Bản đồ nhiệt lịch sử check-in',
}: HeatmapGridProps) {
  const [activeCell, setActiveCell] = useState<HeatmapCellItem | null>(null);

  // Group flat Monday-aligned cells into 7-row week columns
  const weeks = useMemo(() => {
    const cols: Array<Array<HeatmapCellItem | null>> = [];
    for (let i = 0; i < cells.length; i += 7) {
      const slice: Array<HeatmapCellItem | null> = cells.slice(i, i + 7);
      while (slice.length < 7) {
        slice.push(null);
      }
      cols.push(slice);
    }
    return cols;
  }, [cells]);

  const monthMarkers = useMemo(() => {
    if (!showMonthLabels) return [];
    const markers: Array<{ colIndex: number; label: string }> = [];
    let lastMonth = '';
    weeks.forEach((col, colIndex) => {
      const firstValid = col.find((c) => c !== null);
      if (!firstValid) return;
      const monthKey = firstValid.date.slice(0, 7);
      if (monthKey !== lastMonth) {
        // Avoid overlapping adjacent labels
        const prev = markers[markers.length - 1];
        if (!prev || colIndex - prev.colIndex >= 3) {
          markers.push({ colIndex, label: getMonthShortLabel(firstValid.date) });
        }
        lastMonth = monthKey;
      }
    });
    return markers;
  }, [weeks, showMonthLabels]);

  const cellSizeClass = compact ? 'h-3.5 w-3.5 rounded-[4px]' : 'h-3.5 w-3.5 sm:h-4 sm:w-4 rounded-[4px]';
  const gapClass = compact ? 'gap-1' : 'gap-1 sm:gap-1.5';

  return (
    <div className="space-y-3" aria-label={ariaLabel}>
      {/* Interactive detail bar (accessible on both hover & mobile tap) */}
      <div
        aria-live="polite"
        className="flex min-h-[28px] items-center justify-between gap-2 rounded-lg bg-surface-muted px-3 py-1 text-xs"
      >
        {activeCell ? (
          <>
            <span className="font-stat font-semibold text-text-primary">
              {activeCell.tooltipTitle}
            </span>
            <span className="truncate text-text-secondary">{activeCell.tooltipDetail}</span>
          </>
        ) : (
          <span className="text-text-muted">
            Chạm hoặc di chuột vào từng ô ngày để xem chi tiết
          </span>
        )}
      </div>

      {/* Scrollable grid */}
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1.5">
          {/* Month labels row */}
          {showMonthLabels && (
            <div className="flex items-center pl-7">
              <div className={cn('relative flex', gapClass)}>
                {weeks.map((_, colIdx) => {
                  const marker = monthMarkers.find((m) => m.colIndex === colIdx);
                  return (
                    <div
                      key={colIdx}
                      className={cn(
                        'shrink-0 text-[11px] font-medium text-text-muted',
                        compact ? 'w-3.5' : 'w-3.5 sm:w-4',
                      )}
                    >
                      {marker ? (
                        <span className="whitespace-nowrap">{marker.label}</span>
                      ) : (
                        <span aria-hidden="true">&nbsp;</span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2">
            {/* Weekday labels (T2, T4, T6, CN) */}
            {!compact && (
              <div className={cn('flex flex-col', gapClass)} aria-hidden="true">
                {WEEKDAY_ROW_LABELS.map((label, idx) => (
                  <span
                    key={idx}
                    className="flex h-3.5 w-5 items-center text-[10px] font-medium text-text-muted sm:h-4"
                  >
                    {label}
                  </span>
                ))}
              </div>
            )}

            {/* Week columns */}
            <div
              className={cn('flex', gapClass)}
              onMouseLeave={() => setActiveCell(null)}
            >
              {weeks.map((weekCol, colIdx) => (
                <div key={colIdx} className={cn('flex flex-col', gapClass)}>
                  {weekCol.map((cell, rowIdx) => {
                    if (!cell) {
                      return (
                        <span
                          key={`empty-${colIdx}-${rowIdx}`}
                          className={cn(cellSizeClass, 'opacity-0')}
                          aria-hidden="true"
                        />
                      );
                    }

                    const isSelected = activeCell?.date === cell.date;
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        onMouseEnter={() => setActiveCell(cell)}
                        onFocus={() => setActiveCell(cell)}
                        onClick={() => setActiveCell(cell)}
                        aria-label={`${cell.tooltipTitle}: ${cell.tooltipDetail}`}
                        style={{ backgroundColor: HEATMAP_LEVEL_VARS[cell.level] }}
                        className={cn(
                          cellSizeClass,
                          'cursor-pointer transition-transform duration-100 focus:outline-none',
                          isSelected && 'scale-115 ring-2 ring-accent ring-offset-1 ring-offset-surface',
                        )}
                      />
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 5-level legend */}
      {showLegend && (
        <div className="flex items-center justify-end gap-1.5 text-[11px] text-text-muted">
          <span>Ít</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              style={{ backgroundColor: HEATMAP_LEVEL_VARS[lvl] }}
              className="h-3 w-3 rounded-[3px] border border-border-subtle/40"
              aria-hidden="true"
            />
          ))}
          <span>Nhiều</span>
        </div>
      )}
    </div>
  );
}
