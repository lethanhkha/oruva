import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { HelpCircle } from 'lucide-react';
import { cn } from '@/lib/cn';

export interface TooltipProps {
  content: string;
  children?: ReactNode;
  side?: 'top' | 'bottom';
  align?: 'center' | 'start' | 'end';
  ariaLabel?: string;
  className?: string;
}

const TOOLTIP_MAX_WIDTH = 256;
const VIEWPORT_PADDING = 12;

/**
 * Accessible Tooltip rendered via React Portal (position: fixed) so it is never
 * clipped by scroll containers or modals. Supports hover (Desktop) and tap/click (Mobile/Desktop).
 */
export function Tooltip({
  content,
  children,
  side = 'top',
  align = 'center',
  ariaLabel = 'Xem giải thích',
  className,
}: TooltipProps) {
  const [hoverOpen, setHoverOpen] = useState(false);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const open = hoverOpen || pinnedOpen;

  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const tooltipId = useId();
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);

  const updatePosition = useCallback(() => {
    const trigger = wrapperRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const tipWidth = tooltipRef.current?.offsetWidth || TOOLTIP_MAX_WIDTH;
    const tipHeight = tooltipRef.current?.offsetHeight || 68;
    const gap = 8;

    let resolvedSide = side;
    if (side === 'top' && rect.top - tipHeight - gap < VIEWPORT_PADDING) {
      resolvedSide = 'bottom';
    } else if (
      side === 'bottom' &&
      rect.bottom + tipHeight + gap > window.innerHeight - VIEWPORT_PADDING
    ) {
      resolvedSide = 'top';
    }

    const top =
      resolvedSide === 'top'
        ? Math.max(VIEWPORT_PADDING, rect.top - tipHeight - gap)
        : Math.min(window.innerHeight - tipHeight - VIEWPORT_PADDING, rect.bottom + gap);

    let left: number;
    if (align === 'start') {
      left = rect.left;
    } else if (align === 'end') {
      left = rect.right - tipWidth;
    } else {
      left = rect.left + rect.width / 2 - tipWidth / 2;
    }

    left = Math.max(
      VIEWPORT_PADDING,
      Math.min(left, window.innerWidth - tipWidth - VIEWPORT_PADDING),
    );

    setCoords({ top, left });
  }, [side, align]);

  useLayoutEffect(() => {
    if (!open) {
      setCoords(null);
      return;
    }
    updatePosition();
  }, [open, updatePosition]);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (event: MouseEvent | TouchEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setPinnedOpen(false);
        setHoverOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPinnedOpen(false);
        setHoverOpen(false);
      }
    };
    const handleScrollOrResize = () => {
      updatePosition();
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
    };
  }, [open, updatePosition]);

  return (
    <span
      ref={wrapperRef}
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setHoverOpen(true)}
      onMouseLeave={() => setHoverOpen(false)}
    >
      {children ? (
        <span
          tabIndex={0}
          aria-describedby={open ? tooltipId : undefined}
          onClick={() => setPinnedOpen((prev) => !prev)}
          className="inline-flex items-center focus:outline-none"
        >
          {children}
        </span>
      ) : (
        <button
          type="button"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-describedby={open ? tooltipId : undefined}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setPinnedOpen((prev) => !prev);
          }}
          className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <HelpCircle className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
        </button>
      )}

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords ? `${coords.top}px` : '-9999px',
              left: coords ? `${coords.left}px` : '-9999px',
              maxWidth: `min(${TOOLTIP_MAX_WIDTH}px, calc(100vw - 24px))`,
              boxShadow: 'var(--shadow-elevated)',
              visibility: coords ? 'visible' : 'hidden',
            }}
            className="pointer-events-none z-[9999] rounded-xl border border-border-subtle bg-text-primary px-3 py-2 text-left text-xs leading-relaxed font-normal text-canvas"
          >
            {content}
          </span>,
          document.body,
        )}
    </span>
  );
}
