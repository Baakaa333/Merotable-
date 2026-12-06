import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, LogIn, Store, UserPlus } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { toast } from '../store/toastStore.js';

const HIGHLIGHTS = [
  'Instant table QR codes — guests order with zero login',
  'Live Kitchen Display & Waiter Call alerts over Socket.io',
  'Full menu, stock, team & billing control from one dashboard',
];

export default function Signup() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);

  const [form, setForm] = useState({
    restaurantName: '',
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    currency: 'NPR',
    taxPercent: 13,
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register', {
        restaurantName: form.restaurantName,
        name: form.name,
        email: form.email,
        password: form.password,
        currency: form.currency,
        taxPercent: Number(form.taxPercent),
      });
      setSession(data);
      toast.success(`Welcome to MeroTable, ${data.restaurant.name}!`);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(errMsg(err, 'Could not create account'));
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignup = async (credential) => {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/google', {
        credential,
        mode: 'signup',
        restaurantName: form.restaurantName,
        currency: form.currency,
        taxPercent: Number(form.taxPercent),
      });
      setSession(data);
      toast.success(`Welcome to MeroTable${data.restaurant ? `, ${data.restaurant.name}` : ''}!`);
      navigate(data.user.role === 'admin' ? '/admin' : '/', { replace: true });
    } catch (err) {
      setError(errMsg(err, 'Google sign-up failed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-4 py-10">
      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xl lg:grid-cols-[1fr_1.25fr]">
        {/* Left brand panel — distinct split layout from Sign In */}
        <div className="flex flex-col justify-between bg-stone-900 p-8 text-white">
          <div>
            <Logo dark size="lg" />
            <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-300">
              <Store size={14} /> Restaurant onboarding
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold leading-snug">
              Launch your digital QR menu in minutes.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-stone-400">
              Create your restaurant workspace and get instant access to table QR cards, food management, kitchen tickets, and staff alerts.
            </p>
            <ul className="mt-6 space-y-3 text-sm text-stone-200">
              {HIGHLIGHTS.map((text) => (
                <li key={text} className="flex items-start gap-2.5">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-400" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-8 border-t border-white/10 pt-5 text-sm text-stone-400">
            Already have an account?{' '}
            <Link to="/login" className="inline-flex items-center gap-1 font-bold text-amber-400 hover:text-amber-300">
              <LogIn size={14} /> Sign in
            </Link>
          </div>
        </div>

        {/* Right sign-up form */}
        <form onSubmit={submit} className="space-y-4 p-6 sm:p-8">
          <div>
            <h2 className="text-2xl font-bold text-stone-900">Create your account</h2>
            <p className="mt-1 text-sm text-stone-500">Set up your restaurant and owner login.</p>
          </div>

          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

          <div>
            <label className="label" htmlFor="rname">Restaurant name</label>
            <input id="rname" required className="input" placeholder="e.g. Himalayan Bistro" value={form.restaurantName} onChange={set('restaurantName')} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label" htmlFor="currency">Currency</label>
              <input id="currency" required maxLength={8} className="input uppercase" value={form.currency} onChange={set('currency')} />
            </div>
            <div>
              <label className="label" htmlFor="tax">Tax (%)</label>
              <input id="tax" required type="number" min="0" max="100" step="any" className="input" value={form.taxPercent} onChange={set('taxPercent')} />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="name">Your full name</label>
            <input id="name" required className="input" placeholder="e.g. Aarav Shrestha" value={form.name} onChange={set('name')} />
          </div>

          <div>
            <label className="label" htmlFor="email">Email</label>
            <input id="email" type="email" required autoComplete="email" className="input" placeholder="owner@restaurant.com" value={form.email} onChange={set('email')} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pw">Password</label>
              <input id="pw" type="password" required minLength={6} autoComplete="new-password" className="input" placeholder="Min 6 characters" value={form.password} onChange={set('password')} />
            </div>
            <div>
              <label className="label" htmlFor="pw2">Confirm password</label>
              <input id="pw2" type="password" required minLength={6} autoComplete="new-password" className="input" placeholder="Re-enter password" value={form.confirmPassword} onChange={set('confirmPassword')} />
            </div>
          </div>

          <button type="submit" disabled={loading} className="btn-success w-full py-3">
            <UserPlus size={18} /> {loading ? 'Creating workspace…' : 'Create restaurant account'}
          </button>

          <div className="relative py-1">
            <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-stone-200" /></div>
            <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2.5 font-semibold text-stone-400">or</span></div>
          </div>

          <GoogleAuthButton onCredential={handleGoogleSignup} label="Sign up with Google" text="signup_with" disabled={loading} />

          <p className="text-center text-xs text-stone-500 lg:hidden">
            Already have an account?{' '}
            <Link to="/login" className="font-bold text-amber-600 underline">Sign in</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
