import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { ROLE_HOME } from '../lib/format.js';

const DEMO = [
  { role: 'admin', label: 'Admin', email: 'admin@cozzygarden.com', password: 'Admin@123' },
  { role: 'kitchen', label: 'Kitchen', email: 'kitchen@cozzygarden.com', password: 'Kitchen@123' },
  { role: 'staff', label: 'Staff', email: 'staff@cozzygarden.com', password: 'Staff@123' },
  { role: 'superadmin', label: 'Super Admin', email: 'superadmin@merotable.com', password: 'Super@123' },
];

export default function Login() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { token, user, setSession } = useAuthStore();

  const requestedRole = params.get('role');
  const preset = DEMO.find((d) => d.role === requestedRole);
  const [email, setEmail] = useState(preset?.email || '');
  const [password, setPassword] = useState(preset?.password || '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (preset) {
      setEmail(preset.email);
      setPassword(preset.password);
      setError('');
    }
  }, [preset]);

  const switchingRole = Boolean(token && user && ((requestedRole && requestedRole !== user.role) || location.state?.switchReason));
  if (token && user && !switchingRole) return <Navigate to={ROLE_HOME[user.role] || '/'} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email, password });
      setSession(data);
      const from = location.state?.from;
      const home = ROLE_HOME[data.user.role] || '/';
      const allowed = {
        admin: ['/admin', '/kitchen', '/staff'],
        kitchen: ['/kitchen'],
        staff: ['/staff'],
        superadmin: ['/super-admin'],
      }[data.user.role] || [];
      navigate(from && allowed.some((p) => from.startsWith(p)) ? from : home, { replace: true });
    } catch (err) {
      setError(errMsg(err, 'Login failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amber-50 via-white to-emerald-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6 sm:p-8">
          <div>
            <h2 className="text-xl font-bold text-stone-900">Team sign in</h2>
            <p className="text-sm text-stone-500">Admins, kitchen and floor staff.</p>
          </div>

          {switchingRole && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
              <p className="font-medium">
                {location.state?.switchReason || `Currently signed in as ${user.name} (${user.role}). Sign in below to switch account.`}
              </p>
              <Link to={ROLE_HOME[user.role] || '/'} className="mt-1 inline-block text-xs font-bold text-amber-700 underline">
                Return to {user.role} dashboard
              </Link>
            </div>
          )}

          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label className="label" htmlFor="password">Password</label>
            <input id="password" type="password" required autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" disabled={loading} className="btn-primary w-full">
            <LogIn size={18} /> {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="mt-5 rounded-2xl border border-dashed border-amber-300 bg-amber-50/60 p-4">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-amber-700">Demo accounts (after running the seed)</p>
          <div className="flex flex-wrap gap-2">
            {DEMO.map((d) => (
              <button
                key={d.role}
                type="button"
                onClick={() => {
                  setEmail(d.email);
                  setPassword(d.password);
                }}
                className="rounded-full border border-amber-300 bg-white px-3 py-1 text-xs font-semibold text-amber-800 hover:bg-amber-100"
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
