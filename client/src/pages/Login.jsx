import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, KeyRound, LogIn, LogOut, UserPlus } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { ROLE_HOME } from '../lib/format.js';

export default function Login() {
  const location = useLocation();
  const navigate = useNavigate();
  const { token, user, setSession, logout } = useAuthStore();

  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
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

  const handleGoogle = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/google', { credential, mode: 'team' });
      finishLogin(data);
    } catch (err) {
      setError(errMsg(err, 'Google sign-in failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amber-50 via-cream to-stone-100 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>

        <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">Welcome back</h2>
            <p className="mt-1 text-sm text-stone-500">Sign in to your MeroTable account.</p>
          </div>

          {token && user && (
            <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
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
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="username" placeholder="you@restaurant.com" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>

          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required autoComplete="current-password" placeholder="••••••••" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>

          <button type="submit" disabled={loading} className="btn-primary w-full py-3">
            <LogIn size={18} /> {loading ? 'Signing in…' : 'Sign in'}
          </button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-stone-200" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2.5 font-semibold text-stone-400">or</span></div>
          </div>

          <GoogleAuthButton onCredential={handleGoogle} label="Sign in with Google" text="signin_with" disabled={loading} />

          <Link to="/forgot-password" state={{ email }} className="btn-secondary w-full">
            <KeyRound size={16} /> Forgot password?
          </Link>
        </form>

        <div className="mt-5 flex items-center justify-between rounded-2xl border border-stone-200 bg-white/80 px-5 py-4 text-sm">
          <span className="text-stone-600">New restaurant on MeroTable?</span>
          <Link to="/signup" className="inline-flex items-center gap-1.5 font-bold text-emerald-700 hover:text-emerald-800">
            <UserPlus size={16} /> Sign up
          </Link>
        </div>
      </div>
    </div>
  );
}
