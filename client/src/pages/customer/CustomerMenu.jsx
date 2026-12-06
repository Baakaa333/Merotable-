import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  BellRing,
  ChevronRight,
  ConciergeBell,
  LogOut,
  Minus,
  Plus,
  Receipt,
  Search,
  User,
  UtensilsCrossed,
} from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useCartStore } from '../../store/cartStore.js';
import { useCustomerAuthStore } from '../../store/customerAuthStore.js';
import { toast } from '../../store/toastStore.js';
import { CALL_LABELS, formatMoney, removeById, shortId, upsertById } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import GoogleAuthButton from '../../components/GoogleAuthButton.jsx';
import { FullPageSpinner, LiveDot, TableTag, VegBadge } from '../../components/ui.jsx';
import CartDrawer from './CartDrawer.jsx';
import CallStaffModal from './CallStaffModal.jsx';
import OrderTracker from './OrderTracker.jsx';

function DraggableCallButton({ badge, onClick }) {
  const btnRef = useRef(null);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const [pos, setPos] = useState(() => {
    const w = typeof window !== 'undefined' ? window.innerWidth : 400;
    const h = typeof window !== 'undefined' ? window.innerHeight : 760;
    return { x: Math.max(12, w - 136), y: Math.max(80, h - 188) };
  });
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const clampToViewport = () => {
      const rect = btnRef.current?.getBoundingClientRect();
      const bw = rect?.width || 124;
      const bh = rect?.height || 40;
      setPos((p) => ({
        x: Math.min(Math.max(12, p.x), Math.max(12, window.innerWidth - bw - 12)),
        y: Math.min(Math.max(72, p.y), Math.max(72, window.innerHeight - bh - 80)),
      }));
    };
    clampToViewport();
    window.addEventListener('resize', clampToViewport);
    return () => window.removeEventListener('resize', clampToViewport);
  }, []);

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { active: true, moved: false, startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
    setDragging(true);
  };

  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.abs(dx) > 5 || Math.abs(dy) > 5) d.moved = true;
    const rect = btnRef.current?.getBoundingClientRect();
    const bw = rect?.width || 132;
    const bh = rect?.height || 44;
    setPos({
      x: Math.min(Math.max(12, d.origX + dx), Math.max(12, window.innerWidth - bw - 12)),
      y: Math.min(Math.max(72, d.origY + dy), Math.max(72, window.innerHeight - bh - 80)),
    });
  };

  const onPointerUp = (e) => {
    const d = dragRef.current;
    if (!d.active) return;
    d.active = false;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    if (!d.moved) onClick();
  };

  return (
    <button
      ref={btnRef}
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={() => {
        dragRef.current.active = false;
        setDragging(false);
      }}
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      aria-label="Call staff (drag to move)"
      className={`fixed z-40 flex h-10 touch-none select-none items-center gap-1.5 rounded-full border border-[#111111]/[0.12] bg-[#ffffff]/95 px-3 text-xs font-medium text-[#111111] shadow-[0_8px_24px_rgba(31,27,22,0.12)] backdrop-blur-md transition-colors sm:h-11 sm:gap-2 sm:px-4 ${
        dragging ? 'cursor-grabbing bg-[#f5f5f5]' : 'cursor-grab hover:bg-[#f5f5f5]'
      }`}
    >
      <ConciergeBell size={16} strokeWidth={1.5} className="text-[#c1121f]" />
      <span>Call staff</span>
      {badge > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-[#b91c1c] px-1.5 font-mono text-xs font-medium tabular-nums text-white">
          {badge}
        </span>
      )}
    </button>
  );
}

function DishRowCard({ item, quantity, currency, onAdd, onDec }) {
  const out = !item.isAvailable;

  return (
    <article
      className={`flex gap-3 rounded-2xl border bg-[#ffffff] p-3 transition-colors sm:gap-4 sm:p-4 ${
        out
          ? 'border-[#111111]/[0.08] opacity-60'
          : quantity > 0
            ? 'border-[#111111]/25'
            : 'border-[#111111]/10 hover:border-[#111111]/20'
      }`}
    >
      <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-[#f5f5f5] sm:h-24 sm:w-24">
        <UtensilsCrossed size={18} strokeWidth={1.5} className="absolute inset-0 m-auto text-[#6b6b6b]" />
        {item.imageUrl && (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
        )}
        <span className="absolute left-1.5 top-1.5 rounded bg-[#ffffff]/95 p-0.5 sm:left-2 sm:top-2">
          <VegBadge isVeg={item.isVeg} />
        </span>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex flex-wrap items-start justify-between gap-x-2 gap-y-0.5">
          <h3 className="min-w-0 break-words text-sm font-medium leading-snug text-[#111111]">{item.name}</h3>
          <span className="shrink-0 text-[11px] text-[#6b6b6b] sm:text-xs">{item.category}</span>
        </div>

        {item.description && (
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#525252]">{item.description}</p>
        )}

        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2.5 sm:pt-3">
          <p className="font-mono text-sm font-medium tabular-nums text-[#111111]">
            {formatMoney(item.price, currency)}
          </p>

          {out ? (
            <span className="badge bg-[#fdecec] text-[#b91c1c]">Sold out</span>
          ) : quantity > 0 ? (
            <div className="flex items-center overflow-hidden rounded-[10px] bg-[#111111] text-[#ffffff]">
              <button
                type="button"
                onClick={onDec}
                aria-label={`Remove one ${item.name}`}
                className="flex h-8 w-8 items-center justify-center transition-colors hover:bg-white/15 sm:h-9 sm:w-9"
              >
                <Minus size={14} strokeWidth={1.5} />
              </button>
              <span className="min-w-6 text-center font-mono text-xs font-medium tabular-nums sm:min-w-7 sm:text-sm">{quantity}</span>
              <button
                type="button"
                onClick={onAdd}
                aria-label={`Add one ${item.name}`}
                className="flex h-8 w-8 items-center justify-center transition-colors hover:bg-white/15 sm:h-9 sm:w-9"
              >
                <Plus size={14} strokeWidth={1.5} />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onAdd}
              className="inline-flex h-8 items-center gap-1 rounded-[10px] border border-[#111111]/[0.12] bg-[#ffffff] px-2.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#c1121f] hover:text-[#c1121f] active:scale-[0.98] sm:h-9 sm:px-3"
            >
              <Plus size={14} strokeWidth={1.5} /> Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export default function CustomerMenu() {
  const { slug, qrToken } = useParams();
  const base = `/public/r/${slug}/t/${qrToken}`;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [restaurant, setRestaurant] = useState(null);
  const [table, setTable] = useState(null);
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [calls, setCalls] = useState([]);

  const [tab, setTab] = useState('menu');
  const [category, setCategory] = useState('All');
  const [vegOnly, setVegOnly] = useState(false);
  const [search, setSearch] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [callOpen, setCallOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [callBusy, setCallBusy] = useState('');

  const cart = useCartStore();
  const { token: customerToken, user: customerUser, setCustomerSession, clearCustomerSession } = useCustomerAuthStore();
  const sessionRef = useRef(null);
  const ordersRef = useRef([]);
  const callsRef = useRef([]);
  ordersRef.current = orders;
  callsRef.current = calls;

  const load = useCallback(async () => {
    try {
      const [info, session] = await Promise.all([api.get(base), api.get(`${base}/session`)]);
      sessionRef.current = info.data.table.sessionId;
      setRestaurant(info.data.restaurant);
      setTable(info.data.table);
      setMenu(info.data.menu);
      setOrders(session.data.orders);
      setCalls(session.data.calls);
      setError('');
    } catch (err) {
      setError(errMsg(err, 'Could not load this table'));
    } finally {
      setLoading(false);
    }
  }, [base]);

  useEffect(() => {
    cart.clear();
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load]);

  const events = {
    'order:updated': ({ order }) => {
      if (order.sessionId !== sessionRef.current) return;
      const before = ordersRef.current.find((o) => o._id === order._id);
      if (before && before.status !== order.status && order.status === 'ready') {
        toast.success(`Order #${shortId(order._id)} is ready`);
      }
      setOrders((prev) => upsertById(prev, order));
    },
    'order:deleted': ({ orderId }) => {
      setOrders((prev) => removeById(prev, orderId));
    },
    'staff:call_updated': ({ call }) => {
      if (call.sessionId !== sessionRef.current) return;
      const before = callsRef.current.find((c) => c._id === call._id);
      if (call.status === 'claimed' && before?.status !== 'claimed') toast.success('Staff is on the way');
      setCalls((prev) => upsertById(prev, call));
    },
    'menu:updated': ({ item }) => {
      setMenu((prev) => (item.isDeleted ? removeById(prev, item._id) : upsertById(prev, item)));
    },
    'restaurant:day_updated': ({ isDayOpen }) => {
      setRestaurant((prev) => (prev ? { ...prev, isDayOpen } : prev));
      if (isDayOpen) toast.success('Ordering is now open');
      else toast.info('Ordering is closed for the day');
    },
    'session:cleared': () => {
      cart.clear();
      setCartOpen(false);
      setCallOpen(false);
      setTab('menu');
      toast.info('This table has been reset. Thank you for dining with us.');
      socketRef.current?.emit('table:join', { qrToken });
      load();
    },
  };

  const { connected, socketRef } = useSocket({
    events,
    onConnect: (socket) => {
      socket.emit('table:join', { qrToken }, (res) => {
        if (res?.ok && sessionRef.current) {
          if (res.sessionId !== sessionRef.current) cart.clear();
          load();
        }
      });
    },
  });

  const sortedMenu = useMemo(
    () => [...menu].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name)),
    [menu]
  );
  const categories = useMemo(() => ['All', ...new Set(sortedMenu.map((m) => m.category))], [sortedMenu]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sortedMenu.filter(
      (m) =>
        (category === 'All' || m.category === category) &&
        (!vegOnly || m.isVeg) &&
        (!q || m.name.toLowerCase().includes(q) || (m.description || '').toLowerCase().includes(q))
    );
  }, [sortedMenu, category, vegOnly, search]);

  const menuMap = useMemo(() => new Map(menu.map((m) => [String(m._id), m])), [menu]);
  const lines = useMemo(
    () =>
      Object.entries(cart.lines)
        .map(([id, l]) => ({ item: menuMap.get(id), quantity: l.quantity, notes: l.notes }))
        .filter((l) => l.item),
    [cart.lines, menuMap]
  );
  const cartCount = lines.reduce((s, l) => s + l.quantity, 0);
  const cartTotal = lines.reduce((s, l) => s + l.quantity * l.item.price, 0);
  const activeOrders = orders.filter((o) => o.status !== 'served').length;
  const activeCalls = calls.filter((c) => c.status !== 'resolved');

  const suspended = restaurant?.subscriptionStatus === 'suspended';
  const dayClosed = restaurant ? !restaurant.isDayOpen : false;
  const orderingBlocked = suspended || dayClosed;
  const closedMessage = suspended
    ? 'Online ordering is paused for this restaurant. Ask a staff member for assistance.'
    : dayClosed
      ? 'Service has not started yet. Ordering unlocks as soon as the restaurant opens for the day.'
      : '';

  const handleAdd = (id) => {
    cart.add(id);
    if (dayClosed) toast.info('Added to cart. Ordering opens once service starts.');
  };

  const handleCustomerGoogle = async (credential) => {
    setAuthBusy(true);
    try {
      const { data } = await api.post('/auth/google', { credential, mode: 'customer' });
      setCustomerSession({ token: data.token, user: data.user });
      setAccountOpen(false);
      toast.success(`Signed in as ${data.user.name}`);
    } catch (err) {
      toast.error(errMsg(err, 'Google sign-in failed'));
    } finally {
      setAuthBusy(false);
    }
  };

  const placeOrder = async () => {
    setPlacing(true);
    try {
      const headers = customerToken ? { Authorization: `Bearer ${customerToken}` } : undefined;
      const { data } = await api.post(
        `${base}/orders`,
        { items: lines.map((l) => ({ menuItemId: l.item._id, quantity: l.quantity, notes: l.notes })) },
        { headers }
      );
      setOrders((prev) => upsertById(prev, data.order));
      cart.clear();
      setCartOpen(false);
      setTab('orders');
      toast.success('Order sent to the kitchen');
    } catch (err) {
      toast.error(errMsg(err, 'Could not place your order'));
      if (
        err.response?.status === 409 ||
        err.response?.status === 400 ||
        err.response?.data?.code === 'SUBSCRIPTION_SUSPENDED' ||
        err.response?.data?.code === 'DAY_CLOSED'
      ) {
        load();
      }
    } finally {
      setPlacing(false);
    }
  };

  const callStaff = async (type) => {
    setCallBusy(type);
    try {
      const { data } = await api.post(`${base}/calls`, { type });
      setCalls((prev) => upsertById(prev, data.call));
      if (data.order) {
        setOrders((prev) => upsertById(prev, data.order));
        toast.success('Water requested and added to your order');
      } else {
        toast.success(`${CALL_LABELS[type]} request sent`);
      }
    } catch (err) {
      toast.error(errMsg(err, 'Could not send your request'));
    } finally {
      setCallBusy('');
    }
  };

  if (loading) return <FullPageSpinner />;
  if (error || !restaurant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#fafafa] px-6 text-center">
        <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#f5f5f5] text-[#525252]">
          <UtensilsCrossed size={20} strokeWidth={1.5} />
        </span>
        <h1 className="text-lg font-medium text-[#111111]">Could not open this table</h1>
        <p className="mt-2 max-w-xs text-sm text-[#6b6b6b]">
          {error || 'Scan the table QR code again or ask a staff member for help.'}
        </p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            load();
          }}
          className="btn-primary mt-6"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl overflow-x-hidden bg-[#fafafa] pb-40">
      {/* Translucent hospitality header */}
      <header className="sticky top-0 z-30 border-b border-[#111111]/[0.08] bg-[#ffffff]/[0.92] backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
          <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
            {restaurant.logoUrl ? (
              <img
                src={restaurant.logoUrl}
                alt=""
                className="h-9 w-9 shrink-0 rounded-[10px] border border-[#111111]/10 bg-[#ffffff] object-cover sm:h-10 sm:w-10"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#111111] text-[#ffffff] sm:h-10 sm:w-10">
                <UtensilsCrossed size={16} strokeWidth={1.5} />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-sm font-medium text-[#111111] sm:text-base">{restaurant.name}</h1>
              <p className="flex items-center gap-1.5 text-xs text-[#6b6b6b]">
                <LiveDot tone={dayClosed ? 'danger' : 'live'} pulse={!dayClosed} />
                <span className="truncate">{dayClosed ? 'Ordering closed' : 'Live table ordering'}</span>
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <TableTag
              number={table.tableNumber}
              status={dayClosed ? undefined : 'live'}
              live={!dayClosed}
              className="max-w-[104px] truncate sm:max-w-none"
            />
            <button
              type="button"
              onClick={() => setAccountOpen(true)}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-[10px] border border-[#111111]/10 bg-[#ffffff] px-2.5 text-xs font-medium text-[#525252] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111] sm:px-3"
              title="Optional sign in"
              aria-label="Account"
            >
              {customerUser?.avatarUrl ? (
                <img src={customerUser.avatarUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
              ) : (
                <User size={16} strokeWidth={1.5} />
              )}
              <span className="hidden sm:inline">{customerUser ? customerUser.name.split(' ')[0] : 'Sign in'}</span>
            </button>
          </div>
        </div>

        {tab === 'menu' && (
          <div className="space-y-2.5 border-t border-[#111111]/[0.06] px-3 py-2.5 sm:space-y-3 sm:px-4 sm:py-3">
            <div className="flex items-center gap-2">
              <div className="relative min-w-0 flex-1">
                <Search size={16} strokeWidth={1.5} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b6b6b]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search menu"
                  className="input pl-9"
                />
              </div>
              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                aria-pressed={vegOnly}
                className={`flex h-10 shrink-0 items-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-medium transition-colors sm:gap-2 sm:px-3 ${
                  vegOnly
                    ? 'border-[#15803d] bg-[#ebf7ef] text-[#15803d]'
                    : 'border-[#111111]/10 bg-[#ffffff] text-[#525252] hover:bg-[#f5f5f5]/60'
                }`}
              >
                <VegBadge isVeg /> Veg
              </button>
            </div>

            <div className="no-scrollbar -mx-3 flex gap-2 overflow-x-auto px-3 sm:-mx-4 sm:px-4">
              {categories.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCategory(c)}
                  className={`h-8 shrink-0 rounded-lg px-3 text-xs font-medium transition-colors ${
                    category === c
                      ? 'bg-[#111111] text-[#ffffff]'
                      : 'bg-[#f5f5f5] text-[#525252] hover:bg-[#e5e5e5] hover:text-[#111111]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {closedMessage && (
        <div className="mx-4 mt-4 rounded-xl border border-[#a16207]/20 bg-[#fef6e4] px-4 py-3 text-xs font-medium text-[#a16207]">
          {closedMessage}
        </div>
      )}
      {!connected && (
        <div className="mx-4 mt-3 rounded-xl border border-[#111111]/10 bg-[#ffffff] px-3 py-2 text-center text-xs font-medium text-[#525252]">
          Reconnecting to live updates…
        </div>
      )}

      {tab === 'menu' ? (
        <>
          {activeCalls.some((c) => c.status === 'claimed') && (
            <div className="mx-4 mt-4 flex items-center gap-2 rounded-xl border border-[#15803d]/20 bg-[#ebf7ef] px-4 py-3 text-sm font-medium text-[#15803d]">
              <BellRing size={16} strokeWidth={1.5} /> Staff is on the way
            </div>
          )}

          <div className="space-y-3 p-3 sm:p-4">
            {menu.length === 0 ? (
              <p className="py-16 text-center text-sm text-[#6b6b6b]">
                No items are on the menu yet. Ask a staff member for assistance.
              </p>
            ) : filtered.length === 0 ? (
              <p className="py-16 text-center text-sm text-[#6b6b6b]">No dishes match your filter.</p>
            ) : (
              filtered.map((item) => (
                <DishRowCard
                  key={item._id}
                  item={item}
                  quantity={cart.lines[item._id]?.quantity || 0}
                  currency={restaurant.currency}
                  onAdd={() => handleAdd(item._id)}
                  onDec={() => cart.decrement(item._id)}
                />
              ))
            )}
          </div>
        </>
      ) : (
        <OrderTracker orders={orders} calls={calls} restaurant={restaurant} />
      )}

      {/* Floating Confirm Order Bar */}
      {cartCount > 0 && tab === 'menu' && (
        <div className="fixed inset-x-0 bottom-20 z-30 mx-auto max-w-2xl px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="group flex h-12 w-full animate-pop items-center justify-between gap-2 rounded-2xl bg-[#c1121f] px-3.5 text-white shadow-[0_8px_24px_rgba(31,27,22,0.16)] transition-colors hover:bg-[#a10e19] active:scale-[0.985] sm:gap-3 sm:px-4"
          >
            <span className="flex min-w-0 items-center gap-2 text-left text-sm font-medium sm:gap-2.5">
              <span className="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-white/20 px-2 font-mono text-xs font-medium tabular-nums text-white">
                {cartCount}
              </span>
              <span className="truncate">
                <span className="sm:hidden">Confirm order</span>
                <span className="hidden sm:inline">Review and confirm order</span>
              </span>
            </span>
            <span className="flex shrink-0 items-center gap-1 font-mono text-sm font-medium tabular-nums">
              <span>{formatMoney(cartTotal, restaurant.currency)}</span>
              <ChevronRight size={16} strokeWidth={1.5} className="transition-transform duration-150 group-hover:translate-x-0.5" />
            </span>
          </button>
        </div>
      )}

      <DraggableCallButton badge={activeCalls.length} onClick={() => setCallOpen(true)} />

      {/* Bottom Tab Bar */}
      <nav
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-2xl border-t border-[#111111]/[0.08] bg-[#ffffff]/[0.92] backdrop-blur-md"
        aria-label="Guest navigation"
      >
        <NavButton active={tab === 'menu'} onClick={() => setTab('menu')} icon={UtensilsCrossed} label="Menu" />
        <NavButton active={tab === 'orders'} onClick={() => setTab('orders')} icon={Receipt} label="Orders" badge={activeOrders} />
      </nav>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lines={lines}
        restaurant={restaurant}
        cart={cart}
        onPlace={placeOrder}
        placing={placing}
        disabled={orderingBlocked}
        closedMessage={closedMessage}
      />
      <CallStaffModal open={callOpen} onClose={() => setCallOpen(false)} calls={calls} onCall={callStaff} busyType={callBusy} />

      <Modal open={accountOpen} onClose={() => setAccountOpen(false)} title={customerUser ? 'Account' : 'Optional sign in'} variant="sheet" width="max-w-md">
        <div className="safe-bottom space-y-4 p-5">
          {customerUser ? (
            <>
              <div className="flex items-center gap-3 rounded-xl border border-[#111111]/10 bg-[#fafafa] p-3">
                {customerUser.avatarUrl ? (
                  <img src={customerUser.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#f5f5f5] text-sm font-medium text-[#111111]">
                    {customerUser.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#111111]">{customerUser.name}</p>
                  <p className="truncate text-xs text-[#6b6b6b]">{customerUser.email}</p>
                </div>
              </div>
              <p className="text-xs text-[#525252]">Your name is attached to orders placed from this table.</p>
              <button
                type="button"
                onClick={() => {
                  clearCustomerSession();
                  setAccountOpen(false);
                  toast.info('Signed out. Continuing as guest.');
                }}
                className="btn-secondary w-full"
              >
                <LogOut size={16} strokeWidth={1.5} /> Sign out
              </button>
            </>
          ) : (
            <>
              <p className="text-sm leading-relaxed text-[#525252]">
                Signing in is optional. You can order as a guest anytime, or sign in with Google to attach your name to orders.
              </p>
              <GoogleAuthButton onCredential={handleCustomerGoogle} label="Continue with Google" disabled={authBusy} />
              <button type="button" onClick={() => setAccountOpen(false)} className="btn-ghost w-full">
                Continue as guest
              </button>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}

function NavButton({ active, onClick, icon: Icon, label, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-14 flex-1 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
        active ? 'text-[#111111]' : 'text-[#6b6b6b] hover:text-[#111111]'
      }`}
    >
      <span className="relative">
        <Icon size={18} strokeWidth={active ? 1.8 : 1.5} />
        {badge > 0 && (
          <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c1121f] px-1 font-mono text-[10px] font-medium tabular-nums text-white">
            {badge}
          </span>
        )}
      </span>
      <span>{label}</span>
    </button>
  );
}
