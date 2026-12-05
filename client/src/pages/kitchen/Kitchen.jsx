import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChefHat, Flame, Search, UtensilsCrossed } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import Modal from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge, Switch, VegBadge } from '../../components/ui.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useNow } from '../../hooks/useNow.js';
import { toast } from '../../store/toastStore.js';
import { playChime } from '../../lib/sound.js';
import { formatElapsed, minutesSince, removeById, shortId, upsertById } from '../../lib/format.js';

const ACTIVE = ['pending', 'preparing'];

function timerStyle(mins) {
  if (mins >= 20) return { bar: 'bg-red-500', text: 'text-red-600', ring: 'border-red-300', pulse: true };
  if (mins >= 10) return { bar: 'bg-yellow-400', text: 'text-yellow-600', ring: 'border-yellow-300', pulse: false };
  return { bar: 'bg-emerald-500', text: 'text-emerald-600', ring: 'border-stone-200', pulse: false };
}

function Ticket({ order, now, busy, onAdvance }) {
  const mins = minutesSince(order.createdAt, now);
  const style = timerStyle(mins);
  const isPending = order.status === 'pending';

  return (
    <article className={`card flex flex-col overflow-hidden border-2 ${style.ring}`}>
      <div className={`h-1.5 ${style.bar} ${style.pulse ? 'animate-pulse' : ''}`} />
      <header className="flex items-start justify-between gap-2 px-4 pb-2 pt-3">
        <div>
          <h3 className="text-2xl font-extrabold leading-none text-stone-900">{order.tableNumber}</h3>
          <p className="mt-1 text-xs font-semibold text-stone-400">#{shortId(order._id)}</p>
        </div>
        <div className="text-right">
          <p className={`font-mono text-2xl font-extrabold tabular-nums ${style.text}`}>{formatElapsed(order.createdAt, now)}</p>
          <StatusBadge status={order.status} />
        </div>
      </header>

      <ul className="flex-1 space-y-2 border-y border-dashed border-stone-200 px-4 py-3">
        {order.items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-stone-900 px-1.5 text-sm font-extrabold text-white">{it.quantity}</span>
            <div className="min-w-0">
              <p className="font-bold leading-tight text-stone-900">
                {it.name}
                {it.station === 'bar' && <span className="badge ml-2 bg-sky-100 !px-1.5 !py-0 text-[10px] text-sky-700">BAR</span>}
              </p>
              {it.notes && <p className="mt-0.5 rounded bg-amber-50 px-1.5 py-0.5 text-sm font-semibold text-amber-800">📝 {it.notes}</p>}
            </div>
          </li>
        ))}
      </ul>

      <div className="p-3">
        <button
          onClick={() => onAdvance(order, isPending ? 'preparing' : 'ready')}
          disabled={busy}
          className={`${isPending ? 'btn-primary' : 'btn-success'} w-full py-3 text-base`}
        >
          {isPending ? (
            <>
              <Flame size={18} /> Start Preparing
            </>
          ) : (
            <>
              <Bell size={18} /> Mark Ready
            </>
          )}
        </button>
      </div>
    </article>
  );
}

function StockDrawer({ open, onClose, items, onToggle, busyId }) {
  const [q, setQ] = useState('');
  const grouped = useMemo(() => {
    const term = q.trim().toLowerCase();
    const map = new Map();
    items
      .filter((i) => !term || i.name.toLowerCase().includes(term))
      .forEach((i) => map.set(i.category, [...(map.get(i.category) || []), i]));
    return [...map.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [items, q]);

  return (
    <Modal open={open} onClose={onClose} title="Menu stock" variant="drawer">
      <div className="sticky top-0 z-10 border-b border-stone-100 bg-white p-4">
        <div className="relative">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input className="input pl-10" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <p className="mt-2 text-xs text-stone-500">Switch off a dish and it’s greyed out for every guest instantly.</p>
      </div>
      <div className="space-y-5 p-4">
        {grouped.length === 0 && <p className="py-8 text-center text-stone-400">No dishes found.</p>}
        {grouped.map(([category, list]) => (
          <section key={category}>
            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-stone-400">{category}</h4>
            <ul className="space-y-2">
              {list.map((item) => (
                <li
                  key={item._id}
                  className={`flex items-center gap-3 rounded-xl border px-3.5 py-3 ${item.isAvailable ? 'border-stone-200 bg-white' : 'border-red-200 bg-red-50'}`}
                >
                  <VegBadge isVeg={item.isVeg} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-stone-900">{item.name}</p>
                    <p className={`text-xs font-semibold ${item.isAvailable ? 'text-emerald-600' : 'text-red-600'}`}>
                      {item.isAvailable ? 'In stock' : 'Out of stock'}
                    </p>
                  </div>
                  <Switch checked={item.isAvailable} disabled={busyId === item._id} onChange={(v) => onToggle(item, v)} label={`Toggle ${item.name}`} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Modal>
  );
}

export default function Kitchen() {
  const token = useAuthStore((s) => s.token);
  const [orders, setOrders] = useState([]);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [stockOpen, setStockOpen] = useState(false);
  const [filter, setFilter] = useState('all');
  const now = useNow(1000);
  const ordersRef = useRef([]);
  ordersRef.current = orders;

  const loadAll = useCallback(async () => {
    try {
      const [o, m] = await Promise.all([api.get('/orders', { params: { scope: 'kitchen' } }), api.get('/menu')]);
      setOrders(o.data.orders);
      setMenu(m.data.items);
    } catch (err) {
      toast.error(errMsg(err, 'Could not load orders'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const { connected } = useSocket({
    token,
    onConnect: () => loadAll(), // re-sync after any reconnect
    events: {
      'order:new': ({ order }) => {
        if (ordersRef.current.some((o) => o._id === order._id)) return;
        playChime();
        toast.info(`New order — ${order.tableNumber}`);
        setOrders((prev) => (prev.some((o) => o._id === order._id) ? prev : [...prev, order]));
      },
      'order:updated': ({ order }) => {
        setOrders((prev) => (ACTIVE.includes(order.status) ? upsertById(prev, order) : removeById(prev, order._id)));
      },
      'menu:updated': ({ item }) => {
        setMenu((prev) => (item.isDeleted ? removeById(prev, item._id) : upsertById(prev, item)));
      },
    },
  });

  const advance = async (order, status) => {
    setBusyId(order._id);
    try {
      const { data } = await api.patch(`/orders/${order._id}/status`, { status });
      setOrders((prev) => (ACTIVE.includes(data.order.status) ? upsertById(prev, data.order) : removeById(prev, data.order._id)));
      if (status === 'ready') toast.success(`${order.tableNumber} marked ready — staff notified`);
    } catch (err) {
      toast.error(errMsg(err));
      loadAll();
    } finally {
      setBusyId('');
    }
  };

  const toggleStock = async (item, isAvailable) => {
    setBusyId(item._id);
    setMenu((prev) => upsertById(prev, { ...item, isAvailable })); // optimistic
    try {
      await api.patch(`/menu/${item._id}/stock`, { isAvailable });
    } catch (err) {
      setMenu((prev) => upsertById(prev, item));
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const visible = useMemo(() => {
    const sorted = [...orders].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
    if (filter === 'all') return sorted;
    return sorted.filter((o) => o.items.some((i) => (i.station || 'kitchen') === filter));
  }, [orders, filter]);

  const outCount = menu.filter((m) => !m.isAvailable).length;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <DashboardLayout
      title="Kitchen display"
      connected={connected}
      nav={[{ key: 'orders', label: 'Active orders', icon: ChefHat, to: '/kitchen' }]}
      sidebarExtra={
        <button
          onClick={() => setStockOpen(true)}
          className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-stone-300 hover:bg-white/10 hover:text-white"
        >
          <UtensilsCrossed size={18} /> Menu stock
          {outCount > 0 && <span className="ml-auto rounded-full bg-red-500 px-2 py-0.5 text-xs text-white">{outCount}</span>}
        </button>
      }
    >
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex gap-1 rounded-xl bg-stone-200/60 p-1">
          {[
            ['all', 'All'],
            ['kitchen', 'Kitchen'],
            ['bar', 'Bar'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setFilter(key)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold transition ${filter === key ? 'bg-white text-stone-900 shadow' : 'text-stone-500'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="badge bg-stone-200 text-stone-700">{pendingCount} waiting</span>
        <span className="badge bg-amber-100 text-amber-800">{orders.length - pendingCount} preparing</span>
        <button onClick={() => setStockOpen(true)} className="btn-secondary ml-auto lg:hidden">
          <UtensilsCrossed size={16} /> Stock
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState icon={ChefHat} title="All caught up" hint="New orders will appear here with a chime." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {visible.map((o) => (
            <Ticket key={o._id} order={o} now={now} busy={busyId === o._id} onAdvance={advance} />
          ))}
        </div>
      )}

      <StockDrawer open={stockOpen} onClose={() => setStockOpen(false)} items={menu} onToggle={toggleStock} busyId={busyId} />
    </DashboardLayout>
  );
}
