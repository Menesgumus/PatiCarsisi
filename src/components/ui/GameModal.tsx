'use client';

import { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';

export function GameModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  maxWidthClass = 'max-w-lg',
  closeLabel = 'Kapat',
  hideCloseButton = false,
  containScroll = false,
}: {
  open: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidthClass?: string;
  closeLabel?: string;
  hideCloseButton?: boolean;
  containScroll?: boolean;
}) {
  useEffect(() => {
    if (!open || !onClose || hideCloseButton) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [hideCloseButton, onClose, open]);

  if (!open) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-end justify-center bg-[#3E3025]/55 p-0 backdrop-blur-[2px] sm:items-center sm:p-4',
        containScroll && 'overflow-hidden overscroll-contain',
      )}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={() => {
        if (onClose && !hideCloseButton) onClose();
      }}
    >
      <div
        className={cn(
          'card-parchment flex w-full flex-col overflow-hidden border-[#93683F] bg-[#FFFBF2] shadow-2xl',
          'max-h-[90dvh] rounded-t-3xl sm:max-h-[92dvh] sm:rounded-3xl',
          maxWidthClass,
        )}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#E3D1B4] bg-[#F7F0E3] px-4 py-3 sm:px-5 sm:py-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-[#3E3025] sm:text-xl">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-[#6E5B4B] sm:text-sm">{subtitle}</p>
            )}
          </div>
          {onClose && !hideCloseButton && (
            <button
              type="button"
              onClick={onClose}
              aria-label={closeLabel}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#D4BEA0] bg-[#FFFBF2] text-[#3E3025] hover:bg-[#EFE2CB] cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className={cn(
          'min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5 sm:py-3.5',
          containScroll && 'overscroll-contain',
        )}>
          {children}
        </div>

        {footer && (
          <div className="shrink-0 border-t border-[#E3D1B4] bg-[#F7F0E3] px-4 py-2.5 pb-safe sm:px-5 sm:py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
