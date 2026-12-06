import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { BellRing, ConciergeBell, LogOut, Minus, Plus, Receipt, Search, ShoppingBag, User, UtensilsCrossed } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useSocket } from '../../hooks/useSocket.js';
import { useCartStore } from '../../store/cartStore.js';
import { useCustomerAuthStore } from '../../store/customerAuthStore.js';
import { toast } from '../../store/toastStore.js';
import { CALL_LABELS, formatMoney, removeById, shortId, upsertById } from '../../lib/format.js';
import Modal from '../../components/Modal.jsx';
import GoogleAuthButton from '../../components/GoogleAuthButton.jsx';
import { FullPageSpinner, VegBadge } from '../../components/ui.jsx';
import CartDrawer from './CartDrawer.jsx';
import CallStaffModal from './CallStaffModal.jsx';
import OrderTracker from './OrderTracker.jsx';

function MenuCard({ item, quantity, currency, onAdd, onDec, orderingDisabled }) {
  const out = !item.isAvailable;
  return (
    <div className={`card flex gap-3 p-3 transition ${out ? 'opacity-60 grayscale' : ''}`}>
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-amber-100 to-emerald-100">
        <UtensilsCrossed size={28} className="absolute inset-0 m-auto text-amber-400/70" />
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover"
            onError={(e) => (e.currentTarget.style.display = 'none')}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-start gap-1.5">
          <VegBadge isVeg={item.isVeg} className="mt-0.5" />
          <h3 className="font-bold leading-tight text-stone-900">{item.name}</h3>
        </div>
        {item.description && <p className="mt-1 line-clamp-2 text-xs text-stone-500">{item.description}</p>}
        <div className="mt-auto flex items-end justify-between pt-2">
          <p className="font-extrabold text-stone-900">{formatMoney(item.price, currency)}</p>
          {out ? (
            <span className="badge bg-red-100 text-red-700">Out of stock</span>
          ) : quantity > 0 ? (
            <div className="flex items-center rounded-xl bg-amber-500 text-white shadow-sm">
              <button onClick={onDec} aria-label={`Remove one ${item.name}`} className="p-2">
                <Minus size={16} />
              </button>
              <span className="w-5 text-center text-sm font-bold">{quantity}</span>
              <button onClick={onAdd} aria-label={`Add one ${item.name}`} className="p-2">
                <Plus size={16} />
              </button>
            </div>
          ) : (
            <button onClick={onAdd} disabled={orderingDisabled} className="btn-primary !rounded-xl !px-4 !py-1.5">
              <Plus size={16} /> Add
            </button>
          )}
        </div>
      </div>
    </div>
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

  /* ---------------------------- realtime events ---------------------------- */
  const events = {
    'order:updated': ({ order }) => {
      if (order.sessionId !== sessionRef.current) return;
      const before = ordersRef.current.find((o) => o._id === order._id);
      if (before && before.status !== order.status && order.status === 'ready') {
        toast.success(`Order #${shortId(order._id)} is ready! 🍽️`);
      }
      setOrders((prev) => upsertById(prev, order));
    },
    'staff:call_updated': ({ call }) => {
      if (call.sessionId !== sessionRef.current) return;
      const before = callsRef.current.find((c) => c._id === call._id);
      if (call.status === 'claimed' && before?.status !== 'claimed') toast.success('Staff is on the way 🙌');
      setCalls((prev) => upsertById(prev, call));
    },
    'menu:updated': ({ item }) => {
      setMenu((prev) => (item.isDeleted ? removeById(prev, item._id) : upsertById(prev, item)));
    },
    'session:cleared': () => {
      cart.clear();
      setCartOpen(false);
      setCallOpen(false);
      setTab('menu');
      toast.info('This table was reset. Thanks for dining with us!');
      // Re-subscribe to the new session room immediately after server evicts the old room.
      socketRef.current?.emit('table:join', { qrToken });
      load();
    },
  };

  const { connected, socketRef } = useSocket({
    events,
    onConnect: (socket) => {
      socket.emit('table:join', { qrToken }, (res) => {
        // On (re)connect, re-sync anything missed while offline or after a table reset.
        if (res?.ok && sessionRef.current) {
          if (res.sessionId !== sessionRef.current) cart.clear();
          load();
        }
      });
    },
  });

  /* ------------------------------ derived data ------------------------------ */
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

  /* -------------------------------- actions -------------------------------- */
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
      toast.success('Order sent to the kitchen!');
    } catch (err) {
      toast.error(errMsg(err, 'Could not place your order'));
      if (err.response?.status === 409 || err.response?.status === 400 || err.response?.data?.code === 'SUBSCRIPTION_SUSPENDED') load();
    } finally {
      setPlacing(false);
    }
  };

  const callStaff = async (type) => {
    setCallBusy(type);
    try {
      const { data } = await api.post(`${base}/calls`, { type });
      setCalls((prev) => upsertById(prev, data.call));
      toast.success(`${CALL_LABELS[type]} request sent`);
    } catch (err) {
      toast.error(errMsg(err, 'Could not send your request'));
    } finally {
      setCallBusy('');
    }
  };

  /* --------------------------------- render --------------------------------- */
  if (loading) return <FullPageSpinner />;
  if (error || !restaurant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
        <UtensilsCrossed size={40} className="mb-4 text-amber-400" />
        <h1 className="text-xl font-bold text-stone-900">We couldn’t open this table</h1>
        <p className="mt-2 max-w-xs text-stone-500">{error || 'Please scan the QR code again or ask a team member for help.'}</p>
        <button onClick={() => { setLoading(true); load(); }} className="btn-primary mt-6">Try again</button>
      </div>
    );
  }

  return (
    <div className="mx-auto min-h-screen max-w-2xl bg-stone-50 pb-36">
      <header className="sticky top-0 z-30 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-3.5 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {restaurant.logoUrl ? (
                <img src={restaurant.logoUrl} alt="" className="h-9 w-9 rounded-xl bg-white object-cover" />
              ) : (
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/20">
                  <UtensilsCrossed size={18} />
                </span>
              )}
              <h1 className="truncate font-display text-lg font-bold leading-tight sm:text-xl">{restaurant.name}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold tracking-wide">{table.tableNumber}</span>
              <button
                type="button"
                onClick={() => setAccountOpen(true)}
                className="flex items-center gap-1.5 rounded-full bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/25"
                title="Optional sign in"
              >
                {customerUser?.avatarUrl ? (
                  <img src={customerUser.avatarUrl} alt="" className="h-4 w-4 rounded-full object-cover" />
                ) : (
                  <User size={14} />
                )}
                <span>{customerUser ? customerUser.name.split(' ')[0] : 'Sign in'}</span>
              </button>
            </div>
          </div>
        </div>

        {tab === 'menu' && (
          <div className="space-y-3 px-4 pb-3 pt-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search dishes and drinks" className="input pl-10" />
              </div>
              <button
                type="button"
                onClick={() => setVegOnly((v) => !v)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  vegOnly ? 'border-emerald-500 bg-emerald-50 text-emerald-700' : 'border-stone-200 bg-white text-stone-600'
                }`}
              >
                <VegBadge isVeg /> Veg
              </button>
            </div>
            <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
              {categories.map((c) => (
                <button
                  key={c}
                  onClick={() => setCategory(c)}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
                    category === c ? 'bg-stone-900 text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {suspended && (
        <div className="m-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          Online ordering is paused for this restaurant. Please ask a team member to take your order.
        </div>
      )}
      {!connected && (
        <div className="mx-4 mt-3 rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-700">Reconnecting to live updates…</div>
      )}

      {tab === 'menu' ? (
        <>
          {activeCalls.some((c) => c.status === 'claimed') && (
            <div className="mx-4 mt-3 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-semibold text-emerald-800">
              <BellRing size={16} /> Staff is on the way
            </div>
          )}
          <div className="space-y-3 p-4">
            {menu.length === 0 ? (
              <p className="py-12 text-center text-stone-400">No food items are on the menu yet. Please ask a staff member.</p>
            ) : filtered.length === 0 ? (
              <p className="py-12 text-center text-stone-400">No dishes match your search.</p>
            ) : (
              filtered.map((item) => (
                <MenuCard
                  key={item._id}
                  item={item}
                  quantity={cart.lines[item._id]?.quantity || 0}
                  currency={restaurant.currency}
                  orderingDisabled={suspended}
                  onAdd={() => cart.add(item._id)}
                  onDec={() => cart.decrement(item._id)}
                />
              ))
            )}
          </div>
        </>
      ) : (
        <OrderTracker orders={orders} calls={calls} restaurant={restaurant} />
      )}

      {/* Floating cart bar */}
      {cartCount > 0 && tab === 'menu' && (
        <div className="fixed inset-x-0 bottom-[4.75rem] z-30 mx-auto max-w-2xl px-4">
          <button onClick={() => setCartOpen(true)} className="flex w-full animate-pop items-center justify-between rounded-2xl bg-emerald-600 px-5 py-3.5 text-white shadow-xl shadow-emerald-900/20">
            <span className="flex items-center gap-2 font-bold">
              <ShoppingBag size={20} />
              Order now · {cartCount} {cartCount === 1 ? 'item' : 'items'}
            </span>
            <span className="font-extrabold">{formatMoney(cartTotal, restaurant.currency)}</span>
          </button>
        </div>
      )}

      {/* Bottom navigation */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-40 mx-auto flex max-w-2xl border-t border-stone-200 bg-white/95 backdrop-blur">
        <NavButton active={tab === 'menu'} onClick={() => setTab('menu')} icon={UtensilsCrossed} label="Menu" />
        <NavButton active={tab === 'orders'} onClick={() => setTab('orders')} icon={Receipt} label="My orders" badge={activeOrders} />
        <NavButton onClick={() => setCallOpen(true)} icon={ConciergeBell} label="Call staff" badge={activeCalls.length} highlight />
      </nav>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        lines={lines}
        restaurant={restaurant}
        cart={cart}
        onPlace={placeOrder}
        placing={placing}
        disabled={suspended}
      />
      <CallStaffModal open={callOpen} onClose={() => setCallOpen(false)} calls={calls} onCall={callStaff} busyType={callBusy} />

      <Modal open={accountOpen} onClose={() => setAccountOpen(false)} title={customerUser ? 'Your account' : 'Optional sign in'} variant="sheet" width="max-w-md">
        <div className="space-y-4 p-5 safe-bottom">
          {customerUser ? (
            <>
              <div className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-stone-50 p-3.5">
                {customerUser.avatarUrl ? (
                  <img src={customerUser.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
                    {customerUser.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-stone-900">{customerUser.name}</p>
                  <p className="truncate text-xs text-stone-500">{customerUser.email}</p>
                </div>
              </div>
              <p className="text-xs text-stone-500">Your name is automatically attached to orders you place at this table.</p>
              <button
                type="button"
                onClick={() => {
                  clearCustomerSession();
                  setAccountOpen(false);
                  toast.info('Signed out — continuing as guest');
                }}
                className="btn-secondary w-full"
              >
                <LogOut size={16} /> Sign out (continue as guest)
              </button>
            </>
          ) : (
            <>
              <p className="text-sm text-stone-600">
                Signing in is <strong>completely optional</strong> — you can order anytime as a guest without logging in. Sign in with Google only if you want your name saved on your orders.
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

function NavButton({ active, onClick, icon: Icon, label, badge, highlight }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-1 flex-col items-center gap-0.5 py-2.5 text-[11px] font-bold transition ${
        active ? 'text-amber-600' : highlight ? 'text-emerald-600' : 'text-stone-500'
      }`}
    >
      <span className="relative">
        <Icon size={22} />
        {badge > 0 && (
          <span className="absolute -right-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] text-white">{badge}</span>
        )}
      </span>
      {label}
    </button>
  );
}
