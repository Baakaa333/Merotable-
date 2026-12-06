import { useCallback, useEffect, useState } from 'react';
import { History, LayoutGrid, Printer, ReceiptText, RotateCcw, XCircle } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import { formatMoney, formatTime, removeById, upsertById } from '../../lib/format.js';

export default function TableBills() {
  const token = useAuthStore((s) => s.token);
  const restaurant = useAuthStore((s) => s.restaurant);
  const currency = restaurant?.currency || 'NPR';

  const [tables, setTables] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyScope, setHistoryScope] = useState('selected'); // 'selected' | 'all'
  const [selectedId, setSelectedId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [confirmClear, setConfirmClear] = useState(null);
  const [confirmCancelItem, setConfirmCancelItem] = useState(null);
  const [canceling, setCanceling] = useState(false);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(async () => {
    try {
      const [tRes, hRes] = await Promise.all([api.get('/tables'), api.get('/admin/bill-history')]);
      setTables(tRes.data.tables);
      setHistory(hRes.data.history || []);
      setSelectedId((cur) => (cur && tRes.data.tables.some((t) => t._id === cur) ? cur : tRes.data.tables[0]?._id || null));
    } catch (err) {
      toast.error(errMsg(err, 'Could not load table bills'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const applyOrderToTable = (order) =>
    setTables((prev) =>
      prev.map((t) => {
        if (String(t._id) !== String(order.tableId) || t.activeSessionId !== order.sessionId) return t;
        const orders = upsertById(t.orders || [], order);
        const billTotal = Math.round(orders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
        const itemCount = orders.reduce((s, o) => s + o.items.reduce((q, it) => q + it.quantity, 0), 0);
        return { ...t, orders, billTotal, itemCount };
      })
    );

  const removeOrderFromTables = (orderId) =>
    setTables((prev) =>
      prev.map((t) => {
        if (!(t.orders || []).some((o) => String(o._id) === String(orderId))) return t;
        const orders = removeById(t.orders || [], orderId);
        const billTotal = Math.round(orders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
        const itemCount = orders.reduce((s, o) => s + o.items.reduce((q, it) => q + it.quantity, 0), 0);
        return { ...t, orders, billTotal, itemCount };
      })
    );

  useSocket({
    token,
    onConnect: load,
    events: {
      'order:new': ({ order }) => applyOrderToTable(order),
      'order:ready': ({ order }) => applyOrderToTable(order),
      'order:updated': ({ order }) => applyOrderToTable(order),
      'order:deleted': ({ orderId }) => removeOrderFromTables(orderId),
      'table:updated': ({ table }) =>
        setTables((prev) => {
          const existing = prev.find((t) => String(t._id) === String(table._id));
          const sameSession = existing && existing.activeSessionId === table.activeSessionId;
          const merged = sameSession
            ? { ...existing, ...table, orders: table.orders ?? existing.orders ?? [], billTotal: table.billTotal ?? existing.billTotal ?? 0, itemCount: table.itemCount ?? existing.itemCount ?? 0 }
            : { ...table, orders: table.orders ?? [], billTotal: table.billTotal ?? 0, itemCount: table.itemCount ?? 0 };
          return upsertById(prev, merged);
        }),
      'table:deleted': ({ tableId }) => setTables((prev) => removeById(prev, tableId)),
      'bill:archived': ({ bill }) =>
        setHistory((prev) => (prev.some((b) => b._id === bill._id) ? prev : [bill, ...prev])),
    },
  });

  const handleConfirmClear = async () => {
    if (!confirmClear) return;
    setClearing(true);
    try {
      const { data } = await api.post(`/tables/${confirmClear._id}/clear`);
      setTables((prev) => upsertById(prev, data.table));
      if (data.history) {
        setHistory((prev) => (prev.some((b) => b._id === data.history._id) ? prev : [data.history, ...prev]));
      }
      setConfirmClear(null);
      toast.success(`${confirmClear.tableNumber} marked paid, saved to history & reset`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setClearing(false);
    }
  };

  const handleConfirmCancelItem = async () => {
    if (!confirmCancelItem) return;
    setCanceling(true);
    try {
      const { orderId, itemIndex, name, tableNumber } = confirmCancelItem;
      const { data } = await api.delete(`/orders/${orderId}/items/${itemIndex}`);
      if (data.deleted) removeOrderFromTables(orderId);
      else if (data.order) applyOrderToTable(data.order);
      setConfirmCancelItem(null);
      toast.success(`Canceled ${name} from ${tableNumber}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setCanceling(false);
    }
  };

  if (loading) return <Spinner />;
  if (tables.length === 0) {
    return <EmptyState icon={LayoutGrid} title="No tables yet" hint="Add tables in the Tables & QR tab first." />;
  }

  const selected = tables.find((t) => t._id === selectedId) || tables[0];
  const selectedOrders = selected?.orders || [];
  const allItems = selectedOrders.flatMap((o) =>
    o.items.map((it, itemIndex) => ({ ...it, orderId: o._id, itemIndex, status: o.status }))
  );
  const visibleHistory =
    historyScope === 'all' ? history : history.filter((h) => String(h.tableId) === String(selected._id));

  return (
    <div className="space-y-8">
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      {/* Left column: Different Tables selector */}
      <section className="space-y-2.5">
        <h2 className="text-xs font-bold uppercase tracking-wider text-stone-500">Select a table ({tables.length})</h2>
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-1">
          {tables.map((t) => {
            const active = selected?._id === t._id;
            return (
              <button
                key={t._id}
                type="button"
                onClick={() => setSelectedId(t._id)}
                className={`flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-left transition ${
                  active
                    ? 'border-amber-500 bg-amber-50/70 shadow-sm'
                    : 'border-stone-200 bg-white hover:border-amber-300'
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate text-base font-extrabold text-stone-900">{t.tableNumber}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling' : t.status} />
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className={`text-base font-extrabold ${(t.billTotal || 0) > 0 ? 'text-emerald-700' : 'text-stone-400'}`}>
                    {formatMoney(t.billTotal || 0, currency)}
                  </p>
                  <p className="text-[11px] font-semibold text-stone-400">
                    {t.itemCount || 0} {(t.itemCount || 0) === 1 ? 'item' : 'items'}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Right column: Selected table's full order listing & bill */}
      <section className="card h-fit overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 bg-stone-50 px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-extrabold text-stone-900">{selected.tableNumber}</h2>
              <StatusBadge status={selected.status} label={selected.status === 'calling' ? 'Calling staff' : selected.status} />
            </div>
            <p className="mt-0.5 text-xs text-stone-500">{selected.capacity} seats · Live session bill</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">Table Total</p>
            <p className="text-2xl font-extrabold text-emerald-700">{formatMoney(selected.billTotal || 0, currency)}</p>
          </div>
        </div>

        <div className="p-6">
          {selectedOrders.length === 0 ? (
            <EmptyState icon={ReceiptText} title={`No orders on ${selected.tableNumber}`} hint="Orders placed at this table will appear here with the live total." />
          ) : (
            <div id="print-card" className="space-y-5">
              {/* Itemized Bill Summary */}
              <div>
                <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-stone-400">
                  All Ordered Items ({allItems.reduce((s, i) => s + i.quantity, 0)})
                </h3>
                <div className="overflow-hidden rounded-2xl border border-stone-200">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-stone-100 bg-stone-50 text-xs uppercase text-stone-500">
                      <tr>
                        <th className="px-4 py-2.5">Item</th>
                        <th className="px-4 py-2.5 text-center">Qty</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {allItems.map((it) => (
                        <tr key={`${it.orderId}-${it.itemIndex}`}>
                          <td className="px-4 py-2.5 font-semibold text-stone-800">
                            {it.name}
                            {it.notes && <span className="block text-xs font-normal italic text-stone-400">“{it.notes}”</span>}
                          </td>
                          <td className="px-4 py-2.5 text-center font-bold text-stone-700">{it.quantity}</td>
                          <td className="px-4 py-2.5"><StatusBadge status={it.status} /></td>
                          <td className="px-4 py-2.5 text-right font-bold text-stone-900">{formatMoney(it.price * it.quantity, currency)}</td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setConfirmCancelItem({ orderId: it.orderId, itemIndex: it.itemIndex, name: it.name, tableNumber: selected.tableNumber })}
                              className="btn-danger !px-2.5 !py-1 text-xs"
                            >
                              <XCircle size={13} /> Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t-2 border-stone-200 bg-emerald-50/70">
                      <tr>
                        <td colSpan={4} className="px-4 py-3 text-base font-extrabold text-emerald-950">Grand Total</td>
                        <td className="px-4 py-3 text-right text-lg font-extrabold text-emerald-700">
                          {formatMoney(selected.billTotal || 0, currency)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap justify-end gap-2.5 border-t border-stone-100 pt-4">
                <button type="button" onClick={() => window.print()} className="btn-secondary">
                  <Printer size={16} /> Print bill
                </button>
                <button type="button" onClick={() => setConfirmClear(selected)} className="btn-success">
                  <RotateCcw size={16} /> Mark Paid &amp; Clear Table
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
      </div>

      {/* Saved Cleared Table Bill History */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
            <History size={18} className="text-amber-500" /> Cleared Table History
            <span className="badge bg-stone-200 text-stone-700">{visibleHistory.length}</span>
          </h2>
          <div className="flex gap-1 rounded-xl bg-stone-200/70 p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setHistoryScope('selected')}
              className={`rounded-lg px-3 py-1.5 transition ${historyScope === 'selected' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}
            >
              {selected.tableNumber}
            </button>
            <button
              type="button"
              onClick={() => setHistoryScope('all')}
              className={`rounded-lg px-3 py-1.5 transition ${historyScope === 'all' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'}`}
            >
              All Tables
            </button>
          </div>
        </div>

        {visibleHistory.length === 0 ? (
          <EmptyState
            icon={History}
            title="No cleared bill history yet"
            hint="Whenever a table with orders is cleared, its full itemized bill and total are saved here automatically."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleHistory.map((b) => (
              <article key={b._id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2 border-b border-stone-100 pb-3">
                  <div>
                    <p className="font-extrabold text-stone-900">{b.tableNumber}</p>
                    <p className="text-[11px] text-stone-500">
                      Cleared {new Date(b.clearedAt).toLocaleDateString()} at {formatTime(b.clearedAt)}
                      {b.clearedByName ? ` · by ${b.clearedByName}` : ''}
                    </p>
                  </div>
                  <p className="text-base font-extrabold text-emerald-700">{formatMoney(b.totalAmount, currency)}</p>
                </div>
                <ul className="mt-3 space-y-1 text-xs text-stone-600">
                  {b.items.map((it, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span className="truncate">
                        <span className="font-bold text-stone-800">{it.quantity}×</span> {it.name}
                      </span>
                      <span className="shrink-0 font-semibold">{formatMoney(it.price * it.quantity, currency)}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmCancelItem)}
        title={`Cancel "${confirmCancelItem?.name || 'item'}"?`}
        message={`This removes "${confirmCancelItem?.name}" from ${confirmCancelItem?.tableNumber}'s order and updates the bill across Customer, Kitchen, Staff, and Admin.`}
        confirmLabel="Cancel item"
        busy={canceling}
        onConfirm={handleConfirmCancelItem}
        onCancel={() => setConfirmCancelItem(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmClear)}
        title={`Mark ${confirmClear?.tableNumber || 'table'} paid & clear?`}
        message={`Total bill is ${formatMoney(confirmClear?.billTotal || 0, currency)}. Clearing ends the current guest session and resets the table to Available.`}
        confirmLabel="Mark Paid & Clear"
        danger={false}
        busy={clearing}
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClear(null)}
      />
    </div>
  );
}
