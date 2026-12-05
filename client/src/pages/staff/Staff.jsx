import { useCallback, useEffect, useRef, useState } from 'react';
import { BellRing, Check, ConciergeBell, Hand, LayoutGrid, RotateCcw, UtensilsCrossed } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useNow } from '../../hooks/useNow.js';
import { toast } from '../../store/toastStore.js';
import { playAlert, playChime } from '../../lib/sound.js';
import { CALL_LABELS, formatElapsed, minutesSince, removeById, shortId, upsertById } from '../../lib/format.js';

const TABLE_STYLES = {
  available: 'border-emerald-200 bg-emerald-50',
  occupied: 'border-amber-300 bg-amber-50',
  calling: 'border-red-300 bg-red-50 animate-pulse',
};

function CallCard({ call, now, me, onClaim, onResolve, busy }) {
  const mins = minutesSince(call.createdAt, now);
  const mine = String(call.claimedBy) === me.id;
  const canResolve = call.status === 'pending' || mine || me.role === 'admin';

  return (
    <div
      className={`card flex items-center gap-3 border-l-4 p-3.5 ${
        call.status === 'claimed' ? 'border-l-emerald-500' : mins >= 3 ? 'border-l-red-500' : 'border-l-amber-500'
      }`}
    >
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${call.status === 'claimed' ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-600'}`}>
        <BellRing size={22} className={call.status === 'pending' ? 'animate-ring' : ''} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-extrabold text-stone-900">
          {call.tableNumber}: <span className="font-bold text-stone-700">{CALL_LABELS[call.type]}</span>
        </p>
        <p className="text-xs font-semibold text-stone-500">
          Waiting <span className="font-mono tabular-nums">{formatElapsed(call.createdAt, now)}</span>
          {call.status === 'claimed' && <span className="text-emerald-600"> · {mine ? 'You are on it' : `${call.claimedByName || 'A waiter'} is on the way`}</span>}
        </p>
      </div>
      <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
        {call.status === 'pending' && (
          <button onClick={() => onClaim(call)} disabled={busy} className="btn-primary !px-3 !py-2">
            <Hand size={16} /> <span className="hidden sm:inline">Claim /</span> On my way
          </button>
        )}
        {canResolve && (
          <button onClick={() => onResolve(call)} disabled={busy} className="btn-success !px-3 !py-2">
            <Check size={16} /> Resolve
          </button>
        )}
      </div>
    </div>
  );
}

export default function Staff() {
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const [calls, setCalls] = useState([]);
  const [ready, setReady] = useState([]);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [confirmClear, setConfirmClear] = useState(null);
  const now = useNow(1000);

  const callsRef = useRef([]);
  const readyRef = useRef([]);
  callsRef.current = calls;
  readyRef.current = ready;

  const loadAll = useCallback(async () => {
    try {
      const [c, r, t] = await Promise.all([api.get('/calls'), api.get('/orders', { params: { scope: 'ready' } }), api.get('/tables')]);
      setCalls(c.data.calls);
      setReady(r.data.orders);
      setTables(t.data.tables);
    } catch (err) {
      toast.error(errMsg(err, 'Could not load dashboard'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const applyCall = (call) =>
    setCalls((prev) => (call.status === 'resolved' ? removeById(prev, call._id) : upsertById(prev, call)));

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
      'order:ready': ({ order }) => {
        if (readyRef.current.some((o) => o._id === order._id)) return;
        playChime();
        toast.info(`${order.tableNumber}: order ready to serve`);
        setReady((prev) => upsertById(prev, order));
      },
      'order:updated': ({ order }) => {
        if (order.status === 'served') setReady((prev) => removeById(prev, order._id));
      },
      'table:updated': ({ table }) => setTables((prev) => upsertById(prev, table)),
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
      await api.patch(`/orders/${order._id}/status`, { status: 'served' });
      setReady((prev) => removeById(prev, order._id));
      toast.success(`${order.tableNumber} marked served`);
    });
  const clearTable = (table) => setConfirmClear(table);
  const handleConfirmClear = () => {
    if (!confirmClear) return;
    const table = confirmClear;
    run(table._id, async () => {
      const { data } = await api.post(`/tables/${table._id}/clear`);
      setTables((prev) => upsertById(prev, data.table));
      setConfirmClear(null);
      toast.success(`${table.tableNumber} is ready for new guests`);
    });
  };

  const sortedCalls = [...calls].sort((a, b) => (a.status === b.status ? new Date(a.createdAt) - new Date(b.createdAt) : a.status === 'pending' ? -1 : 1));
  const pendingCalls = calls.filter((c) => c.status === 'pending').length;

  return (
    <DashboardLayout
      title="Floor dashboard"
      connected={connected}
      nav={[{ key: 'floor', label: 'Floor', icon: ConciergeBell, to: '/staff' }]}
    >
      {loading ? (
        <Spinner />
      ) : (
        <div className="space-y-8">
          <div className="grid gap-6 xl:grid-cols-2">
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
                <BellRing size={18} className="text-red-500" /> Priority calls
                {pendingCalls > 0 && <span className="badge bg-red-500 text-white">{pendingCalls} new</span>}
              </h2>
              <div className="space-y-2.5">
                {sortedCalls.length === 0 ? (
                  <EmptyState icon={ConciergeBell} title="No open requests" hint="Guest calls appear here instantly." />
                ) : (
                  sortedCalls.map((c) => (
                    <CallCard key={c._id} call={c} now={now} me={user} busy={busyId === c._id} onClaim={claim} onResolve={resolve} />
                  ))
                )}
              </div>
            </section>

            <section>
              <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
                <UtensilsCrossed size={18} className="text-emerald-600" /> Ready to serve
                {ready.length > 0 && <span className="badge bg-emerald-600 text-white">{ready.length}</span>}
              </h2>
              <div className="space-y-2.5">
                {ready.length === 0 ? (
                  <EmptyState icon={UtensilsCrossed} title="Nothing waiting" hint="Ready orders from the kitchen show up here." />
                ) : (
                  ready.map((o) => (
                    <div key={o._id} className="card border-l-4 border-l-emerald-500 p-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-extrabold text-stone-900">
                            {o.tableNumber} <span className="text-xs font-semibold text-stone-400">#{shortId(o._id)}</span>
                          </p>
                          <p className="mt-0.5 text-sm text-stone-600">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</p>
                          <p className="mt-1 text-xs font-semibold text-stone-400">
                            Ready for <span className="font-mono tabular-nums">{formatElapsed(o.updatedAt, now)}</span>
                          </p>
                        </div>
                        <button onClick={() => serve(o)} disabled={busyId === o._id} className="btn-success shrink-0 !px-3 !py-2">
                          <Check size={16} /> Mark Served
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          <section>
            <div className="mb-3 flex flex-wrap items-center gap-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
                <LayoutGrid size={18} className="text-amber-500" /> Tables
              </h2>
              <div className="flex gap-3 text-xs font-semibold text-stone-500">
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-emerald-400" /> Available</span>
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Occupied</span>
                <span className="flex items-center gap-1"><i className="h-2.5 w-2.5 rounded-full bg-red-500" /> Calling staff</span>
              </div>
            </div>
            {tables.length === 0 ? (
              <EmptyState icon={LayoutGrid} title="No tables yet" hint="An admin can add tables from the admin panel." />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
                {tables.map((t) => (
                  <div key={t._id} className={`rounded-2xl border-2 p-4 transition ${TABLE_STYLES[t.status]}`}>
                    <div className="flex items-start justify-between">
                      <p className="text-lg font-extrabold text-stone-900">{t.tableNumber}</p>
                      <span className="text-xs font-semibold text-stone-500">{t.capacity} seats</span>
                    </div>
                    <div className="mt-2">
                      <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling staff' : t.status} />
                    </div>
                    <button
                      onClick={() => clearTable(t)}
                      disabled={busyId === t._id}
                      className="btn-secondary mt-3 w-full !py-2 text-xs"
                    >
                      <RotateCcw size={14} /> Clear / Reset
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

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
    </DashboardLayout>
  );
}
