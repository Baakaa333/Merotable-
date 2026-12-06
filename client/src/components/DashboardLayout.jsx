import { useEffect, useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { ChefHat, ConciergeBell, LayoutDashboard, LogOut, Menu, Volume2, VolumeX, X } from 'lucide-react';
import Logo from './Logo.jsx';
import { LiveDot } from './ui.jsx';
import { useAuthStore } from '../store/authStore.js';
import { isSoundUnlocked, onSoundUnlock, unlockAudio } from '../lib/sound.js';

export default function DashboardLayout({ title, nav = [], activeKey, onSelect, connected, sidebarExtra, headerRight, children, showSound = true }) {
  const { user, restaurant, logout } = useAuthStore();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [sound, setSound] = useState(isSoundUnlocked());

  useEffect(() => onSoundUnlock(setSound), []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const itemCls = (active) =>
    `flex h-9 w-full items-center gap-2.5 rounded-[10px] px-3 text-sm font-medium transition-colors duration-150 ${
      active
        ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(31,27,22,0.05)] ring-1 ring-[#111111]/10'
        : 'text-[#525252] hover:bg-[#f5f5f5] hover:text-[#111111]'
    }`;

  const sidebar = (
    <div className="flex h-full flex-col overflow-y-auto border-r border-[#111111]/[0.08] bg-[#f5f5f5] p-4">
      <div className="mb-6 flex items-center justify-between px-1">
        <Logo />
        <button
          type="button"
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#6b6b6b] hover:bg-[#e5e5e5]/70 hover:text-[#111111] lg:hidden"
          onClick={() => setOpen(false)}
          aria-label="Close navigation"
        >
          <X size={18} strokeWidth={1.5} />
        </button>
      </div>

      {restaurant && (
        <div className="mb-6 rounded-xl border border-[#111111]/[0.08] bg-[#ffffff] px-3 py-2.5">
          <p className="text-xs text-[#6b6b6b]">Workspace</p>
          <p className="truncate text-sm font-medium text-[#111111]">{restaurant.name}</p>
        </div>
      )}

      <nav className="flex flex-1 flex-col gap-1" aria-label="Primary">
        {nav.map(({ key, label, icon: Icon, to }) =>
          to ? (
            <NavLink key={key} to={to} onClick={() => setOpen(false)} className={({ isActive }) => itemCls(isActive)}>
              <Icon size={16} strokeWidth={1.5} className="shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ) : (
            <button
              key={key}
              type="button"
              onClick={() => {
                onSelect?.(key);
                setOpen(false);
              }}
              className={itemCls(activeKey === key)}
            >
              <Icon size={16} strokeWidth={1.5} className="shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          )
        )}
        {sidebarExtra}

        {user?.role === 'admin' && (
          <div className="mt-6 border-t border-[#111111]/[0.08] pt-6">
            <p className="mb-2 px-3 text-xs font-medium text-[#6b6b6b]">Switch view</p>
            <div className="flex flex-col gap-1">
              {[
                { to: '/admin', label: 'Admin panel', icon: LayoutDashboard },
                { to: '/kitchen', label: 'Kitchen display', icon: ChefHat },
                { to: '/staff', label: 'Staff floor', icon: ConciergeBell },
              ].map(({ to, label, icon: Icon }) => (
                <NavLink
                  key={to}
                  to={to}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) => itemCls(isActive)}
                >
                  <Icon size={16} strokeWidth={1.5} className="shrink-0" />
                  <span className="truncate">{label}</span>
                </NavLink>
              ))}
            </div>
          </div>
        )}
      </nav>

      <div className="mt-4 space-y-2 border-t border-[#111111]/[0.08] pt-4">
        {showSound && (
          <button
            type="button"
            onClick={unlockAudio}
            className="flex h-9 w-full items-center gap-2.5 rounded-[10px] px-3 text-xs font-medium text-[#525252] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111]"
          >
            {sound ? (
              <Volume2 size={16} strokeWidth={1.5} className="shrink-0 text-[#15803d]" />
            ) : (
              <VolumeX size={16} strokeWidth={1.5} className="shrink-0 text-[#6b6b6b]" />
            )}
            <span>{sound ? 'Sound alerts on' : 'Enable sound alerts'}</span>
          </button>
        )}

        {connected !== undefined && (
          <div className="flex h-8 items-center gap-2.5 px-3 text-xs text-[#525252]">
            <LiveDot tone={connected ? 'live' : 'danger'} pulse={connected} />
            <span>{connected ? 'Live sync' : 'Reconnecting…'}</span>
          </div>
        )}

        <div className="flex items-center gap-2.5 px-3 pt-1">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-[#111111]">{user?.name}</p>
            <p className="text-xs capitalize text-[#6b6b6b]">{user?.role}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6b6b6b] transition-colors hover:bg-[#f5f5f5] hover:text-[#111111]"
          >
            <LogOut size={16} strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#fafafa] lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 lg:block">{sidebar}</aside>

      {open && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="h-full w-[min(82vw,288px)] shrink-0 animate-fade-in">{sidebar}</div>
          <div className="flex-1 bg-[#111111]/35 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
        </div>
      )}

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[#111111]/[0.08] bg-[#fafafa]/90 px-3 backdrop-blur-md sm:gap-3 sm:px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#525252] hover:bg-[#f5f5f5] hover:text-[#111111] lg:hidden"
              onClick={() => setOpen(true)}
              aria-label="Open navigation"
              aria-expanded={open}
            >
              <Menu size={18} strokeWidth={1.5} />
            </button>
            <h1 className="truncate text-base font-medium text-[#111111]">{title}</h1>
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </header>
        <main className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
