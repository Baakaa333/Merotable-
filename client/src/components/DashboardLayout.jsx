import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChefHat, ConciergeBell, LayoutDashboard, LogOut, Menu, Volume2, VolumeX, Wifi, WifiOff, X } from 'lucide-react';
import Logo from './Logo.jsx';
import { useAuthStore } from '../store/authStore.js';
import { isSoundUnlocked, onSoundUnlock, unlockAudio } from '../lib/sound.js';

/**
 * Sidebar layout used by Admin / Staff / Kitchen / Super Admin.
 *  - nav:      [{ key, label, icon, to? }]   (use `to` for route links, or `activeKey`/`onSelect` for in-page tabs)
 *  - sidebarExtra: extra node rendered above the footer (e.g. a drawer toggle)
 */
export default function DashboardLayout({ title, nav = [], activeKey, onSelect, connected, sidebarExtra, children, showSound = true }) {
  const { user, restaurant, logout } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(isSoundUnlocked());

  useEffect(() => onSoundUnlock(setSound), []);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const itemCls = (active) =>
    `flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
      active ? 'bg-amber-500 text-white shadow' : 'text-stone-300 hover:bg-white/10 hover:text-white'
    }`;

  const sidebar = (
    <div className="flex h-full flex-col bg-stone-900 p-4">
      <div className="mb-6 flex items-center justify-between">
        <Logo dark />
        <button className="text-stone-400 lg:hidden" onClick={() => setOpen(false)} aria-label="Close menu">
          <X size={20} />
        </button>
      </div>

      {restaurant && (
        <div className="mb-5 rounded-xl bg-white/5 px-3.5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">Restaurant</p>
          <p className="truncate font-semibold text-white">{restaurant.name}</p>
        </div>
      )}

      <nav className="flex flex-1 flex-col gap-1">
        {nav.map(({ key, label, icon: Icon, to }) =>
          to ? (
            <NavLink key={key} to={to} onClick={() => setOpen(false)} className={({ isActive }) => itemCls(isActive)}>
              <Icon size={18} /> {label}
            </NavLink>
          ) : (
            <button
              key={key}
              onClick={() => {
                onSelect?.(key);
                setOpen(false);
              }}
              className={itemCls(activeKey === key)}
            >
              <Icon size={18} /> {label}
            </button>
          )
        )}
        {sidebarExtra}

        {user?.role === 'admin' && (
          <div className="mt-6 border-t border-white/10 pt-4">
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-stone-500">Switch view</p>
            {[
              { to: '/admin', label: 'Admin panel', icon: LayoutDashboard },
              { to: '/kitchen', label: 'Kitchen display', icon: ChefHat },
              { to: '/staff', label: 'Staff floor', icon: ConciergeBell },
            ].map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
                    isActive ? 'bg-white/15 text-amber-400' : 'text-stone-400 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon size={16} /> {label}
              </NavLink>
            ))}
          </div>
        )}
      </nav>

      <div className="mt-4 space-y-2 border-t border-white/10 pt-4">
        {showSound && (
          <button
            onClick={unlockAudio}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-stone-300 hover:bg-white/10"
          >
            {sound ? <Volume2 size={16} className="text-emerald-400" /> : <VolumeX size={16} className="text-amber-400" />}
            {sound ? 'Sound alerts on' : 'Tap to enable sound alerts'}
          </button>
        )}
        {connected !== undefined && (
          <div className="flex items-center gap-2 px-3 text-xs font-semibold text-stone-400">
            {connected ? <Wifi size={16} className="text-emerald-400" /> : <WifiOff size={16} className="text-red-400" />}
            {connected ? 'Live' : 'Reconnecting…'}
          </div>
        )}
        <div className="flex items-center gap-3 px-3 pt-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{user?.name}</p>
            <p className="text-xs capitalize text-stone-400">{user?.role}</p>
          </div>
          <button onClick={handleLogout} title="Log out" className="rounded-lg p-2 text-stone-400 hover:bg-white/10 hover:text-white">
            <LogOut size={18} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="w-72 animate-slide-left">{sidebar}</div>
          <div className="flex-1 bg-black/50" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur lg:px-8">
          <button className="rounded-lg p-2 hover:bg-stone-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <h1 className="text-lg font-bold text-stone-900">{title}</h1>
        </header>
        <main className="p-4 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
