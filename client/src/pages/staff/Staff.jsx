import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BellRing,
  Check,
  ChefHat,
  ConciergeBell,
  Hand,
  LayoutDashboard,
  LayoutGrid,
  LogOut,
  ReceiptText,
  RotateCcw,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
  XCircle,
} from 'lucide-react';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useNow } from '../../hooks/useNow.js';
import { toast } from '../../store/toastStore.js';
import { isSoundUnlocked, onSoundUnlock, playAlert, playChime, unlockAudio } from '../../lib/sound.js';
import { CALL_LABELS, formatElapsed, formatMoney, formatTime, minutesSince, removeById, shortId, upsertById } from '../../lib/format.js';

const TABLE_ACCENT = {
  available: { bar: 'bg-emerald-500', card: 'border-emerald-200/90 bg-white' },
  occupied: { bar: 'bg-amber-500', card: 'border-amber-200 bg-amber-50/40' },
  calling: { bar: 'bg-red-500 animate-pulse', card: 'border-red-300 bg-red-50/70 ring-2 ring-red-200' },
};

function CallCard({ call, now, me, onClaim, onResolve, busy }) {
  const mins = minutesSince(call.createdAt, now);
  const mine = String(call.claimedBy) === me.id;
  const canResolve = call.status === 'pending' || mine || me.role === 'admin';

  return (
    <div
      className={`rounded-2xl border bg-white p-4 shadow-sm transition ${
        call.status === 'claimed'
          ? 'border-emerald-200 bg-emerald-50/40'
          : mins >= 3
            ? 'border-red-300 ring-2 ring-red-100'
            : 'border-amber-200'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
              call.status === 'claimed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'
            }`}
          >
            <BellRing size={20} className={call.status === 'pending' ? 'animate-ring' : ''} />
          </span>
          <div>
            <p className="text-base font-extrabold text-stone-900">
              {call.tableNumber} · <span className="text-emerald-700">{CALL_LABELS[call.type]}</span>
            </p>
            <p className="text-xs font-medium text-stone-500">
              Waiting <span className="font-mono font-bold tabular-nums text-stone-700">{formatElapsed(call.createdAt, now)}</span>
              {call.status === 'claimed' && (
                <span className="ml-1.5 font-semibold text-emerald-700">
                  · {mine ? 'You are on it' : `${call.claimedByName || 'Waiter'} on the way`}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        {call.status === 'pending' && (
          <button type="button" onClick={() => onClaim(call)} disabled={busy} className="btn-primary flex-1 !py-2.5 text-xs">
            <Hand size={15} /> On My Way
          </button>
        )}
        {canResolve && (
          <button type="button" onClick={() => onResolve(call)} disabled={busy} className="btn-success flex-1 !py-2.5 text-xs">
            <Check size={15} /> Resolve
          </button>
        )}
      </div>
    </div>
  );
}

export default function Staff() {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const restaurant = useAuthStore((s) => s.restaurant);
  const logout = useAuthStore((s) => s.logout);

  const [calls, setCalls] = useState([]);
  const [ready, setReady] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [confirmClear, setConfirmClear] = useState(null);
  const [confirmCancelItem, setConfirmCancelItem] = useState(null);
  const [billTableId, setBillTableId] = useState(null);
  const [view, setView] = useState('all'); // 'all' | 'calls' | 'ready' | 'tables' | 'cancel'
  const [sound, setSound] = useState(isSoundUnlocked());
  const now = useNow(1000);

  const callsRef = useRef([]);
  const readyRef = useRef([]);
  callsRef.current = calls;
  readyRef.current = ready;

  useEffect(() => onSoundUnlock(setSound), []);

  const loadAll = useCallback(async () => {
    try {
      const [c, r, t] = await Promise.all([api.get('/calls'), api.get('/orders', { params: { scope: 'ready' } }), api.get('/tables')]);
      setCalls(c.data.calls);
      setReady(r.data.orders);
      setTables(t.data.tables);
    } catch (err) {
      toast.error(errMsg(err, 'Could not load floor dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applyCall = (call) =>
    setCalls((prev) => (call.status === 'resolved' ? removeById(prev, call._id) : upsertById(prev, call)));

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

  const { connected } = useSocket({
    token,
    onConnect: () => loadAll(),
    events: {
      'staff:call': ({ call }) => {
        if (callsRef.current.some((c) => c._id === call._id)) return;
        playAlert();
        toast.info(`${call.tableNumber}: ${CALL_LABELS[call.type]}`);
        applyCall(call);
      },
      'staff:call_updated': ({ call }) => applyCall(call),
      'order:new': ({ order }) => {
        playChime();
        const summary = order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
        toast.info(`New order — ${order.tableNumber}: ${summary}`);
        applyOrderToTable(order);
      },
      'order:ready': ({ order }) => {
        if (readyRef.current.some((o) => o._id === order._id)) return;
        playChime();
        toast.info(`${order.tableNumber}: order ready to serve`);
        setReady((prev) => upsertById(prev, order));
        applyOrderToTable(order);
      },
      'order:updated': ({ order }) => {
        if (order.status === 'served') setReady((prev) => removeById(prev, order._id));
        applyOrderToTable(order);
      },
      'order:deleted': ({ orderId }) => {
        setReady((prev) => removeById(prev, orderId));
        removeOrderFromTables(orderId);
      },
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
    },
  });

  const run = async (id, fn) => {
    setBusyId(id);
    try {
      await fn();
    } catch (err) {
      toast.error(errMsg(err));
      loadAll();
    } finally {
      setBusyId('');
    }
  };

  const claim = (call) => run(call._id, async () => applyCall((await api.patch(`/calls/${call._id}/claim`)).data.call));
  const resolve = (call) => run(call._id, async () => applyCall((await api.patch(`/calls/${call._id}/resolve`)).data.call));
  const serve = (order) =>
    run(order._id, async () => {
      const { data } = await api.patch(`/orders/${order._id}/status`, { status: 'served' });
      setReady((prev) => removeById(prev, order._id));
      applyOrderToTable(data.order);
      toast.success(`${order.tableNumber} marked served`);
    });
  const handleConfirmClear = () => {
    if (!confirmClear) return;
    const table = confirmClear;
    run(table._id, async () => {
      const { data } = await api.post(`/tables/${table._id}/clear`);
      setTables((prev) => upsertById(prev, data.table));
      setConfirmClear(null);
      if (billTableId === table._id) setBillTableId(null);
      toast.success(`${table.tableNumber} is ready for new guests`);
    });
  };

  const handleConfirmCancelItem = () => {
    if (!confirmCancelItem) return;
    const { orderId, itemIndex, name, tableNumber } = confirmCancelItem;
    run(`${orderId}-${itemIndex}`, async () => {
      const { data } = await api.delete(`/orders/${orderId}/items/${itemIndex}`);
      if (data.deleted) {
        setReady((prev) => removeById(prev, orderId));
        removeOrderFromTables(orderId);
      } else if (data.order) {
        applyOrderToTable(data.order);
      }
      setConfirmCancelItem(null);
      toast.success(`Canceled ${name} from ${tableNumber}`);
    });
  };

  const handleLogout = () => {
    logout();
    navigate('/login?role=staff');
  };

  const sortedCalls = [...calls].sort((a, b) =>
    a.status === b.status ? new Date(a.createdAt) - new Date(b.createdAt) : a.status === 'pending' ? -1 : 1
  );
  const pendingCalls = calls.filter((c) => c.status === 'pending').length;
  const occupiedCount = tables.filter((t) => t.status !== 'available').length;
  const availableCount = tables.length - occupiedCount;
  const currency = restaurant?.currency || 'NPR';
  const billTable = tables.find((t) => t._id === billTableId) || null;

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50/60 via-stone-50 to-stone-100">
      {/* Dedicated Staff Top Command Header — distinct emerald floor theme */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-emerald-900 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-white shadow">
              <ConciergeBell size={20} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-base font-extrabold tracking-tight sm:text-lg">{restaurant?.name || 'Floor Service'}</h1>
                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${connected ? 'bg-emerald-400/20 text-emerald-200' : 'bg-red-500/30 text-red-200'}`}>
                  {connected ? <Wifi size={12} /> : <WifiOff size={12} />}
                  {connected ? 'Live' : 'Offline'}
                </span>
              </div>
              <p className="text-xs text-emerald-200/80">Staff Floor · {user?.name}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {user?.role === 'admin' && (
              <>
                <Link to="/admin" className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">
                  <LayoutDashboard size={14} /> Admin
                </Link>
                <Link to="/kitchen" className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-white/20">
                  <ChefHat size={14} /> Kitchen
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={unlockAudio}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                sound ? 'bg-emerald-500/25 text-emerald-100' : 'bg-amber-400 text-stone-900'
              }`}
            >
              {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
              <span className="hidden sm:inline">{sound ? 'Sound on' : 'Enable sound'}</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500/80"
            >
              <LogOut size={14} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* Live KPI Summary Strip */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className={`rounded-2xl border p-4 shadow-sm ${pendingCalls > 0 ? 'border-red-300 bg-red-50' : 'border-stone-200 bg-white'}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Open Calls</p>
            <p className={`mt-1 text-2xl font-extrabold ${pendingCalls > 0 ? 'text-red-600' : 'text-stone-900'}`}>{calls.length}</p>
          </div>
          <div className={`rounded-2xl border p-4 shadow-sm ${ready.length > 0 ? 'border-emerald-300 bg-emerald-50' : 'border-stone-200 bg-white'}`}>
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Ready to Serve</p>
            <p className={`mt-1 text-2xl font-extrabold ${ready.length > 0 ? 'text-emerald-700' : 'text-stone-900'}`}>{ready.length}</p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Occupied Tables</p>
            <p className="mt-1 text-2xl font-extrabold text-amber-600">{occupiedCount}</p>
          </div>
          <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">Available Tables</p>
            <p className="mt-1 text-2xl font-extrabold text-emerald-600">{availableCount}</p>
          </div>
        </div>

        {/* Segmented Filter Pills */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          {[
            ['all', 'All Floor'],
            ['calls', `Calls (${calls.length})`],
            ['ready', `Ready (${ready.length})`],
            ['tables', `Tables (${tables.length})`],
            ['cancel', 'Cancel Items'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`shrink-0 rounded-full px-4 py-2 text-xs font-bold transition ${
                view === key ? 'bg-emerald-700 text-white shadow-sm' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? (
          <Spinner />
        ) : (
          <div className="space-y-8">
            {(view === 'all' || view === 'calls' || view === 'ready') && (
              <div className={`grid gap-6 ${view === 'all' ? 'lg:grid-cols-2' : ''}`}>
                {(view === 'all' || view === 'calls') && (
                  <section>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
                      <BellRing size={18} className="text-red-500" /> Priority Guest Calls
                      {pendingCalls > 0 && <span className="badge bg-red-500 text-white">{pendingCalls} new</span>}
                    </h2>
                    <div className="space-y-3">
                      {sortedCalls.length === 0 ? (
                        <EmptyState icon={ConciergeBell} title="All tables happy" hint="New water, cutlery, and bill requests appear here with an alert." />
                      ) : (
                        sortedCalls.map((c) => (
                          <CallCard key={c._id} call={c} now={now} me={user} busy={busyId === c._id} onClaim={claim} onResolve={resolve} />
                        ))
                      )}
                    </div>
                  </section>
                )}

                {(view === 'all' || view === 'ready') && (
                  <section>
                    <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
                      <UtensilsCrossed size={18} className="text-emerald-600" /> Ready to Serve
                      {ready.length > 0 && <span className="badge bg-emerald-600 text-white">{ready.length}</span>}
                    </h2>
                    <div className="space-y-3">
                      {ready.length === 0 ? (
                        <EmptyState icon={UtensilsCrossed} title="Kitchen pass is clear" hint="Dishes marked ready by the kitchen appear here." />
                      ) : (
                        ready.map((o) => (
                          <div key={o._id} className="rounded-2xl border border-emerald-200 bg-white p-4 shadow-sm">
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <p className="text-base font-extrabold text-stone-900">
                                  {o.tableNumber} <span className="text-xs font-semibold text-stone-400">#{shortId(o._id)}</span>
                                </p>
                                <p className="mt-1 text-sm text-stone-600">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                                <p className="mt-1.5 text-xs font-semibold text-stone-400">
                                  Ready for <span className="font-mono tabular-nums text-emerald-700">{formatElapsed(o.updatedAt, now)}</span>
                                </p>
                              </div>
                              <button type="button" onClick={() => serve(o)} disabled={busyId === o._id} className="btn-success shrink-0 !px-4 !py-2.5 text-xs">
                                <Check size={15} /> Mark Served
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}

            {(view === 'cancel') && (
              <section className="space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                  <XCircle size={18} className="text-red-500" /> Cancel Ordered Items
                </h2>
                {tables.every((t) => !(t.orders || []).length) ? (
                  <EmptyState icon={XCircle} title="No active ordered items" hint="Ordered items from any table can be canceled here." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {tables
                      .filter((t) => (t.orders || []).length > 0)
                      .map((t) => (
                        <div key={t._id} className="card p-4">
                          <div className="mb-3 flex items-center justify-between border-b border-stone-100 pb-2">
                            <p className="font-extrabold text-stone-900">{t.tableNumber}</p>
                            <p className="font-bold text-emerald-700">{formatMoney(t.billTotal || 0, currency)}</p>
                          </div>
                          <div className="space-y-2">
                            {(t.orders || []).map((o) =>
                              o.items.map((it, idx) => (
                                <div key={`${o._id}-${idx}`} className="flex items-center justify-between gap-2 rounded-xl border border-stone-100 bg-stone-50/70 px-3 py-2 text-sm">
                                  <div className="min-w-0">
                                    <p className="truncate font-semibold text-stone-800">
                                      <span className="font-bold">{it.quantity}×</span> {it.name}
                                    </p>
                                    <p className="text-[11px] text-stone-500">
                                      {formatMoney(it.price * it.quantity, currency)} · <span className="capitalize">{o.status}</span>
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelItem({ orderId: o._id, itemIndex: idx, name: it.name, tableNumber: t.tableNumber })}
                                    className="btn-danger shrink-0 !px-2.5 !py-1.5 text-xs"
                                  >
                                    <XCircle size={14} /> Cancel
                                  </button>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {(view === 'all' || view === 'tables') && (
              <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                    <LayoutGrid size={18} className="text-emerald-600" /> Floor Table Map
                  </h2>
                  <div className="flex gap-3 text-xs font-semibold text-stone-500">
                    <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Available</span>
                    <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Occupied</span>
                    <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-red-500" /> Calling</span>
                  </div>
                </div>
                {tables.length === 0 ? (
                  <EmptyState icon={LayoutGrid} title="No tables configured" hint="Ask your restaurant Admin to add tables." />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {tables.map((t) => {
                      const style = TABLE_ACCENT[t.status] || TABLE_ACCENT.available;
                      const tableOrders = t.orders || [];
                      const flatItems = tableOrders.flatMap((o) => o.items.map((it) => ({ ...it, status: o.status })));
                      const billTotal = t.billTotal || 0;

                      return (
                        <div key={t._id} className={`flex flex-col overflow-hidden rounded-2xl border shadow-sm transition ${style.card}`}>
                          <div className={`h-1.5 ${style.bar}`} />
                          <div className="flex flex-1 flex-col p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <p className="text-lg font-extrabold text-stone-900">{t.tableNumber}</p>
                                <div className="mt-1">
                                  <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling staff' : t.status} />
                                </div>
                              </div>
                              <div className="text-right">
                                <span className="rounded-lg bg-stone-100 px-2 py-0.5 text-[11px] font-bold text-stone-600">{t.capacity} seats</span>
                                {tableOrders.length > 0 && (
                                  <p className="mt-1.5 text-base font-extrabold text-emerald-700">{formatMoney(billTotal, currency)}</p>
                                )}
                              </div>
                            </div>

                            {flatItems.length > 0 ? (
                              <div className="mt-3 flex-1 rounded-xl border border-stone-200/80 bg-white/90 p-2.5">
                                <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
                                  Ordered items ({flatItems.reduce((s, i) => s + i.quantity, 0)})
                                </p>
                                <ul className="max-h-32 space-y-1 overflow-y-auto text-xs">
                                  {flatItems.map((it, idx) => (
                                    <li key={idx} className="flex items-center justify-between gap-2">
                                      <span className="truncate text-stone-700">
                                        <span className="font-bold">{it.quantity}×</span> {it.name}
                                        {it.status === 'served' && (
                                          <span className="ml-1 rounded bg-sky-50 px-1 py-0.5 text-[9px] font-bold text-sky-700">Served</span>
                                        )}
                                      </span>
                                      <span className="shrink-0 font-semibold text-stone-600">{formatMoney(it.price * it.quantity, currency)}</span>
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            ) : (
                              <p className="mt-3 flex-1 text-xs text-stone-400">No orders in current session</p>
                            )}

                            <div className="mt-3 flex gap-2">
                              {tableOrders.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() => setBillTableId(t._id)}
                                  className="btn-primary flex-1 !px-3 !py-2 text-xs"
                                >
                                  <ReceiptText size={14} /> Bill
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => setConfirmClear(t)}
                                disabled={busyId === t._id}
                                className="btn-secondary flex-1 !px-3 !py-2 text-xs"
                              >
                                <RotateCcw size={14} /> Clear
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>

      <Modal
        open={Boolean(billTable)}
        onClose={() => setBillTableId(null)}
        title={billTable ? `${billTable.tableNumber} — Order List & Bill` : 'Table Bill'}
        width="max-w-lg"
      >
        {billTable && (
          <div className="space-y-4 p-5">
            {(billTable.orders || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-stone-400">No orders for this table yet.</p>
            ) : (
              <>
                <div className="space-y-3">
                  {(billTable.orders || []).map((o) => (
                    <div key={o._id} className="rounded-2xl border border-stone-200 bg-stone-50/70 p-3.5">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs font-bold text-stone-700">
                          Order #{shortId(o._id)} · {formatTime(o.createdAt)}
                        </span>
                        <StatusBadge status={o.status} />
                      </div>
                      <ul className="space-y-2 text-sm">
                        {o.items.map((it, idx) => (
                          <li key={idx} className="flex items-center justify-between gap-2">
                            <span className="min-w-0 flex-1 text-stone-700">
                              <span className="font-bold">{it.quantity}×</span> {it.name}
                              {it.notes && <span className="block text-xs italic text-stone-400">“{it.notes}”</span>}
                            </span>
                            <span className="shrink-0 font-semibold text-stone-800">{formatMoney(it.price * it.quantity, currency)}</span>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelItem({ orderId: o._id, itemIndex: idx, name: it.name, tableNumber: billTable.tableNumber })}
                              className="btn-danger shrink-0 !px-2 !py-1 text-[11px]"
                            >
                              <XCircle size={13} /> Cancel
                            </button>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5">
                  <span className="text-base font-bold text-emerald-900">Total Bill</span>
                  <span className="text-xl font-extrabold text-emerald-700">{formatMoney(billTable.billTotal || 0, currency)}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setConfirmClear(billTable)}
                  className="btn-success w-full py-3"
                >
                  <RotateCcw size={16} /> Clear / Reset Table (Mark Paid)
                </button>
              </>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmCancelItem)}
        title={`Cancel "${confirmCancelItem?.name || 'item'}"?`}
        message={`This removes "${confirmCancelItem?.name}" from ${confirmCancelItem?.tableNumber}'s order and updates the table bill immediately.`}
        confirmLabel="Cancel item"
        busy={Boolean(confirmCancelItem && busyId === `${confirmCancelItem.orderId}-${confirmCancelItem.itemIndex}`)}
        onConfirm={handleConfirmCancelItem}
        onCancel={() => setConfirmCancelItem(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmClear)}
        title={`Clear ${confirmClear?.tableNumber || 'table'}?`}
        message="This ends the current guests' session, resolves open calls, and marks the table available for the next party."
        confirmLabel="Clear table"
        danger={false}
        busy={Boolean(confirmClear && busyId === confirmClear._id)}
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClear(null)}
      />
    </div>
  );
}
