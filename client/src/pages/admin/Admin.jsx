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
  { key: 'bills', label: 'Table bills', icon: ReceiptText },
  { key: 'tables', label: 'Tables & QR', icon: LayoutGrid },
  { key: 'menu', label: 'Menu', icon: UtensilsCrossed },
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
      if (pinAction === 'start') toast.success('Service day started. Guests can now place orders.');
      else toast.info('Service day closed and archived to daily history.');
    } catch (err) {
      setPinError(errMsg(err, 'Invalid PIN'));
    } finally {
      setDayBusy(false);
    }
  };

  return (
    <DashboardLayout
      title={active.label}
      nav={TABS}
      activeKey={tab}
      onSelect={setTab}
      connected={connected}
      showSound
    >
      {/* Service Day Control Bar */}
      <div className="card mb-5 flex flex-wrap items-center justify-between gap-3.5 px-4 py-3.5 sm:mb-6 sm:gap-4 sm:px-5 sm:py-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${isDayOpen ? 'bg-[#15803d]' : 'bg-[#6b6b6b]'}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <p className="text-sm font-medium text-[#111111]">
              {isDayOpen ? 'Service open — accepting table orders' : 'Service closed — ordering paused'}
            </p>
            <p className="text-xs text-[#6b6b6b]">
              {isDayOpen
                ? restaurant?.dayStartedAt
                  ? `Opened at ${formatTime(restaurant.dayStartedAt)}`
                  : 'Guests can place orders from table QR codes.'
                : 'Start the day to allow guests to place orders.'}
            </p>
          </div>
        </div>

        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            disabled={dayBusy || isDayOpen}
            onClick={() => openPinPrompt('start')}
            className="btn-success flex-1 btn-sm sm:flex-none"
          >
            <Sun size={14} strokeWidth={1.5} /> Start day
          </button>
          <button
            type="button"
            disabled={dayBusy || !isDayOpen}
            onClick={() => openPinPrompt('end')}
            className="btn-danger flex-1 btn-sm sm:flex-none"
          >
            <Moon size={14} strokeWidth={1.5} /> End day
          </button>
        </div>
      </div>

      {/* Compact tab bar only on mobile/tablet where sidebar is collapsed */}
      <div className="no-scrollbar -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:mb-6 sm:px-0 lg:hidden">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              tab === key
                ? 'bg-[#111111] text-white'
                : 'bg-[#f5f5f5] text-[#525252] hover:bg-[#e5e5e5] hover:text-[#111111]'
            }`}
          >
            <Icon size={14} strokeWidth={1.5} /> {label}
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
        title={pinAction === 'start' ? 'Start service day' : 'End service day'}
        width="max-w-sm"
      >
        <form onSubmit={submitDayPin} className="space-y-4 p-5">
          <p className="text-sm leading-relaxed text-[#525252]">
            {pinAction === 'start'
              ? 'Enter your security PIN to open table ordering.'
              : 'Enter your security PIN to close ordering and archive today’s revenue to daily history.'}
          </p>

          {pinError && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#b91c1c]">
              {pinError}
            </div>
          )}

          <div>
            <label className="label" htmlFor="day-pin">Security PIN</label>
            <div className="relative">
              <KeyRound size={15} strokeWidth={1.5} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b6b6b]" />
              <input
                id="day-pin"
                type="password"
                inputMode="numeric"
                autoFocus
                required
                minLength={4}
                maxLength={6}
                placeholder="••••"
                className="input pl-9 font-mono text-base tracking-[0.35em]"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
            </div>
            <p className="mt-1.5 text-xs text-[#6b6b6b]">Default PIN is 1234. You can change it in Settings.</p>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <button type="button" disabled={dayBusy} onClick={() => setPinAction(null)} className="btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={dayBusy || pin.length < 4}
              className={pinAction === 'start' ? 'btn-success' : 'btn bg-[#b91c1c] text-white hover:bg-[#991b1b]'}
            >
              {dayBusy ? 'Verifying…' : pinAction === 'start' ? 'Start day' : 'End day'}
            </button>
          </div>
        </form>
      </Modal>
    </DashboardLayout>
  );
}
