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
  Menu,
  ReceiptText,
  RotateCcw,
  UtensilsCrossed,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from 'lucide-react';
import Logo from '../../components/Logo.jsx';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge, TableTag } from '../../components/ui.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useNow } from '../../hooks/useNow.js';
import { toast } from '../../store/toastStore.js';
import { isSoundUnlocked, onSoundUnlock, playAlert, playChime, unlockAudio } from '../../lib/sound.js';
import { CALL_LABELS, formatElapsed, formatMoney, formatTime, minutesSince, removeById, shortId, upsertById } from '../../lib/format.js';

function CallCard({ call, now, me, onClaim, onResolve, busy }) {
  const mins = minutesSince(call.createdAt, now);
  const mine = String(call.claimedBy) === me.id;
  const canResolve = call.status === 'pending' || mine || me.role === 'admin';

  return (
    <div
      className={`rounded-2xl border bg-[#ffffff] p-4 ${
        call.status === 'claimed'
          ? 'border-emerald-200/90'
          : mins >= 3
            ? 'border-red-300/90'
            : 'border-[#111111]/10'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <TableTag number={call.tableNumber} status={call.status === 'claimed' ? 'available' : 'calling'} />
            <span className="text-sm font-medium text-[#111111]">{CALL_LABELS[call.type]}</span>
          </div>
          <p className="text-xs text-[#6b6b6b]">
            Waiting <span className="font-mono font-medium tabular-nums text-[#111111]">{formatElapsed(call.createdAt, now)}</span>
            {call.status === 'claimed' && (
              <span className="ml-1.5 font-medium text-[#15803d]">
                · {mine ? 'You are on it' : `${call.claimedByName || 'Waiter'} on the way`}
              </span>
            )}
          </p>
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap gap-2">
        {call.status === 'pending' && (
          <button type="button" onClick={() => onClaim(call)} disabled={busy} className="btn-primary min-w-[116px] flex-1 btn-sm">
            <Hand size={14} strokeWidth={1.5} /> On my way
          </button>
        )}
        {canResolve && (
          <button type="button" onClick={() => onResolve(call)} disabled={busy} className="btn-success min-w-[100px] flex-1 btn-sm">
            <Check size={14} strokeWidth={1.5} /> Resolve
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const now = useNow(1000);

  const callsRef = useRef([]);
  const readyRef = useRef([]);
  callsRef.current = calls;
  readyRef.current = ready;

  useEffect(() => onSoundUnlock(setSound), []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileMenuOpen]);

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
    <div className="min-h-screen overflow-x-hidden bg-[#fafafa] text-[#111111]">
      {/* Quiet unified translucent top bar */}
      <header className="sticky top-0 z-30 border-b border-[#111111]/10 bg-[#fafafa]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 px-4 py-2.5 sm:px-6 sm:py-3">
          <div className="flex min-w-0 items-center gap-3">
            <Logo to="/staff" />
            <span className="hidden h-4 w-px bg-zinc-200 md:block" aria-hidden="true" />
            <div className="hidden min-w-0 md:block">
              <div className="flex items-center gap-2">
                <p className="truncate text-sm font-medium text-[#111111]">{restaurant?.name || 'Staff floor'}</p>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-xs text-[#6b6b6b]">
                  <span className={`h-1.5 w-1.5 rounded-full ${connected ? 'bg-[#15803d]' : 'bg-[#b91c1c]'}`} />
                  {connected ? 'Live' : 'Offline'}
                </span>
              </div>
              <p className="truncate text-xs text-[#6b6b6b]">Floor · {user?.name}</p>
            </div>
          </div>

          {/* Desktop actions */}
          <div className="hidden items-center gap-2 md:flex">
            {user?.role === 'admin' && (
              <>
                <Link to="/admin" className="btn-secondary btn-sm">
                  <LayoutDashboard size={14} strokeWidth={1.5} /> Admin
                </Link>
                <Link to="/kitchen" className="btn-secondary btn-sm">
                  <ChefHat size={14} strokeWidth={1.5} /> Kitchen
                </Link>
              </>
            )}
            <button
              type="button"
              onClick={unlockAudio}
              className="btn-secondary btn-sm"
            >
              {sound ? (
                <Volume2 size={14} strokeWidth={1.5} className="text-[#15803d]" />
              ) : (
                <VolumeX size={14} strokeWidth={1.5} className="text-[#6b6b6b]" />
              )}
              <span>{sound ? 'Sound on' : 'Enable sound'}</span>
            </button>
            <button type="button" onClick={handleLogout} className="btn-ghost btn-sm">
              <LogOut size={14} strokeWidth={1.5} /> Sign out
            </button>
          </div>

          {/* Mobile right: live indicator dot + hamburger */}
          <div className="flex shrink-0 items-center gap-2 md:hidden">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[#111111]/10 bg-[#ffffff] px-2.5 py-1 text-xs font-medium text-[#525252]"
              title={connected ? 'Live sync connected' : 'Reconnecting'}
            >
              <span className={`h-2 w-2 rounded-full ${connected ? 'bg-[#15803d]' : 'bg-[#b91c1c]'}`} aria-hidden="true" />
              <span>{connected ? 'Live' : 'Offline'}</span>
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#111111]/10 bg-[#ffffff] text-[#111111] transition-colors hover:bg-[#f5f5f5]"
            >
              {mobileMenuOpen ? <X size={18} strokeWidth={1.5} /> : <Menu size={18} strokeWidth={1.5} />}
            </button>
          </div>
        </div>

        {/* Mobile slide-down menu */}
        {mobileMenuOpen && (
          <div className="animate-fade-in border-t border-[#111111]/[0.08] bg-[#ffffff] px-4 py-4 shadow-[0_12px_28px_rgba(17,17,17,0.08)] md:hidden">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#111111]/[0.08] bg-[#fafafa] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#111111]">{restaurant?.name || 'Staff floor'}</p>
                  <p className="truncate text-xs text-[#6b6b6b]">Floor · {user?.name}</p>
                </div>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-[#ffffff] px-2.5 py-1 text-xs font-medium text-[#525252] ring-1 ring-[#111111]/[0.08]">
                  <span className={`h-2 w-2 rounded-full ${connected ? 'bg-[#15803d]' : 'bg-[#b91c1c]'}`} />
                  {connected ? 'Live' : 'Offline'}
                </span>
              </div>

              {user?.role === 'admin' && (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/admin"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-secondary h-10 w-full justify-center text-xs"
                  >
                    <LayoutDashboard size={15} strokeWidth={1.5} /> Admin
                  </Link>
                  <Link
                    to="/kitchen"
                    onClick={() => setMobileMenuOpen(false)}
                    className="btn-secondary h-10 w-full justify-center text-xs"
                  >
                    <ChefHat size={15} strokeWidth={1.5} /> Kitchen
                  </Link>
                </div>
              )}

              <div className="flex flex-col gap-2 border-t border-[#111111]/[0.08] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    unlockAudio();
                  }}
                  className="btn-secondary h-10 w-full justify-start px-3.5 text-sm"
                >
                  {sound ? (
                    <Volume2 size={16} strokeWidth={1.5} className="text-[#15803d]" />
                  ) : (
                    <VolumeX size={16} strokeWidth={1.5} className="text-[#6b6b6b]" />
                  )}
                  <span>{sound ? 'Sound alerts on' : 'Enable sound alerts'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="btn-danger h-10 w-full justify-start px-3.5 text-sm"
                >
                  <LogOut size={16} strokeWidth={1.5} /> Sign out
                </button>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="mx-auto max-w-[1440px] space-y-5 px-3.5 py-5 sm:space-y-6 sm:px-6 sm:py-6">
        {/* Clean numeric KPI strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 sm:gap-3">
          <div className={`card p-3.5 sm:p-4 ${pendingCalls > 0 ? 'border-red-300/90' : ''}`}>
            <p className="truncate text-xs font-medium text-[#6b6b6b]">Open calls</p>
            <p className={`mt-1 font-mono text-xl font-medium tabular-nums sm:text-2xl ${pendingCalls > 0 ? 'text-[#b91c1c]' : 'text-[#111111]'}`}>
              {calls.length}
            </p>
          </div>
          <div className={`card p-3.5 sm:p-4 ${ready.length > 0 ? 'border-emerald-200/90' : ''}`}>
            <p className="truncate text-xs font-medium text-[#6b6b6b]">Ready to serve</p>
            <p className={`mt-1 font-mono text-xl font-medium tabular-nums sm:text-2xl ${ready.length > 0 ? 'text-[#15803d]' : 'text-[#111111]'}`}>
              {ready.length}
            </p>
          </div>
          <div className="card p-3.5 sm:p-4">
            <p className="truncate text-xs font-medium text-[#6b6b6b]">Occupied tables</p>
            <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[#111111] sm:text-2xl">{occupiedCount}</p>
          </div>
          <div className="card p-3.5 sm:p-4">
            <p className="truncate text-xs font-medium text-[#6b6b6b]">Available tables</p>
            <p className="mt-1 font-mono text-xl font-medium tabular-nums text-[#15803d] sm:text-2xl">{availableCount}</p>
          </div>
        </div>

        {/* Segmented filter bar */}
        <div className="no-scrollbar -mx-3.5 flex gap-1.5 overflow-x-auto px-3.5 sm:mx-0 sm:px-0">
          {[
            ['all', 'All floor'],
            ['calls', `Calls (${calls.length})`],
            ['ready', `Ready (${ready.length})`],
            ['tables', `Tables (${tables.length})`],
            ['cancel', 'Cancel items'],
          ].map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setView(key)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium tabular-nums transition-colors ${
                view === key
                  ? 'bg-[#111111] text-white'
                  : 'bg-[#f5f5f5] text-[#525252] hover:bg-[#e5e5e5] hover:text-[#111111]'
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
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[15px] font-medium text-[#111111]">Guest calls</h2>
                      {pendingCalls > 0 && <span className="badge bg-red-50 text-[#b91c1c]">{pendingCalls} open</span>}
                    </div>
                    <div className="space-y-3">
                      {sortedCalls.length === 0 ? (
                        <EmptyState icon={ConciergeBell} title="No active calls" hint="Water, cutlery, and bill requests appear here immediately." />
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
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-[15px] font-medium text-[#111111]">Ready at kitchen pass</h2>
                      {ready.length > 0 && <span className="badge bg-[#ebf7ef] text-[#15803d]">{ready.length} ready</span>}
                    </div>
                    <div className="space-y-3">
                      {ready.length === 0 ? (
                        <EmptyState icon={UtensilsCrossed} title="Kitchen pass is clear" hint="Dishes marked ready by the kitchen appear here." />
                      ) : (
                        ready.map((o) => (
                          <div key={o._id} className="card p-4">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                              <div className="min-w-0 flex-1 space-y-1.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <TableTag number={o.tableNumber} status="available" />
                                  <span className="font-mono text-xs text-[#6b6b6b]">#{shortId(o._id)}</span>
                                </div>
                                <p className="break-words text-sm text-[#111111]">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                                <p className="text-xs text-[#6b6b6b]">
                                  Ready for <span className="font-mono tabular-nums text-[#15803d]">{formatElapsed(o.updatedAt, now)}</span>
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => serve(o)}
                                disabled={busyId === o._id}
                                className="btn-success w-full shrink-0 btn-sm sm:w-auto"
                              >
                                <Check size={14} strokeWidth={1.5} /> Mark served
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

            {view === 'cancel' && (
              <section className="space-y-3">
                <h2 className="text-[15px] font-medium text-[#111111]">Cancel ordered items</h2>
                {tables.every((t) => !(t.orders || []).length) ? (
                  <EmptyState icon={XCircle} title="No active ordered items" hint="Ordered items from occupied tables can be canceled here." />
                ) : (
                  <div className="grid gap-4 md:grid-cols-2">
                    {tables
                      .filter((t) => (t.orders || []).length > 0)
                      .map((t) => (
                        <div key={t._id} className="card overflow-hidden">
                          <div className="flex items-center justify-between border-b border-[#111111]/[0.08] bg-[#fafafa] px-4 py-3">
                            <TableTag number={t.tableNumber} status={t.status} />
                            <p className="font-mono text-sm font-medium tabular-nums text-[#111111]">
                              {formatMoney(t.billTotal || 0, currency)}
                            </p>
                          </div>
                          <ul className="divide-y divide-[#111111]/[0.08] px-4">
                            {(t.orders || []).map((o) =>
                              o.items.map((it, idx) => (
                                <li key={`${o._id}-${idx}`} className="flex items-center justify-between gap-2.5 py-3 text-sm">
                                  <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium text-[#111111]">
                                      <span className="font-mono text-xs text-[#525252]">{it.quantity}×</span> {it.name}
                                    </p>
                                    <p className="text-xs text-[#6b6b6b]">
                                      <span className="font-mono tabular-nums">{formatMoney(it.price * it.quantity, currency)}</span> ·{' '}
                                      <span className="capitalize">{o.status}</span>
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmCancelItem({ orderId: o._id, itemIndex: idx, name: it.name, tableNumber: t.tableNumber })
                                    }
                                    className="btn-danger shrink-0 btn-sm"
                                  >
                                    <XCircle size={13} strokeWidth={1.5} /> Cancel
                                  </button>
                                </li>
                              ))
                            )}
                          </ul>
                        </div>
                      ))}
                  </div>
                )}
              </section>
            )}

            {(view === 'all' || view === 'tables') && (
              <section>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-[15px] font-medium text-[#111111]">Floor tables</h2>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#6b6b6b]">
                    <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#15803d]" /> Available</span>
                    <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-amber-500" /> Occupied</span>
                    <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-red-600" /> Calling</span>
                  </div>
                </div>
                {tables.length === 0 ? (
                  <EmptyState icon={LayoutGrid} title="No tables configured" hint="Ask your restaurant admin to add tables." />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {tables.map((t) => {
                      const tableOrders = t.orders || [];
                      const flatItems = tableOrders.flatMap((o) => o.items.map((it) => ({ ...it, status: o.status })));
                      const billTotal = t.billTotal || 0;
                      const cardBorder =
                        t.status === 'calling'
                          ? 'border-red-300/90'
                          : t.status === 'occupied'
                            ? 'border-amber-200/90'
                            : 'border-[#111111]/10';

                      return (
                        <div key={t._id} className={`flex flex-col rounded-2xl border bg-[#ffffff] p-4 ${cardBorder}`}>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 space-y-1.5">
                              <TableTag number={t.tableNumber} status={t.status} />
                              <div>
                                <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling staff' : undefined} />
                              </div>
                            </div>
                            <div className="shrink-0 text-right">
                              <span className="text-xs text-[#6b6b6b]">{t.capacity} seats</span>
                              {tableOrders.length > 0 && (
                                <p className="mt-1 font-mono text-sm font-medium tabular-nums text-[#111111]">
                                  {formatMoney(billTotal, currency)}
                                </p>
                              )}
                            </div>
                          </div>

                          {flatItems.length > 0 ? (
                            <div className="mt-3.5 flex-1 border-t border-[#111111]/[0.08] pt-3">
                              <p className="mb-1.5 text-xs text-[#6b6b6b]">
                                Ordered ({flatItems.reduce((s, i) => s + i.quantity, 0)})
                              </p>
                              <ul className="max-h-32 space-y-1.5 overflow-y-auto text-xs">
                                {flatItems.map((it, idx) => (
                                  <li key={idx} className="flex items-center justify-between gap-2">
                                    <span className="truncate text-[#111111]">
                                      <span className="font-mono text-[#525252]">{it.quantity}×</span> {it.name}
                                    </span>
                                    <span className="shrink-0 font-mono tabular-nums text-[#525252]">
                                      {formatMoney(it.price * it.quantity, currency)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          ) : (
                            <p className="mt-3.5 flex-1 border-t border-[#111111]/[0.08] pt-3 text-xs text-[#6b6b6b]">
                              No active orders
                            </p>
                          )}

                          <div className="mt-4 flex flex-wrap gap-2">
                            {tableOrders.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setBillTableId(t._id)}
                                className="btn-primary min-w-[90px] flex-1 btn-sm"
                              >
                                <ReceiptText size={13} strokeWidth={1.5} /> Bill
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setConfirmClear(t)}
                              disabled={busyId === t._id}
                              className="btn-secondary min-w-[90px] flex-1 btn-sm"
                            >
                              <RotateCcw size={13} strokeWidth={1.5} /> Clear
                            </button>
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
        title={billTable ? `${billTable.tableNumber} — Order & bill` : 'Table bill'}
        width="max-w-lg"
      >
        {billTable && (
          <div className="space-y-4 p-4 sm:p-5">
            {(billTable.orders || []).length === 0 ? (
              <p className="py-6 text-center text-sm text-[#6b6b6b]">No orders for this table yet.</p>
            ) : (
              <>
                <div className="divide-y divide-[#111111]/[0.08] overflow-hidden rounded-xl border border-[#111111]/10">
                  {(billTable.orders || []).map((o) => (
                    <div key={o._id} className="bg-[#ffffff] p-3.5">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs text-[#6b6b6b]">
                          #{shortId(o._id)} · {formatTime(o.createdAt)}
                        </span>
                        <StatusBadge status={o.status} />
                      </div>
                      <ul className="space-y-2.5 text-sm">
                        {o.items.map((it, idx) => (
                          <li key={idx} className="flex flex-wrap items-center justify-between gap-2">
                            <span className="min-w-0 flex-1 break-words text-[#111111]">
                              <span className="font-mono text-xs text-[#525252]">{it.quantity}×</span> {it.name}
                              {it.notes && <span className="block text-xs text-[#6b6b6b]">Note: {it.notes}</span>}
                            </span>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="font-mono text-xs font-medium tabular-nums text-[#111111]">
                                {formatMoney(it.price * it.quantity, currency)}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmCancelItem({ orderId: o._id, itemIndex: idx, name: it.name, tableNumber: billTable.tableNumber })
                                }
                                className="btn-danger shrink-0 btn-sm"
                              >
                                Cancel
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#111111]/10 bg-[#fafafa] px-4 py-3.5">
                  <span className="text-sm font-medium text-[#525252]">Total bill</span>
                  <span className="font-mono text-lg font-medium tabular-nums text-[#111111]">
                    {formatMoney(billTable.billTotal || 0, currency)}
                  </span>
                </div>

                <button type="button" onClick={() => setConfirmClear(billTable)} className="btn-success h-11 w-full">
                  <RotateCcw size={15} strokeWidth={1.5} /> Mark paid &amp; clear table
                </button>
              </>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmCancelItem)}
        title={`Cancel "${confirmCancelItem?.name || 'item'}"`}
        message={`This removes "${confirmCancelItem?.name}" from ${confirmCancelItem?.tableNumber}'s order and updates the bill immediately.`}
        confirmLabel="Cancel item"
        busy={Boolean(confirmCancelItem && busyId === `${confirmCancelItem.orderId}-${confirmCancelItem.itemIndex}`)}
        onConfirm={handleConfirmCancelItem}
        onCancel={() => setConfirmCancelItem(null)}
      />

      <ConfirmDialog
        open={Boolean(confirmClear)}
        title={`Clear ${confirmClear?.tableNumber || 'table'}`}
        message="This ends the current guest session, resolves open calls, and marks the table available."
        confirmLabel="Clear table"
        danger={false}
        busy={Boolean(confirmClear && busyId === confirmClear._id)}
        onConfirm={handleConfirmClear}
        onCancel={() => setConfirmClear(null)}
      />
    </div>
  );
}
