import { Check, ChefHat, Clock, ConciergeBell, ReceiptText, UtensilsCrossed } from 'lucide-react';
import { CALL_LABELS, formatMoney, formatTime, shortId } from '../../lib/format.js';
import { EmptyState } from '../../components/ui.jsx';

const STEPS = [
  { key: 'pending', label: 'Received', icon: Clock },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready', label: 'Ready', icon: Check },
  { key: 'served', label: 'Served', icon: UtensilsCrossed },
];

const HEADLINE = {
  pending: 'Order received — waiting for the kitchen',
  preparing: 'The kitchen is preparing your food',
  ready: 'Ready at the pass — a team member is bringing it over',
  served: 'Served at your table',
};

function Stepper({ status }) {
  const current = STEPS.findIndex((s) => s.key === status);
  return (
    <div className="flex items-center">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const isCurrent = i === current && status !== 'served';
        const Icon = step.icon;
        return (
          <div key={step.key} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border transition-colors sm:h-8 sm:w-8 ${
                  isCurrent
                    ? 'border-[#c1121f] bg-[#c1121f] text-white'
                    : done
                      ? 'border-[#15803d] bg-[#15803d] text-white'
                      : 'border-[#111111]/[0.12] bg-[#ffffff] text-[#6b6b6b]'
                }`}
              >
                <Icon size={14} strokeWidth={1.5} className="sm:h-4 sm:w-4" />
              </span>
              <span className={`whitespace-nowrap text-[11px] font-medium sm:text-xs ${done ? 'text-[#111111]' : 'text-[#6b6b6b]'}`}>
                {step.label}
              </span>
            </div>
            {i < STEPS.length - 1 && (
              <span
                className={`mx-1 mb-5 h-px flex-1 sm:mx-2 ${i < current ? 'bg-[#15803d]' : 'bg-[#111111]/[0.12]'}`}
                aria-hidden="true"
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function OrderTracker({ orders, calls, restaurant }) {
  const money = (n) => formatMoney(n, restaurant.currency);
  const total = orders.reduce((s, o) => s + o.totalAmount, 0);
  const sorted = [...orders].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  const activeCalls = calls.filter((c) => c.status !== 'resolved');
  const allItems = orders.flatMap((o) => o.items.map((it) => ({ ...it, status: o.status })));

  return (
    <div className="space-y-4 p-3 sm:p-4">
      {activeCalls.map((c) => (
        <div
          key={c._id}
          className={`flex items-center gap-3 rounded-2xl border px-3.5 py-3 sm:px-4 ${
            c.status === 'claimed'
              ? 'border-[#15803d]/20 bg-[#ebf7ef] text-[#15803d]'
              : 'border-[#a16207]/20 bg-[#fef6e4] text-[#a16207]'
          }`}
        >
          <ConciergeBell size={18} strokeWidth={1.5} className="shrink-0" />
          <div className="min-w-0 text-sm">
            <p className="font-medium">{CALL_LABELS[c.type]}</p>
            <p className="text-xs">
              {c.status === 'claimed'
                ? `Staff is on the way${c.claimedByName ? ` — ${c.claimedByName}` : ''}`
                : 'Request sent — waiting for a team member'}
            </p>
          </div>
        </div>
      ))}

      {sorted.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No orders yet" hint="Add items from the menu to start your table order." />
      ) : (
        sorted.map((order) => (
          <article key={order._id} className="card overflow-hidden">
            <div className="flex items-center justify-between gap-2 border-b border-[#111111]/[0.08] bg-[#fafafa] px-3.5 py-3 sm:px-4">
              <p className="font-mono text-xs font-medium text-[#111111]">Order #{shortId(order._id)}</p>
              <p className="shrink-0 font-mono text-xs tabular-nums text-[#6b6b6b]">{formatTime(order.createdAt)}</p>
            </div>
            <div className="space-y-4 p-3.5 sm:p-4">
              <Stepper status={order.status} />
              <p className={`text-center text-xs font-medium ${order.status === 'ready' ? 'text-[#15803d]' : 'text-[#525252]'}`}>
                {HEADLINE[order.status]}
              </p>
              <ul className="space-y-2 border-t border-[#111111]/[0.08] pt-3 text-sm">
                {order.items.map((it, idx) => (
                  <li key={idx} className="flex justify-between gap-3">
                    <span className="min-w-0 flex-1 break-words text-[#111111]">
                      <span className="font-mono text-xs text-[#525252]">{it.quantity}×</span>{' '}
                      <span className="font-medium">{it.name}</span>
                      {it.notes && <span className="mt-0.5 block text-xs text-[#6b6b6b]">Note: {it.notes}</span>}
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-[#525252]">
                      {money(it.price * it.quantity)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))
      )}

      {sorted.length > 0 && (
        <section className="card p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-medium text-[#111111]">Table bill</h3>
          <ul className="mb-3 space-y-2 border-b border-[#111111]/[0.08] pb-3 text-sm">
            {allItems.map((it, idx) => (
              <li key={idx} className="flex justify-between gap-3">
                <span className="min-w-0 flex-1 break-words text-[#111111]">
                  <span className="font-mono text-xs text-[#525252]">{it.quantity}×</span> {it.name}
                  {it.status === 'served' && (
                    <span className="ml-2 inline-block rounded-full bg-[#f5f5f5] px-2 py-0.5 text-xs font-medium text-[#525252]">
                      Served
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-[#111111]">
                  {money(it.price * it.quantity)}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-medium text-[#525252]">Total</span>
            <span className="font-mono text-lg font-medium tabular-nums text-[#111111]">{money(total)}</span>
          </div>
          {restaurant.paymentQrUrl && (
            <div className="mt-5 flex flex-col items-center border-t border-[#111111]/[0.08] pt-5">
              <p className="mb-2 text-xs font-medium text-[#525252]">Scan to pay</p>
              <img
                src={restaurant.paymentQrUrl}
                alt="Payment QR"
                className="h-40 w-40 rounded-xl border border-[#111111]/10 bg-[#ffffff] object-contain p-2 sm:h-44 sm:w-44"
              />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
