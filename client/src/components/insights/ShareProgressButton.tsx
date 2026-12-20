import { useState } from 'react';
import { Share2 } from 'lucide-react';
import { Button, useToast } from '@/components/ui';

export interface ShareProgressButtonProps {
  displayName: string;
  completionRate: number;
  bestStreak: number;
  totalCheckins: number;
  periodLabel: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function ShareProgressButton({
  displayName,
  completionRate,
  bestStreak,
  totalCheckins,
  periodLabel,
}: ShareProgressButtonProps) {
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);

  const handleExportCard = () => {
    setExporting(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1350;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Canvas unavailable');
      }

      // Deep Forest background gradient
      const bgGrad = ctx.createLinearGradient(0, 0, 1080, 1350);
      bgGrad.addColorStop(0, '#0F241D');
      bgGrad.addColorStop(1, '#1A3A2E');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1080, 1350);

      // Subtle emerald glow
      const glow = ctx.createRadialGradient(840, 220, 40, 840, 220, 420);
      glow.addColorStop(0, 'rgba(46, 158, 117, 0.28)');
      glow.addColorStop(1, 'rgba(46, 158, 117, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, 1080, 1350);

      // Brand header
      ctx.fillStyle = '#84DFBE';
      ctx.font = '600 30px sans-serif';
      ctx.fillText('ORUVA • NHỊP KỶ LUẬT MỖI NGÀY', 88, 128);

      // User name & period
      ctx.fillStyle = '#F6FAF8';
      ctx.font = '700 64px sans-serif';
      ctx.fillText(displayName || 'Chiến binh Oruva', 88, 232);

      ctx.fillStyle = '#A9C2B6';
      ctx.font = '500 32px sans-serif';
      ctx.fillText(`Tổng kết phong độ • ${periodLabel}`, 88, 290);

      // Hero completion card
      drawRoundedRect(ctx, 88, 368, 904, 340, 40);
      ctx.fillStyle = 'rgba(246, 250, 248, 0.08)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(132, 223, 190, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#A9C2B6';
      ctx.font = '600 28px sans-serif';
      ctx.fillText('TỶ LỆ HOÀN THÀNH', 144, 444);

      ctx.fillStyle = '#84DFBE';
      ctx.font = '700 148px sans-serif';
      ctx.fillText(`${completionRate}%`, 144, 608);

      // Two metric cards
      const metrics = [
        { label: 'CHUỖI TỐT NHẤT', value: `${bestStreak} ngày` },
        { label: 'TỔNG LƯỢT CHECK-IN', value: `${totalCheckins}` },
      ];
      metrics.forEach((item, index) => {
        const cardX = 88 + index * 468;
        drawRoundedRect(ctx, cardX, 756, 436, 260, 36);
        ctx.fillStyle = 'rgba(246, 250, 248, 0.07)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(246, 250, 248, 0.14)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#A9C2B6';
        ctx.font = '600 24px sans-serif';
        ctx.fillText(item.label, cardX + 44, 834);

        ctx.fillStyle = '#F6FAF8';
        ctx.font = '700 72px sans-serif';
        ctx.fillText(item.value, cardX + 44, 944);
      });

      // Footer
      ctx.fillStyle = '#739184';
      ctx.font = '500 28px sans-serif';
      ctx.fillText('oruva.lethanhkha.id.vn', 88, 1230);

      const url = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const dateStamp = new Date().toISOString().slice(0, 10);
      link.download = `oruva-progress-${dateStamp}.png`;
      link.href = url;
      link.click();

      showToast({
        tone: 'success',
        message: 'Đã tải thẻ thành tích PNG về máy của bạn.',
      });
    } catch {
      showToast({
        tone: 'error',
        message: 'Không thể tạo thẻ chia sẻ trên trình duyệt này.',
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <Button
      variant="secondary"
      size="sm"
      onClick={handleExportCard}
      loading={exporting}
    >
      <Share2 className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
      <span>Chia sẻ thành tích</span>
    </Button>
  );
}
