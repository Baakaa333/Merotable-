import { Minus, Plus, ShoppingBag, StickyNote, Trash2 } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { VegBadge } from '../../components/ui.jsx';
import { formatMoney } from '../../lib/format.js';

export default function CartDrawer({ open, onClose, lines, restaurant, cart, onPlace, placing, disabled }) {
  const subtotal = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  const tax = Math.round(subtotal * (restaurant.taxPercent / 100) * 100) / 100;
  const hasUnavailable = lines.some((l) => !l.item.isAvailable);
  const money = (n) => formatMoney(n, restaurant.currency);

  return (
    <Modal open={open} onClose={onClose} title="Your cart" variant="sheet" width="max-w-xl">
      {lines.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-stone-400">
          <ShoppingBag size={36} className="mb-3" />
          <p className="font-semibold">Your cart is empty</p>
        </div>
      ) : (
        <div className="flex flex-col">
          <ul className="divide-y divide-stone-100 px-5">
            {lines.map(({ item, quantity, notes }) => (
              <li key={item._id} className="py-4">
                <div className="flex items-start gap-3">
                  <VegBadge isVeg={item.isVeg} className="mt-1" />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-stone-900">{item.name}</p>
                    <p className="text-sm text-stone-500">{money(item.price)} each</p>
                    {!item.isAvailable && (
                      <p className="mt-1 text-xs font-bold text-red-600">Out of stock — please remove to continue</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <p className="font-bold text-stone-900">{money(item.price * quantity)}</p>
                    <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-white">
                      <button onClick={() => cart.decrement(item._id)} aria-label="Decrease" className="p-2 text-stone-600">
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                      <button
                        onClick={() => cart.add(item._id)}
                        disabled={!item.isAvailable}
                        aria-label="Increase"
                        className="p-2 text-stone-600 disabled:opacity-30"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                  <button onClick={() => cart.remove(item._id)} aria-label="Remove" className="mt-1 text-stone-300 hover:text-red-500">
                    <Trash2 size={16} />
                  </button>
                </div>
                <div className="relative mt-3">
                  <StickyNote size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    value={notes}
                    onChange={(e) => cart.setNotes(item._id, e.target.value)}
                    placeholder="Special note (e.g. Less spicy)"
                    maxLength={200}
                    className="input !py-2 pl-9 text-[13px]"
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="sticky bottom-0 border-t border-stone-100 bg-white px-5 pb-5 pt-4 safe-bottom">
            <dl className="mb-4 space-y-1 text-sm">
              <div className="flex justify-between text-stone-500">
                <dt>Subtotal</dt>
                <dd>{money(subtotal)}</dd>
              </div>
              {restaurant.taxPercent > 0 && (
                <div className="flex justify-between text-stone-500">
                  <dt>Tax ({restaurant.taxPercent}%)</dt>
                  <dd>{money(tax)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold text-stone-900">
                <dt>Total</dt>
                <dd>{money(subtotal + tax)}</dd>
              </div>
            </dl>
            <button onClick={onPlace} disabled={placing || hasUnavailable || disabled} className="btn-primary w-full py-3.5 text-base">
              {placing ? 'Sending to kitchen…' : 'Place order'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
