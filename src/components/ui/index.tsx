import React, { useEffect } from 'react';
import { X, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../lib/utils';

/* Button */
export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      'bg-ink-700 text-newsprint-50 hover:bg-ink-600 border border-ink-800 dark:bg-ink-500 dark:hover:bg-ink-400',
    secondary:
      'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-strong)] hover:bg-[var(--bg-subtle)]',
    outline:
      'bg-transparent text-ink-700 border border-ink-300 hover:bg-ink-50 dark:text-ink-100 dark:border-ink-400 dark:hover:bg-ink-800/40',
    ghost:
      'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] border border-transparent',
    danger:
      'bg-press-600 text-white hover:bg-press-700 border border-press-700',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs gap-1.5 rounded-md',
    md: 'px-3.5 py-2 text-sm gap-2 rounded-md',
    lg: 'px-4 py-2.5 text-sm gap-2 rounded-lg',
  };
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-500 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

/* Card */
export function Card({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('surface-card rounded-lg shadow-[0_1px_2px_rgba(22,42,69,0.04)]', className)}
      {...props}
    >
      {children}
    </div>
  );
}

/* Badge */
export type BadgeTone = 'neutral' | 'ink' | 'green' | 'amber' | 'red' | 'slate';

export function Badge({
  tone = 'neutral',
  className,
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: React.ReactNode;
}) {
  const tones: Record<BadgeTone, string> = {
    neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-hairline)]',
    ink: 'bg-ink-50 text-ink-700 border-ink-200 dark:bg-ink-800/70 dark:text-ink-100 dark:border-ink-600',
    green: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    amber: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800',
    red: 'bg-press-50 text-press-700 border-press-200 dark:bg-press-900/40 dark:text-red-300 dark:border-press-700',
    slate: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold rounded border whitespace-nowrap',
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  const s = status.toLowerCase();
  if (['active', 'approved', 'paid', 'reconciled', 'simulated sent'].includes(s)) return 'green';
  if (['scheduled', 'allocated', 'picked up', 'posted', 'copied', 'info'].includes(s)) return 'ink';
  if (['expiring soon', 'pending review', 'partially paid', 'paused', 'on leave', 'reopened', 'draft'].includes(s))
    return 'amber';
  if (['shortage', 'flagged', 'overdue', 'expired', 'suspended', 'voided', 'cancelled'].includes(s)) return 'red';
  return 'slate';
}

/* Input, Select, Textarea, Field */
export function Field({
  label,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={cn('block space-y-1', className)}>
      <span className="block text-xs font-semibold text-[var(--text-secondary)]">
        {label}
        {required && <span className="text-press-600 ml-0.5">*</span>}
      </span>
      {children}
      {error && <span className="block text-[11px] text-press-600 font-medium">{error}</span>}
      {!error && hint && <span className="block text-[11px] text-[var(--text-muted)]">{hint}</span>}
    </label>
  );
}

const inputBase =
  'w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-ink-500/40 focus:border-ink-500 disabled:opacity-60';

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(inputBase, className)} {...props} />;
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(inputBase, className)} {...props} />;
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(inputBase, 'min-h-[82px]', className)} {...props} />;
}

/* PageHeader */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3 pb-4 border-b border-[var(--border-hairline)]">
      <div className="min-w-0">
        {eyebrow && (
          <div className="text-[11px] uppercase tracking-[0.14em] font-semibold text-press-600 dark:text-red-400 mb-0.5">
            {eyebrow}
          </div>
        )}
        <h1 className="font-editorial text-2xl sm:text-[26px] font-bold tracking-tight text-[var(--text-primary)] leading-tight">
          {title}
        </h1>
        {description && (
          <p className="text-sm text-[var(--text-secondary)] mt-1 max-w-2xl">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

/* StatCard */
export function StatCard({
  label,
  value,
  sublabel,
  icon: Icon,
  accent = 'ink',
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: 'ink' | 'red' | 'green' | 'amber';
  onClick?: () => void;
}) {
  const accentBar = {
    ink: 'border-t-ink-700',
    red: 'border-t-press-600',
    green: 'border-t-emerald-600',
    amber: 'border-t-amber-500',
  }[accent];
  const iconTone = {
    ink: 'bg-ink-50 text-ink-700 dark:bg-ink-800 dark:text-ink-200',
    red: 'bg-press-50 text-press-600 dark:bg-press-900/40 dark:text-red-300',
    green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    amber: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  }[accent];

  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'surface-card rounded-lg border-t-[3px] p-4 text-left w-full transition-all',
        accentBar,
        onClick && 'hover:border-[var(--border-strong)] hover:shadow-sm cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ink-500'
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] uppercase tracking-[0.08em] font-semibold text-[var(--text-muted)] truncate">
            {label}
          </div>
          <div className="mt-1.5 text-2xl font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {value}
          </div>
          {sublabel && (
            <div className="mt-1 text-xs text-[var(--text-secondary)] truncate">{sublabel}</div>
          )}
        </div>
        <div className={cn('p-2 rounded-md shrink-0', iconTone)}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
    </Tag>
  );
}

/* Modal */
export function Modal({
  open,
  onClose,
  title,
  subtitle,
  size = 'md',
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const maxW = {
    sm: 'max-w-md',
    md: 'max-w-xl',
    lg: 'max-w-3xl',
    xl: 'max-w-5xl',
  }[size];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink-900/55 backdrop-blur-[1px] no-print"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={cn('surface-card rounded-xl w-full shadow-2xl flex flex-col max-h-[90vh]', maxW)}>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-hairline)]">
          <div>
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)]">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] cursor-pointer"
            aria-label="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 rounded-b-xl flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* SlideOver */
export function SlideOver({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-ink-900/45 no-print"
      role="dialog"
      aria-modal="true"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="surface-card h-full w-full max-w-xl flex flex-col shadow-2xl border-l border-[var(--border-strong)]">
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50">
          <div className="min-w-0">
            <h2 className="font-editorial text-lg font-bold text-[var(--text-primary)] truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[var(--text-secondary)] mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] cursor-pointer"
            aria-label="Close detail panel"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto flex-1 space-y-5">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]/50 flex items-center justify-end gap-2">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

/* EmptyState */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="h-11 w-11 rounded-full bg-[var(--bg-subtle)] border border-[var(--border-hairline)] flex items-center justify-center text-[var(--text-muted)] mb-3">
        <Icon className="h-5 w-5" />
      </div>
      <h3 className="text-sm font-semibold text-[var(--text-primary)]">{title}</h3>
      <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/* ToastStack */
export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; title: string; description?: string; variant: 'success' | 'error' | 'warning' | 'info' }[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-full max-w-xs no-print">
      {toasts.map((t) => {
        const Icon =
          t.variant === 'success'
            ? CheckCircle2
            : t.variant === 'error' || t.variant === 'warning'
            ? AlertTriangle
            : Info;
        const border =
          t.variant === 'success'
            ? 'border-l-emerald-600'
            : t.variant === 'error'
            ? 'border-l-press-600'
            : t.variant === 'warning'
            ? 'border-l-amber-500'
            : 'border-l-ink-600';
        return (
          <div
            key={t.id}
            className={cn(
              'surface-card rounded-lg border-l-4 p-3 shadow-lg flex items-start gap-2.5',
              border
            )}
            role="status"
          >
            <Icon className="h-4 w-4 shrink-0 mt-0.5 text-[var(--text-secondary)]" />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-[var(--text-primary)]">{t.title}</div>
              {t.description && (
                <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t.description}</div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
