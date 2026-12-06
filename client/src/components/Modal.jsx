import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, children, variant = 'center', width = 'max-w-lg' }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const panel = {
    center: `m-auto max-h-[90vh] w-[calc(100%-1.5rem)] sm:w-[calc(100%-2rem)] ${width} animate-pop overflow-hidden rounded-[20px]`,
    sheet: `mx-auto mt-auto max-h-[90vh] w-full ${width} animate-slide-up overflow-hidden rounded-t-[20px]`,
    drawer: 'ml-auto h-full w-full max-w-md animate-slide-left overflow-hidden',
  }[variant];

  return (
    <div
      className="fixed inset-0 z-50 flex animate-fade-in bg-[#111111]/40 backdrop-blur-[2px]"
      onMouseDown={onClose}
    >
      <div
        className={`${panel} flex flex-col border border-[#111111]/10 bg-[#ffffff] shadow-[0_16px_48px_rgba(31,27,22,0.16)]`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        {variant === 'sheet' && (
          <div className="flex justify-center pt-3">
            <span className="h-1 w-9 rounded-full bg-[#111111]/15" aria-hidden="true" />
          </div>
        )}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#111111]/[0.08] px-4 py-3.5 sm:px-5 sm:py-4">
          <h3 className="min-w-0 truncate text-base font-medium text-[#111111]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6b6b6b] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111]"
          >
            <X size={18} strokeWidth={1.5} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = true, busy = false, onConfirm, onCancel }) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} title={title} width="max-w-sm">
      <div className="space-y-5 p-5">
        <p className="text-sm leading-relaxed text-[#525252]">{message}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={danger ? 'btn bg-[#b91c1c] text-white hover:bg-[#991b1b]' : 'btn-primary'}
          >
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
