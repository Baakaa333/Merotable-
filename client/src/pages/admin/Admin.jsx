import { useState } from 'react';
import { KeyRound, LayoutDashboard, LayoutGrid, Moon, ReceiptText, Settings as SettingsIcon, Sun, UtensilsCrossed, Users } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import Modal from '../../components/Modal.jsx';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { playChime } from '../../lib/sound.js';
import { formatTime } from '../../lib/format.js';
import Overview from './Overview.jsx';
import TableBills from './TableBills.jsx';
import Tables from './Tables.jsx';
import MenuManager from './MenuManager.jsx';
import Team from './Team.jsx';
import Settings from './Settings.jsx';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'bills', label: 'Table Bills', icon: ReceiptText },
  { key: 'tables', label: 'Tables & QR', icon: LayoutGrid },
  { key: 'menu', label: 'Food & Menu', icon: UtensilsCrossed },
  { key: 'team', label: 'Team', icon: Users },
  { key: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function Admin() {
  const token = useAuthStore((s) => s.token);
  const restaurant = useAuthStore((s) => s.restaurant);
  const setRestaurant = useAuthStore((s) => s.setRestaurant);

  const [tab, setTab] = useState('overview');
  const [dayBusy, setDayBusy] = useState(false);
  const [pinAction, setPinAction] = useState(null); // null | 'start' | 'end'
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const active = TABS.find((t) => t.key === tab) || TABS[0];

  const isDayOpen = Boolean(restaurant?.isDayOpen);

  const { connected } = useSocket({
    token,
    events: {
      'order:new': ({ order }) => {
        playChime();
        const summary = order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
        toast.info(`New order — ${order.tableNumber}: ${summary}`);
      },
      'restaurant:day_updated': (payload) => {
        if (restaurant) setRestaurant({ ...restaurant, ...payload });
      },
    },
  });

  const openPinPrompt = (action) => {
    setPin('');
    setPinError('');
    setPinAction(action);
  };

  const submitDayPin = async (e) => {
    e.preventDefault();
    if (!pinAction) return;
    setDayBusy(true);
    setPinError('');
    try {
      const endpoint = pinAction === 'start' ? '/admin/day/start' : '/admin/day/end';
      const { data } = await api.post(endpoint, { pin });
      setRestaurant({
        ...restaurant,
        isDayOpen: data.restaurant.isDayOpen,
        dayStartedAt: data.restaurant.dayStartedAt,
        dayEndedAt: data.restaurant.dayEndedAt,
      });
      setPinAction(null);
      setPin('');
      if (pinAction === 'start') toast.success('Day started! Guests can now place orders.');
      else toast.info('Day ended — daily orders & revenue saved to Daily History.');
    } catch (err) {
      setPinError(errMsg(err, 'Invalid PIN'));
    } finally {
      setDayBusy(false);
    }
  };

  return (
    <DashboardLayout title={active.label} nav={TABS} activeKey={tab} onSelect={setTab} connected={connected} showSound>
      {/* Service Day Control Bar — Start / End the Day */}
      <div
        className={`mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 shadow-sm ${
          isDayOpen ? 'border-emerald-200 bg-emerald-50/80' : 'border-amber-200 bg-amber-50/80'
        }`}
      >
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl ${
              isDayOpen ? 'bg-emerald-600 text-white' : 'bg-amber-500 text-white'
            }`}
          >
            {isDayOpen ? <Sun size={20} /> : <Moon size={20} />}
          </span>
          <div>
            <p className="text-sm font-extrabold text-stone-900">
              {isDayOpen ? 'Day Started — Accepting Orders' : 'Day Not Started — Ordering Closed'}
            </p>
            <p className="text-xs text-stone-600">
              {isDayOpen
                ? restaurant?.dayStartedAt
                  ? `Service opened at ${formatTime(restaurant.dayStartedAt)}`
                  : 'Customers can currently place orders from table QR codes.'
                : 'Click "Start the Day" to allow customers to place orders.'}
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={dayBusy || isDayOpen}
            onClick={() => openPinPrompt('start')}
            className="btn-success !px-4 !py-2 text-xs"
          >
            <Sun size={15} /> Start the Day
          </button>
          <button
            type="button"
            disabled={dayBusy || !isDayOpen}
            onClick={() => openPinPrompt('end')}
            className="btn-danger !px-4 !py-2 text-xs"
          >
            <Moon size={15} /> End the Day
          </button>
        </div>
      </div>
      {/* Always-visible tab strip so Tables & Food management are 1 click away even on narrow screens */}
      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-3">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? 'bg-amber-500 text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <Overview onNavigateTab={setTab} />}
      {tab === 'bills' && <TableBills />}
      {tab === 'tables' && <Tables />}
      {tab === 'menu' && <MenuManager />}
      {tab === 'team' && <Team />}
      {tab === 'settings' && <Settings />}

      <Modal
        open={Boolean(pinAction)}
        onClose={() => !dayBusy && setPinAction(null)}
        title={pinAction === 'start' ? 'Enter PIN to Start the Day' : 'Enter PIN to End the Day'}
        width="max-w-sm"
      >
        <form onSubmit={submitDayPin} className="space-y-4 p-5">
          <p className="text-sm text-stone-600">
            {pinAction === 'start'
              ? 'Enter your day control PIN to open ordering for customers.'
              : 'Enter your day control PIN to close ordering and archive today’s orders & revenue to Daily History.'}
          </p>

          {pinError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">
              {pinError}
            </div>
          )}

          <div>
            <label className="label" htmlFor="day-pin">Security PIN</label>
            <div className="relative">
              <KeyRound size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                id="day-pin"
                type="password"
                inputMode="numeric"
                autoFocus
                required
                minLength={4}
                maxLength={6}
                placeholder="••••"
                className="input pl-10 font-mono text-lg tracking-[0.4em]"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <p className="mt-1.5 text-[11px] text-stone-400">Default PIN is 1234. You can change it anytime in Settings.</p>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button type="button" disabled={dayBusy} onClick={() => setPinAction(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={dayBusy || pin.length < 4}
              className={pinAction === 'start' ? 'btn-success' : 'btn bg-red-600 text-white shadow-sm hover:bg-red-700'}
            >
              {dayBusy ? 'Verifying…' : pinAction === 'start' ? 'Start the Day' : 'End the Day'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
