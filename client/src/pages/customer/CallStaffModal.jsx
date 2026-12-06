import { BellRing, Check, Droplets, LifeBuoy, Receipt, Utensils } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { CALL_LABELS } from '../../lib/format.js';

const OPTIONS = [
  { type: 'water', icon: Droplets },
  { type: 'cutlery', icon: Utensils },
  { type: 'bill', icon: Receipt },
  { type: 'help', icon: LifeBuoy },
];

export default function CallStaffModal({ open, onClose, calls, onCall, busyType }) {
  const openCall = (type) => calls.find((c) => c.type === type && c.status !== 'resolved');

  return (
    <Modal open={open} onClose={onClose} title="Call staff" variant="sheet" width="max-w-xl">
      <div className="safe-bottom p-5">
        <p className="mb-4 text-sm text-[#525252]">Select what you need and a team member will come to your table.</p>
        <div className="grid grid-cols-2 gap-3">
          {OPTIONS.map(({ type, icon: Icon }) => {
            const existing = openCall(type);
            return (
              <button
                key={type}
                type="button"
                onClick={() => onCall(type)}
                disabled={Boolean(existing) || busyType === type}
                className={`flex h-28 flex-col items-center justify-center gap-2 rounded-2xl border p-4 text-center transition-colors active:scale-[0.98] ${
                  existing
                    ? 'border-[#15803d]/25 bg-[#ebf7ef]'
                    : 'border-[#111111]/10 bg-[#ffffff] hover:border-[#c1121f]/40 hover:bg-[#fafafa]'
                }`}
              >
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-[10px] ${
                    existing ? 'bg-[#ffffff] text-[#15803d]' : 'bg-[#f5f5f5] text-[#111111]'
                  }`}
                >
                  <Icon size={18} strokeWidth={1.5} />
                </span>
                <span className="text-sm font-medium text-[#111111]">{CALL_LABELS[type]}</span>
                {existing && (
                  <span className="flex items-center gap-1 text-xs font-medium text-[#15803d]">
                    {existing.status === 'claimed' ? <Check size={14} strokeWidth={1.5} /> : <BellRing size={14} strokeWidth={1.5} />}
                    {existing.status === 'claimed' ? 'On the way' : 'Sent'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
