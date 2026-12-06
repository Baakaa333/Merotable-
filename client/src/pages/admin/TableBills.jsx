import { useCallback, useEffect, useState } from 'react';
import { History, LayoutGrid, Printer, ReceiptText, RotateCcw, XCircle } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge, TableTag } from '../../components/ui.jsx';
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
            ? {
                ...existing,
                ...table,
                orders: table.orders ?? existing.orders ?? [],
                billTotal: table.billTotal ?? existing.billTotal ?? 0,
                itemCount: table.itemCount ?? existing.itemCount ?? 0,
              }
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
      toast.success(`${confirmClear.tableNumber} marked paid and archived`);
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
    return <EmptyState icon={LayoutGrid} title="No tables yet" hint="Add tables in Tables & QR first." />;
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
      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        {/* Table selector */}
        <section className="space-y-2.5">
          <p className="text-[13px] font-medium text-[#6b6b6b]">Tables ({tables.length})</p>
          <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2 lg:grid-cols-1">
            {tables.map((t) => {
              const active = selected?._id === t._id;
              return (
                <button
                  key={t._id}
                  type="button"
                  onClick={() => setSelectedId(t._id)}
                  className={`flex items-center justify-between gap-2.5 rounded-xl border p-3 text-left transition-colors sm:gap-3 sm:p-3.5 ${
                    active
                      ? 'border-[#111111] bg-[#ffffff]'
                      : 'border-[#111111]/10 bg-[#ffffff] hover:border-[#111111]/20'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate text-sm font-medium text-[#111111]">{t.tableNumber}</p>
                    <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling' : undefined} />
                  </div>
                  <div className="shrink-0 text-right">
                    <p className={`font-mono text-sm font-medium tabular-nums ${(t.billTotal || 0) > 0 ? 'text-[#111111]' : 'text-[#6b6b6b]'}`}>
                      {formatMoney(t.billTotal || 0, currency)}
                    </p>
                    <p className="text-xs text-[#6b6b6b]">
                      {t.itemCount || 0} {(t.itemCount || 0) === 1 ? 'item' : 'items'}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected table bill */}
        <section className="card h-fit overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#111111]/[0.08] bg-[#fafafa] px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <TableTag number={selected.tableNumber} status={selected.status} />
                <StatusBadge status={selected.status} label={selected.status === 'calling' ? 'Calling staff' : undefined} />
              </div>
              <p className="text-xs text-[#6b6b6b]">{selected.capacity} seats · Live session bill</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-xs text-[#6b6b6b]">Table total</p>
              <p className="font-mono text-xl font-medium tabular-nums text-[#15803d] sm:text-2xl">
                {formatMoney(selected.billTotal || 0, currency)}
              </p>
            </div>
          </div>

          <div className="p-4 sm:p-5">
            {selectedOrders.length === 0 ? (
              <EmptyState icon={ReceiptText} title={`No orders on ${selected.tableNumber}`} hint="Orders placed at this table appear here with the live total." />
            ) : (
              <div id="print-card" className="space-y-5">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[460px] text-left text-sm">
                    <thead className="border-b border-[#111111]/10 text-xs font-medium text-[#6b6b6b]">
                      <tr>
                        <th className="pb-2.5 pr-4 font-medium">Item ({allItems.reduce((s, i) => s + i.quantity, 0)})</th>
                        <th className="px-3 pb-2.5 text-center font-medium">Qty</th>
                        <th className="px-3 pb-2.5 font-medium">Status</th>
                        <th className="px-3 pb-2.5 text-right font-medium">Amount</th>
                        <th className="pb-2.5 pl-3 text-right font-medium">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#111111]/[0.08]">
                      {allItems.map((it) => (
                        <tr key={`${it.orderId}-${it.itemIndex}`}>
                          <td className="py-3 pr-4 font-medium text-[#111111]">
                            {it.name}
                            {it.notes && <span className="block text-xs font-normal text-[#6b6b6b]">Note: {it.notes}</span>}
                          </td>
                          <td className="px-3 py-3 text-center font-mono text-xs tabular-nums text-[#525252]">{it.quantity}</td>
                          <td className="px-3 py-3"><StatusBadge status={it.status} /></td>
                          <td className="px-3 py-3 text-right font-mono text-xs font-medium tabular-nums text-[#111111]">
                            {formatMoney(it.price * it.quantity, currency)}
                          </td>
                          <td className="py-3 pl-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmCancelItem({
                                  orderId: it.orderId,
                                  itemIndex: it.itemIndex,
                                  name: it.name,
                                  tableNumber: selected.tableNumber,
                                })
                              }
                              className="btn-danger btn-sm"
                            >
                              <XCircle size={13} strokeWidth={1.5} /> Cancel
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="border-t border-[#111111]/10">
                      <tr>
                        <td colSpan={3} className="pt-3.5 text-sm font-medium text-[#111111]">Grand total</td>
                        <td className="px-3 pt-3.5 text-right font-mono text-base font-medium tabular-nums text-[#15803d]">
                          {formatMoney(selected.billTotal || 0, currency)}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <div className="flex flex-col gap-2 border-t border-[#111111]/[0.08] pt-4 sm:flex-row sm:flex-wrap sm:justify-end">
                  <button type="button" onClick={() => window.print()} className="btn-secondary w-full sm:w-auto">
                    <Printer size={15} strokeWidth={1.5} /> Print bill
                  </button>
                  <button type="button" onClick={() => setConfirmClear(selected)} className="btn-success w-full sm:w-auto">
                    <RotateCcw size={15} strokeWidth={1.5} /> Mark paid &amp; clear
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Cleared Table History */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="text-[15px] font-medium text-[#111111]">Cleared bill history</h2>
            <span className="badge bg-[#f5f5f5] text-[#525252]">{visibleHistory.length}</span>
          </div>
          <div className="flex gap-1 rounded-[10px] bg-[#f5f5f5] p-1 text-xs font-medium">
            <button
              type="button"
              onClick={() => setHistoryScope('selected')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                historyScope === 'selected' ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(17,17,19,0.06)]' : 'text-[#525252]'
              }`}
            >
              {selected.tableNumber}
            </button>
            <button
              type="button"
              onClick={() => setHistoryScope('all')}
              className={`rounded-lg px-3 py-1.5 transition-colors ${
                historyScope === 'all' ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(17,17,19,0.06)]' : 'text-[#525252]'
              }`}
            >
              All tables
            </button>
          </div>
        </div>

        {visibleHistory.length === 0 ? (
          <EmptyState
            icon={History}
            title="No cleared bill history"
            hint="When a table with orders is cleared, its itemized bill is archived here."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {visibleHistory.map((b) => (
              <article key={b._id} className="card flex flex-col p-4">
                <div className="flex items-start justify-between gap-2 border-b border-[#111111]/[0.08] pb-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-[#111111]">{b.tableNumber}</p>
                    <p className="text-xs text-[#6b6b6b]">
                      {new Date(b.clearedAt).toLocaleDateString()} · {formatTime(b.clearedAt)}
                      {b.clearedByName ? ` · ${b.clearedByName}` : ''}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-sm font-medium tabular-nums text-[#15803d]">
                    {formatMoney(b.totalAmount, currency)}
                  </p>
                </div>
                <ul className="mt-3 space-y-1.5 text-xs text-[#525252]">
                  {b.items.map((it, idx) => (
                    <li key={idx} className="flex justify-between gap-2">
                      <span className="truncate">
                        <span className="font-mono text-[#111111]">{it.quantity}×</span> {it.name}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums">{formatMoney(it.price * it.quantity, currency)}</span>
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
        title={`Cancel "${confirmCancelItem?.name || 'item'}"`}
        message={`This removes "${confirmCancelItem?.name}" from ${confirmCancelItem?.tableNumber}'s order and updates the bill across all screens.`}
        confirmLabel="Cancel item"
        busy={canceling}
        onConfirm={handleConfirmCancelItem}
        onCancel={() => setConfirmCancelItem(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmClear)}
        title={`Mark ${confirmClear?.tableNumber || 'table'} paid & clear`}
        message={`Total bill is ${formatMoney(confirmClear?.billTotal || 0, currency)}. Clearing ends the current guest session and resets the table.`}
        confirmLabel="Mark paid & clear"
        danger={false}
        busy={clearing}
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClear(null)}
      />
    </div>
  );
}
