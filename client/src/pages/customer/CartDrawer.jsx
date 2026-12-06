import { Minus, Plus, ShoppingBag, StickyNote, Trash2, UtensilsCrossed } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { VegBadge } from '../../components/ui.jsx';
import { formatMoney } from '../../lib/format.js';

export default function CartDrawer({ open, onClose, lines, restaurant, cart, onPlace, placing, disabled, closedMessage }) {
  const total = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  const hasUnavailable = lines.some((l) => !l.item.isAvailable);
  const money = (n) => formatMoney(n, restaurant.currency);

  return (
    <Modal open={open} onClose={onClose} title="Confirm Your Order" variant="sheet" width="max-w-xl">
      {lines.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-stone-400">
          <ShoppingBag size={36} className="mb-3" />
          <p className="font-semibold">Your cart is empty</p>
        </div>
      ) : (
        <div className="flex flex-col">
          {closedMessage && (
            <div className="mx-5 mt-4 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              {closedMessage}
            </div>
          )}

          <ul className="divide-y divide-stone-100 px-5">
            {lines.map(({ item, quantity, notes }) => (
              <li key={item._id} className="py-4">
                <div className="flex items-start gap-3">
                  <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50 text-amber-500">
                    <UtensilsCrossed size={18} />
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        className="absolute inset-0 h-full w-full object-cover"
                        onError={(e) => (e.currentTarget.style.display = 'none')}
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <VegBadge isVeg={item.isVeg} />
                      <p className="truncate font-bold text-stone-900">{item.name}</p>
                    </div>
                    <p className="text-xs text-stone-500">{money(item.price)} each</p>
                    {!item.isAvailable && (
                      <p className="mt-1 text-xs font-bold text-red-600">Out of stock — remove to continue</p>
                    )}
                  </div>
                  <div className="flex flex-col items-end gap-1.5">
                    <p className="font-extrabold text-stone-900">{money(item.price * quantity)}</p>
                    <div className="flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50">
                      <button type="button" onClick={() => cart.decrement(item._id)} aria-label="Decrease" className="p-1.5 text-stone-600">
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center text-sm font-bold">{quantity}</span>
                      <button
                        type="button"
                        onClick={() => cart.add(item._id)}
                        disabled={!item.isAvailable}
                        aria-label="Increase"
                        className="p-1.5 text-stone-600 disabled:opacity-30"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                  <button type="button" onClick={() => cart.remove(item._id)} aria-label="Remove" className="mt-1 text-stone-300 hover:text-red-500">
                    <Trash2 size={16} />
                  </button>
                </div>

                <div className="relative mt-2.5">
                  <StickyNote size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
                  <input
                    value={notes}
                    onChange={(e) => cart.setNotes(item._id, e.target.value)}
                    placeholder="Special instruction (e.g. Less spicy, extra hot)"
                    maxLength={200}
                    className="input !py-2 pl-9 text-xs"
                  />
                </div>
              </li>
            ))}
          </ul>

          <div className="sticky bottom-0 border-t border-stone-200 bg-white px-5 pb-5 pt-4 safe-bottom">
            <div className="mb-4 flex items-center justify-between text-lg font-extrabold text-stone-900">
              <span>Total Amount</span>
              <span className="text-emerald-700">{money(total)}</span>
            </div>
            <button
              type="button"
              onClick={onPlace}
              disabled={placing || hasUnavailable || disabled}
              className="btn w-full rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 py-3.5 text-base font-extrabold text-white shadow-lg shadow-orange-500/30 hover:brightness-105 disabled:opacity-50"
            >
              {placing ? 'Sending to kitchen…' : 'Confirm your order'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
