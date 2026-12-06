import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore } from '../store/toastStore.js';

const STYLES = {
  success: { iconCls: 'text-[#15803d]', Icon: CheckCircle2 },
  error: { iconCls: 'text-[#b91c1c]', Icon: AlertCircle },
  info: { iconCls: 'text-[#525252]', Icon: Info },
};

export default function Toaster() {
  const { toasts, dismiss } = useToastStore();
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-4 z-[100] flex flex-col items-center gap-2 px-4"
      aria-live="polite"
    >
      {toasts.map((t) => {
        const { iconCls, Icon } = STYLES[t.type] || STYLES.info;
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex w-full max-w-sm animate-pop items-center gap-2.5 rounded-xl border border-[#111111]/10 bg-[#ffffff]/95 px-4 py-3 text-sm text-[#111111] shadow-[0_8px_24px_rgba(31,27,22,0.08)] backdrop-blur-md"
          >
            <Icon size={16} strokeWidth={1.5} className={`shrink-0 ${iconCls}`} />
            <span className="flex-1 text-[13px] font-medium leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Dismiss"
              className="flex h-6 w-6 items-center justify-center rounded-md text-[#6b6b6b] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111]"
            >
              <X size={16} strokeWidth={1.5} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
