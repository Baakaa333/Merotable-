import { Minus, Plus, ShoppingBag, Trash2, UtensilsCrossed } from 'lucide-react';
import Modal from '../../components/Modal.jsx';
import { VegBadge } from '../../components/ui.jsx';
import { formatMoney } from '../../lib/format.js';

export default function CartDrawer({ open, onClose, lines, restaurant, cart, onPlace, placing, disabled, closedMessage }) {
  const total = lines.reduce((s, l) => s + l.item.price * l.quantity, 0);
  const hasUnavailable = lines.some((l) => !l.item.isAvailable);
  const money = (n) => formatMoney(n, restaurant.currency);

  return (
    <Modal open={open} onClose={onClose} title="Confirm order" variant="sheet" width="max-w-xl">
      {lines.length === 0 ? (
        <div className="flex flex-col items-center px-6 py-14 text-[#6b6b6b]">
          <ShoppingBag size={24} strokeWidth={1.5} className="mb-3 text-[#6b6b6b]" />
          <p className="text-sm font-medium text-[#111111]">Your cart is empty</p>
        </div>
      ) : (
        <div className="flex flex-col">
          {closedMessage && (
            <div className="mx-4 mt-4 rounded-xl border border-[#a16207]/20 bg-[#fef6e4] px-3.5 py-3 text-xs font-medium text-[#a16207] sm:mx-5 sm:px-4">
              {closedMessage}
            </div>
          )}

          <ul className="divide-y divide-[#111111]/[0.08] px-4 sm:px-5">
            {lines.map(({ item, quantity, notes }) => (
              <li key={item._id} className="py-3.5 sm:py-4">
                <div className="flex items-start gap-3">
                  <div className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-[10px] bg-[#f5f5f5] text-[#6b6b6b] sm:h-12 sm:w-12">
                    <UtensilsCrossed size={16} strokeWidth={1.5} />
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
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5 pt-0.5">
                        <VegBadge isVeg={item.isVeg} />
                        <p className="truncate text-sm font-medium text-[#111111]">{item.name}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => cart.remove(item._id)}
                        aria-label={`Remove ${item.name}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#6b6b6b] transition-colors hover:bg-[#f5f5f5] hover:text-[#b91c1c]"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    </div>

                    {!item.isAvailable && (
                      <p className="mt-1 text-xs font-medium text-[#b91c1c]">Out of stock — remove to continue</p>
                    )}

                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                      <p className="font-mono text-xs tabular-nums text-[#6b6b6b]">{money(item.price)} each</p>
                      <div className="flex items-center gap-2.5">
                        <p className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                          {money(item.price * quantity)}
                        </p>
                        <div className="flex items-center rounded-lg border border-[#111111]/10 bg-[#fafafa]">
                          <button
                            type="button"
                            onClick={() => cart.decrement(item._id)}
                            aria-label={`Decrease ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center text-[#525252] hover:text-[#111111]"
                          >
                            <Minus size={14} strokeWidth={1.5} />
                          </button>
                          <span className="w-6 text-center font-mono text-xs font-medium tabular-nums text-[#111111]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => cart.add(item._id)}
                            disabled={!item.isAvailable}
                            aria-label={`Increase ${item.name}`}
                            className="flex h-7 w-7 items-center justify-center text-[#525252] hover:text-[#111111] disabled:opacity-35"
                          >
                            <Plus size={14} strokeWidth={1.5} />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                <input
                  value={notes}
                  onChange={(e) => cart.setNotes(item._id, e.target.value)}
                  placeholder="Kitchen note (e.g. less spicy, no onions)"
                  maxLength={200}
                  className="input mt-3 h-9 text-xs"
                />
              </li>
            ))}
          </ul>

          <div className="safe-bottom sticky bottom-0 border-t border-[#111111]/[0.08] bg-[#ffffff] px-4 pb-5 pt-4 sm:px-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-medium text-[#525252]">Total</span>
              <span className="font-mono text-lg font-medium tabular-nums text-[#111111]">{money(total)}</span>
            </div>
            <button
              type="button"
              onClick={onPlace}
              disabled={placing || hasUnavailable || disabled}
              className="btn-primary h-12 w-full text-[15px]"
            >
              {placing ? 'Sending to kitchen…' : 'Send order to kitchen'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
