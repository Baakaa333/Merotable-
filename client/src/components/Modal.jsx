import { X } from 'lucide-react';

/**
 * Generic overlay.
 *  variant="center" - centered dialog (default)
 *  variant="sheet"  - bottom sheet (mobile friendly)
 *  variant="drawer" - right-hand slide-over
 */
export default function Modal({ open, onClose, title, children, variant = 'center', width = 'max-w-lg' }) {
  if (!open) return null;

  const panel = {
    center: `m-auto w-full ${width} animate-pop rounded-2xl`,
    sheet: `mt-auto w-full ${width} mx-auto max-h-[90vh] animate-slide-up rounded-t-3xl`,
    drawer: 'ml-auto h-full w-full max-w-md animate-slide-left',
  }[variant];

  return (
    <div className="fixed inset-0 z-50 flex animate-fade-in bg-stone-900/50 backdrop-blur-[2px]" onMouseDown={onClose}>
      <div
        className={`${panel} flex flex-col bg-white shadow-2xl`}
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <h3 className="text-lg font-bold text-stone-900">{title}</h3>
          <button onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100">
            <X size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

/** In-app confirmation modal (avoids window.confirm which can be blocked in embedded webviews). */
export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = true, busy = false, onConfirm, onCancel }) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} title={title} width="max-w-sm">
      <div className="space-y-5 p-5">
        <p className="text-sm leading-relaxed text-stone-600">{message}</p>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={busy}
            className={danger ? 'btn bg-red-600 text-white shadow-sm hover:bg-red-700' : 'btn-primary'}
          >
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
