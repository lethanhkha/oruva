import { useRef, useState, type ChangeEvent } from 'react';
import { CheckCircle2, DatabaseBackup, FileJson, FileSpreadsheet, Upload } from 'lucide-react';
import type { StatsExportFormat, StatsImportPayload, StatsImportResponseDto } from '@oruva/shared';
import { ApiError } from '@/api/http';
import { downloadStatsExport, useImportStatsData } from '@/api/stats';
import { Button, Card, useToast } from '@/components/ui';

const MAX_IMPORT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export type DataPortabilityControlsProps = {
  variant: 'bar' | 'card';
};

function formatImportSummary(result: StatsImportResponseDto): string {
  const parts: string[] = [];
  if (result.importedHabits > 0) {
    parts.push(`${result.importedHabits} thói quen mới`);
  }
  if (result.mergedHabits > 0) {
    parts.push(`${result.mergedHabits} thói quen đã cập nhật`);
  }
  parts.push(`${result.importedLogs} lượt check-in`);
  if (result.skippedLogs > 0) {
    parts.push(`bỏ qua ${result.skippedLogs} bản ghi thiếu mã`);
  }
  return `Đã khôi phục: ${parts.join(', ')}.`;
}

export function DataPortabilityControls({ variant }: DataPortabilityControlsProps) {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exportingFormat, setExportingFormat] = useState<StatsExportFormat | null>(null);
  const [lastImportResult, setLastImportResult] = useState<StatsImportResponseDto | null>(null);
  const importMutation = useImportStatsData();

  const handleExport = async (format: StatsExportFormat) => {
    setExportingFormat(format);
    try {
      const { filename } = await downloadStatsExport(format);
      showToast({
        tone: 'success',
        message:
          format === 'csv'
            ? `Đã tải xuống ${filename} (chuẩn Excel UTF-8).`
            : `Đã tải xuống bản sao lưu ${filename}.`,
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể xuất dữ liệu lúc này. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    } finally {
      setExportingFormat(null);
    }
  };

  const handleSelectFile = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    if (file.size > MAX_IMPORT_FILE_BYTES) {
      showToast({
        tone: 'error',
        message: 'Tệp sao lưu vượt quá giới hạn 5 MB.',
      });
      return;
    }

    let parsed: unknown;
    try {
      const text = await file.text();
      parsed = JSON.parse(text);
    } catch {
      showToast({
        tone: 'error',
        message: 'Không đọc được tệp JSON. Vui lòng kiểm tra lại định dạng tệp.',
      });
      return;
    }

    try {
      const result = await importMutation.mutateAsync(parsed as StatsImportPayload);
      setLastImportResult(result);
      showToast({
        tone: 'success',
        message: formatImportSummary(result),
      });
    } catch (error) {
      const msg =
        error instanceof ApiError
          ? error.message
          : 'Không thể khôi phục dữ liệu từ tệp này. Vui lòng thử lại.';
      showToast({ tone: 'error', message: msg });
    }
  };

  const hiddenFileInput = (
    <input
      ref={fileInputRef}
      type="file"
      accept=".json,application/json"
      aria-label="Chọn tệp sao lưu JSON để khôi phục"
      onChange={(e) => void handleFileChange(e)}
      className="sr-only"
    />
  );

  if (variant === 'bar') {
    return (
      <div className="flex flex-col gap-2.5 rounded-2xl border border-border-subtle bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
        {hiddenFileInput}
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <DatabaseBackup className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text-primary">Xuất & Khôi phục dữ liệu</p>
            <p className="text-xs text-text-secondary">
              Tải bảng CSV mở bằng Excel hoặc sao lưu/khôi phục nguyên vẹn qua JSON
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={exportingFormat === 'csv'}
            disabled={exportingFormat !== null || importMutation.isPending}
            onClick={() => void handleExport('csv')}
          >
            <FileSpreadsheet
              className="h-4 w-4 text-accent"
              strokeWidth={1.75}
              aria-hidden="true"
            />
            <span>Tải CSV</span>
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            loading={exportingFormat === 'json'}
            disabled={exportingFormat !== null || importMutation.isPending}
            onClick={() => void handleExport('json')}
          >
            <FileJson className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
            <span>Tải JSON</span>
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            loading={importMutation.isPending}
            disabled={exportingFormat !== null}
            onClick={handleSelectFile}
          >
            <Upload className="h-4 w-4 text-text-secondary" strokeWidth={1.75} aria-hidden="true" />
            <span>Khôi phục JSON</span>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Card padding="lg" className="space-y-4">
      {hiddenFileInput}
      <div className="flex items-start gap-2.5">
        <DatabaseBackup
          className="mt-0.5 h-5 w-5 shrink-0 text-accent"
          strokeWidth={1.75}
          aria-hidden="true"
        />
        <div>
          <h2 className="text-headline-md text-text-primary">Sao lưu & Khôi phục dữ liệu</h2>
          <p className="mt-0.5 text-xs text-text-secondary">
            Xuất lịch sử check-in sang CSV (UTF-8 BOM chuẩn Microsoft Excel) hoặc sao lưu toàn bộ
            thói quen và lịch sử sang JSON để khôi phục bất kỳ lúc nào.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Button
          type="button"
          variant="secondary"
          size="md"
          loading={exportingFormat === 'csv'}
          disabled={exportingFormat !== null || importMutation.isPending}
          onClick={() => void handleExport('csv')}
          className="w-full"
        >
          <FileSpreadsheet className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>Tải CSV (Excel)</span>
        </Button>

        <Button
          type="button"
          variant="secondary"
          size="md"
          loading={exportingFormat === 'json'}
          disabled={exportingFormat !== null || importMutation.isPending}
          onClick={() => void handleExport('json')}
          className="w-full"
        >
          <FileJson className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
          <span>Sao lưu JSON</span>
        </Button>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="md"
        loading={importMutation.isPending}
        disabled={exportingFormat !== null}
        onClick={handleSelectFile}
        className="w-full border border-dashed border-border-subtle hover:border-accent"
      >
        <Upload className="h-4 w-4 text-accent" strokeWidth={1.75} aria-hidden="true" />
        <span>Khôi phục từ tệp JSON</span>
      </Button>

      {lastImportResult && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-accent/25 bg-accent-soft/60 px-3 py-2.5 text-xs text-text-primary"
        >
          <CheckCircle2
            className="mt-0.5 h-4 w-4 shrink-0 text-accent"
            strokeWidth={2}
            aria-hidden="true"
          />
          <span>{formatImportSummary(lastImportResult)}</span>
        </div>
      )}
    </Card>
  );
}
