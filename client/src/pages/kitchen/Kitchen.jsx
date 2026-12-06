import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bell, ChefHat, Flame, Search, UtensilsCrossed } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import Modal from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge, Switch, TableTag, VegBadge } from '../../components/ui.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useNow } from '../../hooks/useNow.js';
import { toast } from '../../store/toastStore.js';
import { playChime } from '../../lib/sound.js';
import { formatElapsed, minutesSince, removeById, shortId, upsertById } from '../../lib/format.js';

const ACTIVE = ['pending', 'preparing'];

function timerStyle(mins) {
  if (mins >= 20) return { text: 'text-[#b91c1c]', border: 'border-red-300/90', dot: 'bg-red-600' };
  if (mins >= 10) return { text: 'text-[#a16207]', border: 'border-amber-300/90', dot: 'bg-amber-500' };
  return { text: 'text-[#15803d]', border: 'border-[#111111]/10', dot: 'bg-[#15803d]' };
}

function Ticket({ order, now, busy, onAdvance }) {
  const mins = minutesSince(order.createdAt, now);
  const style = timerStyle(mins);
  const isPending = order.status === 'pending';

  return (
    <article className={`flex flex-col overflow-hidden rounded-2xl border bg-[#ffffff] ${style.border}`}>
      <header className="flex items-start justify-between gap-2 border-b border-[#111111]/[0.08] px-3.5 py-3 sm:px-4 sm:py-3.5">
        <div className="min-w-0 space-y-1.5">
          <TableTag number={order.tableNumber} status={isPending ? 'occupied' : 'available'} />
          <p className="font-mono text-xs text-[#6b6b6b]">#{shortId(order._id)}</p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5">
          <p className={`flex items-center gap-1.5 font-mono text-lg font-medium leading-none tabular-nums sm:text-xl ${style.text}`}>
            <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
            {formatElapsed(order.createdAt, now)}
          </p>
          <StatusBadge status={order.status} />
        </div>
      </header>

      <ul className="flex-1 space-y-2.5 px-4 py-3.5">
        {order.items.map((it, i) => (
          <li key={i} className="flex items-start gap-2.5">
            <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md bg-[#f5f5f5] px-1.5 font-mono text-xs font-medium tabular-nums text-[#111111]">
              {it.quantity}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-medium leading-snug text-[#111111]">{it.name}</p>
              {it.notes && (
                <p className="mt-1 rounded-md bg-amber-50/80 px-2 py-0.5 text-xs font-medium text-[#a16207]">
                  Note: {it.notes}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      <div className="border-t border-[#111111]/[0.08] p-3">
        <button
          type="button"
          onClick={() => onAdvance(order, isPending ? 'preparing' : 'ready')}
          disabled={busy}
          className={`${isPending ? 'btn-primary' : 'btn-success'} h-10 w-full`}
        >
          {isPending ? (
            <>
              <Flame size={15} strokeWidth={1.5} /> Start preparing
            </>
          ) : (
            <>
              <Bell size={15} strokeWidth={1.5} /> Mark ready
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
      <div className="sticky top-0 z-10 border-b border-[#111111]/[0.08] bg-[#ffffff] p-4">
        <div className="relative">
          <Search size={15} strokeWidth={1.5} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b6b6b]" />
          <input className="input pl-9" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <p className="mt-2 text-xs text-[#6b6b6b]">Switching off a dish marks it sold out on guest menus immediately.</p>
      </div>

      <div className="space-y-6 p-4">
        {grouped.length === 0 && <p className="py-8 text-center text-sm text-[#6b6b6b]">No dishes found.</p>}
        {grouped.map(([category, list]) => (
          <section key={category}>
            <h4 className="mb-2 text-xs font-medium text-[#6b6b6b]">{category}</h4>
            <ul className="divide-y divide-[#111111]/[0.08] overflow-hidden rounded-xl border border-[#111111]/10 bg-[#ffffff]">
              {list.map((item) => (
                <li
                  key={item._id}
                  className={`flex items-center gap-3 px-3.5 py-3 ${item.isAvailable ? 'bg-[#ffffff]' : 'bg-red-50/40'}`}
                >
                  <VegBadge isVeg={item.isVeg} />
                  <div className="min-w-0 flex-1">
                    <p className={`truncate text-sm font-medium ${item.isAvailable ? 'text-[#111111]' : 'text-[#6b6b6b] line-through'}`}>
                      {item.name}
                    </p>
                    <p className={`text-xs ${item.isAvailable ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
                      {item.isAvailable ? 'In stock' : 'Sold out'}
                    </p>
                  </div>
                  <Switch
                    checked={item.isAvailable}
                    disabled={busyId === item._id}
                    onChange={(v) => onToggle(item, v)}
                    label={`Toggle ${item.name}`}
                  />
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
    onConnect: () => loadAll(),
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
      'order:deleted': ({ orderId }) => {
        setOrders((prev) => removeById(prev, orderId));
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
    setMenu((prev) => upsertById(prev, { ...item, isAvailable }));
    try {
      await api.patch(`/menu/${item._id}/stock`, { isAvailable });
    } catch (err) {
      setMenu((prev) => upsertById(prev, item));
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const visible = useMemo(
    () => [...orders].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)),
    [orders]
  );

  const outCount = menu.filter((m) => !m.isAvailable).length;
  const pendingCount = orders.filter((o) => o.status === 'pending').length;

  return (
    <DashboardLayout
      title="Kitchen display"
      connected={connected}
      nav={[{ key: 'orders', label: 'Active orders', icon: ChefHat, to: '/kitchen' }]}
      sidebarExtra={
        <button
          type="button"
          onClick={() => setStockOpen(true)}
          className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-3 text-[13.5px] font-medium text-[#525252] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111]"
        >
          <UtensilsCrossed size={16} strokeWidth={1.5} className="shrink-0" />
          <span>Menu stock</span>
          {outCount > 0 && (
            <span className="ml-auto rounded-full bg-red-50 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-[#b91c1c]">
              {outCount}
            </span>
          )}
        </button>
      }
      headerRight={
        <div className="flex items-center gap-1.5 sm:gap-2">
          <span
            title={`${pendingCount} waiting`}
            aria-label={`${pendingCount} waiting`}
            className="badge bg-[#f5f5f5] px-2 text-[#525252] sm:px-2.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-[#6b6b6b] sm:hidden" aria-hidden="true" />
            <span>{pendingCount}</span>
            <span className="hidden sm:inline">waiting</span>
          </span>
          <span
            title={`${orders.length - pendingCount} preparing`}
            aria-label={`${orders.length - pendingCount} preparing`}
            className="badge bg-amber-50 px-2 text-[#a16207] sm:px-2.5"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500 sm:hidden" aria-hidden="true" />
            <span>{orders.length - pendingCount}</span>
            <span className="hidden sm:inline">preparing</span>
          </span>
          <button
            type="button"
            onClick={() => setStockOpen(true)}
            aria-label="Manage menu stock"
            className="btn-secondary btn-sm px-2.5 lg:hidden"
          >
            <UtensilsCrossed size={14} strokeWidth={1.5} />
            <span className="hidden min-[360px]:inline">Stock</span>
          </button>
        </div>
      }
    >
      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState icon={ChefHat} title="All caught up" hint="New orders appear here automatically with a chime." />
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
