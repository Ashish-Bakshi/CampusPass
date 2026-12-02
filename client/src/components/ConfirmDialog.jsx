import { AlertTriangle, Loader2, ShieldAlert, X } from 'lucide-react';

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  onConfirm,
  onCancel,
}) {
  if (!open) return null;

  const variantConfig = {
    danger: {
      iconWrap: 'border border-red-200 bg-red-50 text-red-600',
      button: 'bg-red-600 hover:bg-red-700 text-white',
      Icon: ShieldAlert,
    },
    warning: {
      iconWrap: 'border border-amber-200 bg-amber-50 text-amber-700',
      button: 'bg-[#0F172A] hover:bg-[#1E293B] text-white',
      Icon: AlertTriangle,
    },
    default: {
      iconWrap: 'border border-[#E4E4E7] bg-[#F4F4F5] text-[#0F172A]',
      button: 'bg-[#0F172A] hover:bg-[#1E293B] text-white',
      Icon: AlertTriangle,
    },
  };

  const cfg = variantConfig[variant] || variantConfig.danger;
  const Icon = cfg.Icon;

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/35 p-4">
      <div className="w-full max-w-md rounded-lg border border-[#E4E4E7] bg-white p-6 animate-fadeIn">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md ${cfg.iconWrap}`}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-semibold tracking-tight text-[#18181B]">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#52525B]">{description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={loading}
            className="rounded-md p-1 text-[#52525B] hover:bg-[#F4F4F5] hover:text-[#18181B]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-6 flex items-center justify-end gap-2 border-t border-[#E4E4E7] pt-4">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="rounded-md border border-[#E4E4E7] bg-white px-4 py-2 text-sm font-medium text-[#18181B] hover:bg-[#F4F4F5]"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition-colors disabled:opacity-60 ${cfg.button}`}
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
