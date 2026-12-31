import { useState } from 'react';
import { cn } from '../lib/utils';

interface BrandLogoProps {
  compact?: boolean;
  inverted?: boolean;
  className?: string;
}

export function BrandLogo({ compact = false, inverted = false, className }: BrandLogoProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className={cn('flex items-center gap-2.5 min-w-0', className)}>
      {!imgFailed ? (
        <img
          src="/logo.png"
          alt="Legendary One"
          onError={() => setImgFailed(true)}
          className={cn(
            'shrink-0 object-contain rounded-md bg-white/95 p-0.5 border border-black/10',
            compact ? 'h-8 w-8' : 'h-9 w-9'
          )}
        />
      ) : (
        <div
          className={cn(
            'shrink-0 flex items-center justify-center rounded-md font-editorial font-bold text-sm border',
            inverted
              ? 'bg-newsprint-100 text-ink-800 border-white/20'
              : 'bg-ink-700 text-newsprint-100 border-ink-800',
            compact ? 'h-8 w-8' : 'h-9 w-9'
          )}
          aria-hidden="true"
        >
          LO
        </div>
      )}
      {!compact && (
        <div className="min-w-0 leading-tight">
          <div
            className={cn(
              'font-editorial font-bold tracking-tight truncate text-[15px]',
              inverted ? 'text-newsprint-50' : 'text-[var(--text-primary)]'
            )}
          >
            LEO NewsCirculate
          </div>
          <div
            className={cn(
              'text-[10px] uppercase tracking-[0.12em] font-medium truncate',
              inverted ? 'text-ink-200' : 'text-[var(--text-muted)]'
            )}
          >
            Powered by Legendary One
          </div>
        </div>
      )}
    </div>
  );
}
