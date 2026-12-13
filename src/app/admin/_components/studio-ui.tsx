'use client';

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileEdit,
  Columns2,
  Plus,
  X,
  Loader2,
  Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { MarkdownRenderer } from '@/components/ui/MarkdownRenderer';

export const studioInputClass =
  'w-full rounded-lg bg-[#11131a] border border-white/[0.1] px-3.5 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-500 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]/70 focus-visible:border-[#5B8DEF]/60 disabled:opacity-50';

export const studioLabelClass =
  'block text-xs font-medium text-zinc-300 mb-1.5 tracking-tight';

export const studioMonoHintClass =
  'text-[11px] font-mono text-zinc-500';

export const studioPrimaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#5B8DEF] px-4 py-2 text-sm font-medium text-[#07070a] hover:bg-[#739ef2] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF] focus-visible:ring-offset-2 focus-visible:ring-offset-[#07070a] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export const studioSecondaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#11131a] border border-white/[0.1] px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-[#171a24] hover:border-white/[0.18] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]/70 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export const studioDangerBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-[#E26D69]/15 border border-[#E26D69]/35 px-4 py-2 text-sm font-medium text-[#EE9B98] hover:bg-[#E26D69]/25 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E26D69] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

export type BadgeTone =
  | 'success'
  | 'warning'
  | 'error'
  | 'info'
  | 'neutral'
  | 'mcp'
  | 'webhook'
  | 'manual'
  | 'cms'
  | 'notion'
  | 'local'
  | 'github';

const BADGE_STYLES: Record<BadgeTone, string> = {
  success: 'bg-[#3ECF8E]/12 text-[#74DFB0] border-[#3ECF8E]/30',
  warning: 'bg-[#D99B4E]/12 text-[#EBBF82] border-[#D99B4E]/30',
  error: 'bg-[#E26D69]/12 text-[#EE9B98] border-[#E26D69]/30',
  info: 'bg-[#5B8DEF]/12 text-[#8FB2F5] border-[#5B8DEF]/30',
  neutral: 'bg-white/[0.04] text-zinc-400 border-white/[0.1]',
  mcp: 'bg-[#9D7FEA]/14 text-[#C2B0F5] border-[#9D7FEA]/30',
  webhook: 'bg-[#3ECF8E]/14 text-[#74DFB0] border-[#3ECF8E]/30',
  manual: 'bg-[#D99B4E]/14 text-[#EBBF82] border-[#D99B4E]/30',
  cms: 'bg-[#5B8DEF]/14 text-[#8FB2F5] border-[#5B8DEF]/30',
  notion: 'bg-[#5B8DEF]/12 text-[#8FB2F5] border-[#5B8DEF]/28',
  local: 'bg-[#9D7FEA]/12 text-[#C2B0F5] border-[#9D7FEA]/28',
  github: 'bg-[#3ECF8E]/12 text-[#74DFB0] border-[#3ECF8E]/28',
};

export function StudioBadge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-mono leading-4 whitespace-nowrap',
        BADGE_STYLES[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function StudioPageHeader({
  telemetry,
  title,
  description,
  actions,
}: {
  telemetry: string;
  title: string;
  description: string;
  actions?: React.ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4 pb-6 border-b border-white/[0.08] sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0 space-y-1.5">
        <p className="text-[11px] font-mono text-[#7FA6C9] tracking-wide" translate="no">
          {telemetry}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50 text-balance">
          {title}
        </h1>
        <p className="text-sm text-zinc-400 max-w-2xl text-pretty">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5 shrink-0">{actions}</div>}
    </header>
  );
}

export function StudioBanner({
  message,
  onDismiss,
}: {
  message: { type: 'success' | 'error'; text: string } | null;
  onDismiss?: () => void;
}) {
  if (!message) return null;

  const isSuccess = message.type === 'success';
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex items-center justify-between gap-3 rounded-lg border px-4 py-3 text-sm',
        isSuccess
          ? 'bg-[#3ECF8E]/10 border-[#3ECF8E]/25 text-[#74DFB0]'
          : 'bg-[#E26D69]/10 border-[#E26D69]/25 text-[#EE9B98]'
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {isSuccess ? (
          <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
        )}
        <span className="break-words">{message.text}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss notification"
          className="p-1 rounded hover:bg-white/[0.08] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function StudioCard({
  title,
  telemetry,
  action,
  children,
  className,
}: {
  title?: string;
  telemetry?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        'rounded-xl bg-[#0c0d11] border border-white/[0.08] overflow-hidden',
        className
      )}
    >
      {(title || telemetry || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-white/[0.07]">
          <div className="flex items-center gap-3 min-w-0">
            {title && (
              <h2 className="text-sm font-semibold text-zinc-100 tracking-tight truncate">
                {title}
              </h2>
            )}
            {telemetry && (
              <span className="text-[11px] font-mono text-zinc-500 truncate" translate="no">
                {telemetry}
              </span>
            )}
          </div>
          {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
        </div>
      )}
      <div className="p-5">{children}</div>
    </section>
  );
}

export function StudioLoading({ label = 'Loading studio module…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-white/[0.08] bg-[#0c0d11] py-16 text-zinc-400"
    >
      <Loader2 className="w-5 h-5 animate-spin text-[#7FA6C9]" aria-hidden="true" />
      <p className="text-xs font-mono text-zinc-400">{label}</p>
    </div>
  );
}

export function StudioEmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-white/[0.12] bg-[#0c0d11]/60 px-6 py-12">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-white/[0.08] bg-[#11131a] text-zinc-400">
        {icon}
      </div>
      <h3 className="text-sm font-medium text-zinc-100">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-zinc-400">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StudioModal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overscroll-contain"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'w-full rounded-xl border border-white/[0.12] bg-[#0c0d11] shadow-2xl flex flex-col max-h-[90vh] overscroll-contain',
          maxWidth
        )}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/[0.08] px-6 py-4 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-zinc-100 tracking-tight truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-xs font-mono text-zinc-500 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/[0.08] hover:text-zinc-100 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Delete',
  isProcessing = false,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  isProcessing?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <StudioModal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <div className="space-y-5">
        <p className="text-sm text-zinc-300 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
          <button
            type="button"
            onClick={onCancel}
            disabled={isProcessing}
            className={studioSecondaryBtnClass}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isProcessing}
            className={studioDangerBtnClass}
          >
            {isProcessing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                Deleting…
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {confirmLabel}
              </>
            )}
          </button>
        </div>
      </div>
    </StudioModal>
  );
}

export function ChipInput({
  id,
  label,
  values,
  onChange,
  placeholder = 'Type item and press Enter…',
  hint,
}: {
  id: string;
  label: string;
  values: string[];
  onChange: (next: string[]) => void;
  placeholder?: string;
  hint?: string;
}) {
  const [draft, setDraft] = useState('');

  const commitDraft = () => {
    const parts = draft
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    if (parts.length === 0) return;

    const existing = new Set(values.map((v) => v.toLowerCase()));
    const additions = parts.filter((item) => {
      const lower = item.toLowerCase();
      if (existing.has(lower)) return false;
      existing.add(lower);
      return true;
    });

    if (additions.length > 0) {
      onChange([...values, ...additions]);
    }
    setDraft('');
  };

  return (
    <div>
      <label htmlFor={id} className={studioLabelClass}>
        {label}
      </label>
      <div className="flex gap-2">
        <input
          id={id}
          type="text"
          value={draft}
          autoComplete="off"
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              commitDraft();
            }
          }}
          placeholder={placeholder}
          className={studioInputClass}
        />
        <button
          type="button"
          onClick={commitDraft}
          disabled={!draft.trim()}
          className={cn(studioSecondaryBtnClass, 'px-3 shrink-0')}
          aria-label={`Add ${label}`}
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          Add
        </button>
      </div>
      {values.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {values.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.1] bg-[#141721] px-2.5 py-1 text-xs font-mono text-zinc-200"
            >
              <span>{item}</span>
              <button
                type="button"
                onClick={() => onChange(values.filter((v) => v !== item))}
                aria-label={`Remove ${item}`}
                className="text-zinc-500 hover:text-[#EE9B98] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#E26D69] rounded"
              >
                <X className="w-3 h-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}
      {hint && <p className={cn(studioMonoHintClass, 'mt-1.5')}>{hint}</p>}
    </div>
  );
}

export function MarkdownField({
  id,
  label,
  value,
  onChange,
  placeholder = '# Heading\n\nWrite Markdown content…',
  rows = 10,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  const [mode, setMode] = useState<'write' | 'split' | 'preview'>('write');

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className={cn(studioLabelClass, 'mb-0')}>
          {label}
        </label>
        <div
          role="group"
          aria-label="Markdown editor view mode"
          className="inline-flex rounded-lg border border-white/[0.08] bg-[#11131a] p-0.5"
        >
          {(
            [
              { key: 'write', label: 'Write', icon: FileEdit },
              { key: 'split', label: 'Split', icon: Columns2 },
              { key: 'preview', label: 'Preview', icon: Eye },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = mode === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setMode(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-mono transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5B8DEF]',
                  active
                    ? 'bg-white/[0.1] text-zinc-100'
                    : 'text-zinc-400 hover:text-zinc-200'
                )}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      <div
        className={cn(
          'grid gap-3',
          mode === 'split' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
        )}
      >
        {(mode === 'write' || mode === 'split') && (
          <textarea
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            rows={rows}
            placeholder={placeholder}
            className={cn(studioInputClass, 'font-mono text-xs leading-relaxed resize-y min-h-[180px]')}
          />
        )}
        {(mode === 'preview' || mode === 'split') && (
          <div className="rounded-lg border border-white/[0.08] bg-[#07070a] p-4 min-h-[180px] max-h-[420px] overflow-y-auto">
            {value.trim() ? (
              <MarkdownRenderer content={value} compact />
            ) : (
              <p className="text-xs font-mono text-zinc-500">
                Nothing to preview yet. Switch to Write or Split to author Markdown.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
