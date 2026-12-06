import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, ShieldCheck, UserPlus, UtensilsCrossed } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import GoogleAuthButton from '../components/GoogleAuthButton.jsx';
import { FullPageSpinner } from '../components/ui.jsx';
import api, { errMsg } from '../lib/api.js';
import { useAuthStore } from '../store/authStore.js';
import { ROLE_HOME } from '../lib/format.js';
import { toast } from '../store/toastStore.js';

export default function StaffJoin() {
  const { slug, joinToken } = useParams();
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);

  const [loading, setLoading] = useState(true);
  const [restaurant, setRestaurant] = useState(null);
  const [loadError, setLoadError] = useState('');

  const [form, setForm] = useState({ name: '', email: '', password: '', confirmPassword: '' });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [pendingMessage, setPendingMessage] = useState('');

  useEffect(() => {
    api
      .get(`/auth/join/${slug}/${joinToken}`)
      .then(({ data }) => setRestaurant(data.restaurant))
      .catch((err) => setLoadError(errMsg(err, 'This staff QR link is not valid.')))
      .finally(() => setLoading(false));
  }, [slug, joinToken]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submitEmail = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password !== form.confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setSubmitting(true);
    try {
      const { data } = await api.post(`/auth/join/${slug}/${joinToken}`, {
        name: form.name,
        email: form.email,
        password: form.password,
      });
      setPendingMessage(data.message);
      toast.success('Account created — awaiting Admin verification');
    } catch (err) {
      setError(errMsg(err, 'Could not create your staff account'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogle = async (credential) => {
    setError('');
    setSubmitting(true);
    try {
      const { data } = await api.post(`/auth/join/${slug}/${joinToken}/google`, { credential });
      if (data.pending) {
        setPendingMessage(data.message);
        toast.success('Request sent with Google — awaiting Admin verification');
      } else if (data.token && data.user) {
        setSession(data);
        toast.success(`Welcome back, ${data.user.name}!`);
        navigate(ROLE_HOME[data.user.role] || '/staff', { replace: true });
      }
    } catch (err) {
      setError(errMsg(err, 'Google sign-up failed'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <FullPageSpinner />;

  if (loadError || !restaurant) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-6 text-center">
        <UtensilsCrossed size={40} className="mb-4 text-amber-400" />
        <h1 className="text-xl font-bold text-stone-900">Invalid staff QR code</h1>
        <p className="mt-2 max-w-sm text-sm text-stone-500">{loadError || 'Ask your restaurant Admin for the current Staff Join QR.'}</p>
        <Link to="/login" className="btn-primary mt-6">Go to Sign in</Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-amber-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="card overflow-hidden">
          <div className="bg-stone-900 px-6 py-5 text-white">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
              <ShieldCheck size={14} /> Staff onboarding
            </span>
            <h1 className="mt-2 font-display text-2xl font-bold leading-tight">Join {restaurant.name}</h1>
            <p className="mt-1 text-xs text-stone-400">
              Create your staff ID below. Your restaurant Admin will verify you and assign your role (Waiter / Kitchen).
            </p>
          </div>

          {pendingMessage ? (
            <div className="space-y-4 p-6 text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
                <Clock size={28} />
              </span>
              <h2 className="text-xl font-bold text-stone-900">Waiting for Admin approval</h2>
              <p className="text-sm leading-relaxed text-stone-600">{pendingMessage}</p>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-left text-xs text-emerald-800">
                <p className="flex items-center gap-1.5 font-semibold">
                  <CheckCircle2 size={14} /> What happens next?
                </p>
                <p className="mt-1">Once your Admin clicks <strong>Verify &amp; Approve</strong> in Admin → Team, sign in at the Login page to open your Kitchen or Staff dashboard.</p>
              </div>
              <Link to="/login" className="btn-primary w-full">Go to Sign in</Link>
            </div>
          ) : (
            <div className="space-y-4 p-6">
              {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wide text-stone-500">Fastest — use Google</p>
                <GoogleAuthButton onCredential={handleGoogle} label="Create staff ID with Google" text="signup_with" disabled={submitting} />
              </div>

              <div className="relative py-1">
                <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-stone-200" /></div>
                <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2.5 font-semibold text-stone-400">or with email</span></div>
              </div>

              <form onSubmit={submitEmail} className="space-y-3.5">
                <div>
                  <label className="label" htmlFor="sname">Full name</label>
                  <input id="sname" required className="input" placeholder="e.g. Sita Gurung" value={form.name} onChange={set('name')} />
                </div>
                <div>
                  <label className="label" htmlFor="semail">Email</label>
                  <input id="semail" type="email" required autoComplete="email" className="input" placeholder="staff@email.com" value={form.email} onChange={set('email')} />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="spw">Password</label>
                    <input id="spw" type="password" required minLength={6} autoComplete="new-password" className="input" placeholder="Min 6 chars" value={form.password} onChange={set('password')} />
                  </div>
                  <div>
                    <label className="label" htmlFor="spw2">Confirm</label>
                    <input id="spw2" type="password" required minLength={6} autoComplete="new-password" className="input" placeholder="Re-enter" value={form.confirmPassword} onChange={set('confirmPassword')} />
                  </div>
                </div>
                <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
                  <UserPlus size={18} /> {submitting ? 'Submitting…' : 'Create staff ID'}
                </button>
              </form>

              <p className="text-center text-xs text-stone-500">
                Already verified?{' '}
                <Link to="/login" className="font-bold text-amber-600 underline">Sign in</Link>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
