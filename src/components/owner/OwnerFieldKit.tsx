import { Check, Eye, Loader2, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';

interface SectionHeaderProps {
  title: string;
  description: string;
  saving?: boolean;
  saved?: boolean;
  dirty?: boolean;
  onSave?: () => void;
  onCancel?: () => void;
  onPreview?: () => void;
  saveLabel?: string;
}

export function OwnerSectionHeader({
  title,
  description,
  saving = false,
  saved = false,
  dirty = false,
  onSave,
  onCancel,
  onPreview,
  saveLabel = 'Save changes',
}: SectionHeaderProps) {
  return (
    <div className="flex flex-col gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h2 className="font-display text-2xl font-semibold tracking-tight text-white">{title}</h2>
        <p className="mt-1 text-sm text-neutral-400">{description}</p>
      </div>
      {(onSave || onCancel || onPreview) && (
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onPreview && (
            <button
              type="button"
              onClick={onPreview}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-neutral-200 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap"
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Preview</span>
            </button>
          )}
          {onCancel && dirty && (
            <button
              type="button"
              onClick={onCancel}
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-white/15 px-3.5 py-2 text-xs font-medium text-neutral-300 transition-colors hover:border-white/35 hover:text-white whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Cancel</span>
            </button>
          )}
          {onSave && (
            <button
              type="button"
              onClick={onSave}
              disabled={saving}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-black transition-all hover:bg-neutral-200 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
            >
              {saving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : saved ? (
                <Check className="h-3.5 w-3.5" />
              ) : null}
              <span>{saving ? 'Saving...' : saved ? 'Saved' : saveLabel}</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-neutral-300">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-neutral-500">{hint}</span>}
    </label>
  );
}

export const inputCls =
  'min-h-[42px] w-full rounded-xl border border-white/15 bg-black px-3.5 py-2 text-sm text-white placeholder:text-neutral-600 focus:border-white/50 focus:outline-none';

export const textareaCls =
  'w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder:text-neutral-600 focus:border-white/50 focus:outline-none';

export function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0A0A0A] px-4 py-3">
      <div className="min-w-0">
        <p className="text-sm font-medium text-white">{label}</p>
        {description && <p className="mt-0.5 text-xs text-neutral-500">{description}</p>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors ${
          checked ? 'border-white bg-white' : 'border-white/20 bg-black'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-black' : 'translate-x-1 bg-neutral-400'
          }`}
        />
      </button>
    </div>
  );
}
