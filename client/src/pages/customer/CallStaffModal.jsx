import { BellRing, Check, Droplets, LifeBuoy, Receipt, Utensils } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { CALL_LABELS } from '../../lib/format.js';

const OPTIONS = [
  { type: 'water', icon: Droplets, tint: 'bg-sky-50 text-sky-600' },
  { type: 'cutlery', icon: Utensils, tint: 'bg-amber-50 text-amber-600' },
  { type: 'bill', icon: Receipt, tint: 'bg-emerald-50 text-emerald-600' },
  { type: 'help', icon: LifeBuoy, tint: 'bg-rose-50 text-rose-600' },
];

export default function CallStaffModal({ open, onClose, calls, onCall, busyType }) {
  const openCall = (type) => calls.find((c) => c.type === type && c.status !== 'resolved');

  return (
    <Modal open={open} onClose={onClose} title="Call staff" variant="sheet" width="max-w-xl">
      <div className="p-5 safe-bottom">
        <p className="mb-4 text-sm text-stone-500">Tap what you need — a team member will come to your table.</p>
        <div className="grid grid-cols-2 gap-3">
          {OPTIONS.map(({ type, icon: Icon, tint }) => {
            const existing = openCall(type);
            return (
              <button
                key={type}
                onClick={() => onCall(type)}
                disabled={Boolean(existing) || busyType === type}
                className={`relative flex flex-col items-center gap-2 rounded-2xl border p-4 text-center transition active:scale-95 ${
                  existing ? 'border-emerald-200 bg-emerald-50' : 'border-stone-200 bg-white hover:border-amber-300'
                }`}
              >
                <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tint}`}>
                  <Icon size={24} />
                </span>
                <span className="text-sm font-bold text-stone-800">{CALL_LABELS[type]}</span>
                {existing && (
                  <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    {existing.status === 'claimed' ? <Check size={12} /> : <BellRing size={12} />}
                    {existing.status === 'claimed' ? 'Staff is on the way' : 'Request sent'}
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
