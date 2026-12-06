import { useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ChefHat,
  ConciergeBell,
  Eye,
  EyeOff,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { ROLE_HOME } from '../lib/format.js';

const PORTALS = {
  staff: {
    label: 'Staff',
    icon: ConciergeBell,
    description: 'Claim guest calls, serve ready dishes, and clear tables.',
  },
  kitchen: {
    label: 'Kitchen',
    icon: ChefHat,
    description: 'Manage incoming order tickets and item availability.',
  },
  admin: {
    label: 'Admin',
    icon: LayoutDashboard,
    description: 'Configure tables, QR cards, menu items, bills, and team.',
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
      setError(errMsg(err, 'Sign-in failed'));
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

  if (isSuperAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center overflow-x-clip bg-[#fafafa] px-4 py-8 sm:px-6 sm:py-12">
        <div className="w-full min-w-0 max-w-[400px] animate-copy-in space-y-6">
          <div className="flex justify-center">
            <Logo size="lg" />
          </div>

          <div className="card min-w-0 p-5 sm:p-8">
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#f5f5f5] text-[#525252]">
                <ShieldCheck size={18} strokeWidth={1.5} />
              </span>
              <div className="min-w-0">
                <h1 className="text-lg font-medium text-[#111111]">Platform admin</h1>
                <p className="text-xs text-[#6b6b6b]">Google Sign-In is required for super admin access</p>
              </div>
            </div>

            {token && user && (
              <div className="mb-5 space-y-3 rounded-xl border border-[#111111]/10 bg-[#fafafa] p-4 text-xs text-[#525252]">
                <p className="break-words">{location.state?.switchReason || `Signed in as ${user.name} (${user.role}).`}</p>
                <div className="flex flex-wrap gap-2">
                  <Link to={ROLE_HOME[user.role] || '/'} className="btn-primary btn-sm min-h-[36px]">
                    Continue as {user.name} <ArrowRight size={14} strokeWidth={1.5} />
                  </Link>
                  <button type="button" onClick={logout} className="btn-secondary btn-sm min-h-[36px]">
                    <LogOut size={14} strokeWidth={1.5} /> Sign out
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 break-words rounded-[10px] border border-[#b91c1c]/20 bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b91c1c]">
                {error}
              </div>
            )}

            <div className="max-w-full overflow-x-auto">
              <GoogleAuthButton onCredential={handleSuperAdminGoogle} label="Sign in with Google" text="signin_with" disabled={loading} />
            </div>
          </div>
        </div>
      </div>
    );
  }

  const active = PORTALS[portal];

  return (
    <div className="flex min-h-screen items-center justify-center overflow-x-clip bg-[#fafafa] px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full min-w-0 max-w-[420px] animate-copy-in space-y-6">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="card min-w-0 p-5 sm:p-8">
          <div className="mb-6">
            <h1 className="text-2xl font-medium text-[#111111]">Sign in</h1>
            <p className="mt-1 text-sm text-[#6b6b6b]">{active.description}</p>
          </div>

          <div className="mb-6 grid grid-cols-3 gap-1 rounded-[10px] bg-[#f5f5f5] p-1" role="tablist" aria-label="Workspace">
            {Object.entries(PORTALS).map(([key, cfg]) => {
              const Icon = cfg.icon;
              const selected = portal === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setPortal(key)}
                  className={`flex min-h-[40px] min-w-0 items-center justify-center gap-1 rounded-md px-1.5 text-xs font-medium transition-colors sm:gap-1.5 sm:px-2 ${
                    selected
                      ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(31,27,22,0.06)]'
                      : 'text-[#525252] hover:text-[#111111]'
                  }`}
                >
                  <Icon size={15} strokeWidth={1.5} className={`shrink-0 ${selected ? 'text-[#c1121f]' : ''}`} />
                  <span className="truncate">{cfg.label}</span>
                </button>
              );
            })}
          </div>

          <form onSubmit={submit} className="space-y-4">
            {token && user && (
              <div className="space-y-3 rounded-xl border border-[#111111]/10 bg-[#fafafa] p-4 text-xs text-[#525252]">
                <p className="break-words">
                  {location.state?.switchReason || `Signed in as ${user.name} (${user.role}). Sign in below to switch accounts.`}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link to={ROLE_HOME[user.role] || '/'} className="btn-primary btn-sm min-h-[36px]">
                    Continue as {user.name} <ArrowRight size={14} strokeWidth={1.5} />
                  </Link>
                  <button type="button" onClick={logout} className="btn-secondary btn-sm min-h-[36px]">
                    <LogOut size={14} strokeWidth={1.5} /> Sign out
                  </button>
                </div>
              </div>
            )}

            {error && (
              <div className="break-words rounded-[10px] border border-[#b91c1c]/20 bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b91c1c]">
                {error}
              </div>
            )}

            <div>
              <label className="label" htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                required
                autoComplete="username"
                placeholder="you@restaurant.com"
                className="input h-11"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="text-[13px] font-medium text-[#525252]" htmlFor="password">Password</label>
                <Link
                  to="/forgot-password"
                  state={{ email }}
                  className="text-xs font-medium text-[#525252] transition-colors hover:text-[#c1121f]"
                >
                  Forgot password
                </Link>
              </div>
              <div className="relative">
                <input
                  id="password"
                  type={showPw ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter password"
                  className="input h-11 pr-11"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-[#6b6b6b] transition-colors hover:text-[#111111]"
                >
                  {showPw ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
              {loading ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
