import { Check, ChefHat, Clock, ConciergeBell, ReceiptText, UtensilsCrossed } from 'lucide-react';
import { CALL_LABELS, formatMoney, formatTime, shortId } from '../../lib/format.js';
import { EmptyState } from '../../components/ui.jsx';

const STEPS = [
  { key: 'pending', label: 'Pending', icon: Clock },
  { key: 'preparing', label: 'Preparing', icon: ChefHat },
  { key: 'ready', label: 'Ready', icon: Check },
  { key: 'served', label: 'Served', icon: UtensilsCrossed },
];

const HEADLINE = {
  pending: 'Order received — waiting for the kitchen',
  preparing: 'The kitchen is preparing your food',
  ready: 'Ready! A waiter is bringing it to your table',
  served: 'Served — enjoy your meal!',
};

function Stepper({ status }) {
  const current = STEPS.findIndex((s) => s.key === status);
  return (
    <div className="flex items-center">
      {STEPS.map((step, i) => {
        const done = i <= current;
        const Icon = step.icon;
        return (
          <div key={step.key} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1">
              <span
                className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition ${
                  done
                    ? i === current && status !== 'served'
                      ? 'border-amber-500 bg-amber-500 text-white ring-4 ring-amber-100'
                      : 'border-emerald-500 bg-emerald-500 text-white'
                    : 'border-stone-200 bg-white text-stone-300'
                }`}
              >
                <Icon size={16} />
              </span>
              <span className={`text-[11px] font-semibold ${done ? 'text-stone-800' : 'text-stone-400'}`}>{step.label}</span>
            </div>
            {i < STEPS.length - 1 && (
              <span className={`mx-1 mb-5 h-0.5 flex-1 rounded ${i < current ? 'bg-emerald-500' : 'bg-stone-200'}`} />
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
  // Aggregate all ordered items across the entire table session (including served items).
  const allItems = orders.flatMap((o) => o.items.map((it) => ({ ...it, status: o.status })));

  return (
    <div className="space-y-4 p-4">
      {activeCalls.map((c) => (
        <div
          key={c._id}
          className={`flex items-center gap-3 rounded-2xl border px-4 py-3 ${
            c.status === 'claimed' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'
          }`}
        >
          <ConciergeBell size={20} className={c.status === 'pending' ? 'animate-ring' : ''} />
          <div className="text-sm">
            <p className="font-bold">{CALL_LABELS[c.type]}</p>
            <p>{c.status === 'claimed' ? `Staff is on the way${c.claimedByName ? ` — ${c.claimedByName}` : ''}` : 'Request sent — waiting for a team member'}</p>
          </div>
        </div>
      ))}

      {sorted.length === 0 ? (
        <EmptyState icon={ReceiptText} title="No orders yet" hint="Add something delicious from the menu." />
      ) : (
        sorted.map((order) => (
          <article key={order._id} className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-stone-100 bg-stone-50 px-4 py-2.5">
              <p className="text-sm font-bold text-stone-800">Order #{shortId(order._id)}</p>
              <p className="text-xs font-medium text-stone-500">{formatTime(order.createdAt)}</p>
            </div>
            <div className="space-y-4 p-4">
              <Stepper status={order.status} />
              <p className={`text-center text-sm font-semibold ${order.status === 'ready' ? 'text-emerald-600' : 'text-stone-600'}`}>
                {HEADLINE[order.status]}
              </p>
              <ul className="space-y-1.5 border-t border-dashed border-stone-200 pt-3 text-sm">
                {order.items.map((it, idx) => (
                  <li key={idx} className="flex justify-between gap-3">
                    <span className="text-stone-700">
                      <span className="font-bold">{it.quantity}×</span> {it.name}
                      {it.notes && <span className="block text-xs italic text-stone-400">“{it.notes}”</span>}
                    </span>
                    <span className="shrink-0 text-stone-500">{money(it.price * it.quantity)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))
      )}

      {sorted.length > 0 && (
        <section className="card p-4">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-stone-900">
            <ReceiptText size={18} className="text-amber-500" /> Table Bill (All Ordered Items)
          </h3>
          <ul className="mb-3 space-y-1.5 border-b border-dashed border-stone-200 pb-3 text-sm">
            {allItems.map((it, idx) => (
              <li key={idx} className="flex justify-between gap-3">
                <span className="text-stone-700">
                  <span className="font-bold">{it.quantity}×</span> {it.name}
                  {it.status === 'served' && (
                    <span className="ml-1.5 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">Served</span>
                  )}
                </span>
                <span className="shrink-0 font-medium text-stone-700">{money(it.price * it.quantity)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between text-lg font-extrabold text-stone-900">
            <span>Total Amount</span>
            <span>{money(total)}</span>
          </div>
          {restaurant.paymentQrUrl && (
            <div className="mt-4 flex flex-col items-center border-t border-dashed border-stone-200 pt-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Scan to pay</p>
              <img src={restaurant.paymentQrUrl} alt="Payment QR" className="h-44 w-44 rounded-xl border border-stone-200 object-contain" />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
