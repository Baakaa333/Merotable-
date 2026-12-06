import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  ConciergeBell,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Mail,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { ROLE_HOME } from '../lib/format.js';

const PORTALS = {
  staff: {
    label: 'Staff / Waiter',
    icon: ConciergeBell,
    tagline: 'Floor service & guest calls',
    description: 'Claim table requests, deliver ready dishes from the kitchen, and reset tables in real time.',
    panelBg: 'from-emerald-950 via-stone-900 to-stone-950',
    pillActive: 'bg-emerald-500 text-white shadow-sm',
    btnCls: 'btn-success',
    badgeCls: 'bg-emerald-500/20 text-emerald-300',
  },
  kitchen: {
    label: 'Kitchen',
    icon: ChefHat,
    tagline: 'Live Kitchen Display System',
    description: 'Track incoming order tickets with live timers, audio chimes, and one-tap stock toggles.',
    panelBg: 'from-orange-950 via-stone-900 to-stone-950',
    pillActive: 'bg-orange-500 text-white shadow-sm',
    btnCls: 'btn bg-orange-500 text-white shadow-sm hover:bg-orange-600',
    badgeCls: 'bg-orange-500/20 text-orange-300',
  },
  admin: {
    label: 'Admin',
    icon: LayoutDashboard,
    tagline: 'Restaurant control panel',
    description: 'Manage tables & printable QR cards, menu items, live stock, team accounts, and settings.',
    panelBg: 'from-amber-950 via-stone-900 to-stone-950',
    pillActive: 'bg-amber-500 text-white shadow-sm',
    btnCls: 'btn-primary',
    badgeCls: 'bg-amber-500/20 text-amber-300',
  },
};

export default function Login() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { token, user, setSession, logout } = useAuthStore();

  const requested = params.get('role');
  const isSuperAdmin = requested === 'superadmin' || location.state?.from === '/super-admin';
  const initialPortal = PORTALS[requested] ? requested : 'staff';

  const [portal, setPortal] = useState(initialPortal);
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const finishLogin = (data) => {
    setSession(data);
    const from = location.state?.from;
    const home = ROLE_HOME[data.user.role] || '/';
    const allowed = {
      admin: ['/admin', '/kitchen', '/staff'],
      kitchen: ['/kitchen'],
      staff: ['/staff'],
      superadmin: ['/super-admin'],
      customer: ['/'],
    }[data.user.role] || [];
    navigate(from && allowed.some((p) => from.startsWith(p)) ? from : home, { replace: true });
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      finishLogin(data);
    } catch (err) {
      setError(errMsg(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  const handleSuperAdminGoogle = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/google', { credential, mode: 'superadmin' });
      finishLogin(data);
    } catch (err) {
      setError(errMsg(err, 'Google sign-in failed'));
    } finally {
      setLoading(false);
    }
  };

  /* -------------------- Super Admin Google-Only Screen -------------------- */
  if (isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-stone-950 via-stone-900 to-amber-950 px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="flex justify-center">
            <Logo dark size="lg" />
          </div>
          <div className="rounded-3xl border border-white/10 bg-white p-7 shadow-2xl sm:p-9">
            <div className="mb-5 flex items-center gap-3.5">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900 text-amber-400 shadow">
                <ShieldCheck size={24} />
              </span>
              <div>
                <h2 className="text-xl font-bold text-stone-900">Super Admin Portal</h2>
                <p className="text-xs text-stone-500">Google Sign-In is required for platform control.</p>
              </div>
            </div>

            {token && user && (
              <div className="mb-4 space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                <p className="font-medium">
                  {location.state?.switchReason || `Signed in as ${user.name} (${user.role}).`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to={ROLE_HOME[user.role] || '/'} className="btn-primary !px-3 !py-1.5 text-xs">
                    Continue as {user.name} <ArrowRight size={14} />
                  </Link>
                  <button type="button" onClick={logout} className="btn-secondary !px-3 !py-1.5 text-xs">
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              </div>
            )}

            {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

            <GoogleAuthButton onCredential={handleSuperAdminGoogle} label="Sign in with Google" text="signin_with" disabled={loading} />
          </div>
        </div>
      </div>
    );
  }

  /* -------------------- Split-Screen Team Sign-In UI -------------------- */
  const active = PORTALS[portal];
  const ActiveIcon = active.icon;

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-100 px-4 py-8">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xl lg:grid-cols-[1.05fr_1.15fr]">
        {/* Left Role Showcase Panel */}
        <div className={`flex flex-col justify-between bg-gradient-to-br ${active.panelBg} p-8 text-white transition-all duration-300`}>
          <div>
            <Logo dark size="lg" />
            <div className={`mt-10 inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${active.badgeCls}`}>
              <ActiveIcon size={14} /> {active.tagline}
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold leading-snug">
              {active.label} Workspace
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-300">
              {active.description}
            </p>
          </div>

          <div className="mt-10 border-t border-white/10 pt-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">Select workspace</p>
            <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-white/5 p-1.5">
              {Object.entries(PORTALS).map(([key, cfg]) => {
                const Icon = cfg.icon;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setPortal(key)}
                    className={`flex flex-col items-center gap-1 rounded-xl px-2 py-2.5 text-xs font-semibold transition ${
                      portal === key ? cfg.pillActive : 'text-stone-400 hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon size={16} />
                    <span>{key === 'staff' ? 'Staff' : cfg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Sign-In Form */}
        <div className="flex flex-col justify-center p-6 sm:p-10">
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-stone-900">Sign in</h2>
              <p className="mt-1 text-sm text-stone-500">Enter your email and password to open your dashboard.</p>
            </div>

            {token && user && (
              <div className="space-y-2.5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                <p className="font-medium">
                  {location.state?.switchReason || `You are currently signed in as ${user.name} (${user.role}). Sign in below with another account, or confirm to continue.`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to={ROLE_HOME[user.role] || '/'} className="btn-primary !px-3 !py-1.5 text-xs">
                    Continue as {user.name} <ArrowRight size={14} />
                  </Link>
                  <button type="button" onClick={logout} className="btn-secondary !px-3 !py-1.5 text-xs">
                    <LogOut size={14} /> Sign out
                  </button>
                </div>
              </div>
            )}

            {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

            <div>
              <label className="label" htmlFor="email">Email address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="username"
                  placeholder="you@restaurant.com"
                  className="input pl-10"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="label" htmlFor="password">Password</label>
              <div className="relative">
                <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="••••••••"
                  className="input pl-10 pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className={`${active.btnCls} w-full py-3 text-base`}>
              <LogIn size={18} /> {loading ? 'Signing in…' : 'Sign in'}
            </button>

            <Link to="/forgot-password" state={{ email }} className="btn-secondary w-full">
              <KeyRound size={16} /> Forgot password?
            </Link>
          </form>
        </div>
      </div>
    </div>
  );
}
