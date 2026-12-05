import { useState } from 'react';
import { LayoutDashboard, LayoutGrid, Settings as SettingsIcon, UtensilsCrossed, Users } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import Overview from './Overview.jsx';
import Tables from './Tables.jsx';
import MenuManager from './MenuManager.jsx';
import Team from './Team.jsx';
import Settings from './Settings.jsx';

const TABS = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard },
  { key: 'tables', label: 'Tables & QR', icon: LayoutGrid },
  { key: 'menu', label: 'Food & Menu', icon: UtensilsCrossed },
  { key: 'team', label: 'Team', icon: Users },
  { key: 'settings', label: 'Settings', icon: SettingsIcon },
];

export default function Admin() {
  const [tab, setTab] = useState('overview');
  const active = TABS.find((t) => t.key === tab) || TABS[0];

  return (
    <DashboardLayout title={active.label} nav={TABS} activeKey={tab} onSelect={setTab} showSound={false}>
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
      {tab === 'tables' && <Tables />}
      {tab === 'menu' && <MenuManager />}
      {tab === 'team' && <Team />}
      {tab === 'settings' && <Settings />}
    </DashboardLayout>
  );
}
