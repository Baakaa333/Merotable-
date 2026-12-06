import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, KeyRound, Mail } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

export default function ForgotPassword() {
  const location = useLocation();
  const navigate = useNavigate();

  const [step, setStep] = useState('request'); // 'request' | 'reset'
  const [email, setEmail] = useState(location.state?.email || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [devCode, setDevCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const requestCode = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      if (data.devResetCode) setDevCode(data.devResetCode);
      setStep('reset');
      toast.success('Reset code generated');
    } catch (err) {
      setError(errMsg(err, 'Could not start password reset'));
    } finally {
      setLoading(false);
    }
  };

  const resetPassword = async (e) => {
    e.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/reset-password', { email, code, newPassword });
      toast.success('Password updated! Please sign in with your new password.');
      navigate('/login', { replace: true, state: { email } });
    } catch (err) {
      setError(errMsg(err, 'Could not reset password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-stone-100 via-white to-amber-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="card p-6 sm:p-8">
          <div className="mb-4 flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <KeyRound size={20} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-stone-900">Reset password</h2>
              <p className="text-xs text-stone-500">
                {step === 'request' ? 'Step 1 of 2 — Enter your account email' : 'Step 2 of 2 — Enter your 6-digit code & new password'}
              </p>
            </div>
          </div>

          {error && <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

          {step === 'request' ? (
            <form onSubmit={requestCode} className="space-y-4">
              <div>
                <label className="label" htmlFor="reset-email">Account email</label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input"
                  placeholder="you@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary w-full py-3">
                <Mail size={18} /> {loading ? 'Sending code…' : 'Send reset code'}
              </button>
            </form>
          ) : (
            <form onSubmit={resetPassword} className="space-y-4">
              {devCode && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-sm text-emerald-900">
                  <p className="font-semibold">Local dev reset code:</p>
                  <p className="mt-0.5 font-mono text-xl font-extrabold tracking-widest text-emerald-700">{devCode}</p>
                </div>
              )}

              <div>
                <label className="label" htmlFor="reset-code">6-digit reset code</label>
                <input
                  id="reset-code"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  className="input font-mono tracking-widest"
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                />
              </div>
              <div>
                <label className="label" htmlFor="new-pw">New password</label>
                <input
                  id="new-pw"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="input"
                  placeholder="Min 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <div>
                <label className="label" htmlFor="new-pw2">Confirm new password</label>
                <input
                  id="new-pw2"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="input"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>
              <button type="submit" disabled={loading} className="btn-success w-full py-3">
                <CheckCircle2 size={18} /> {loading ? 'Updating…' : 'Set new password'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError('');
                }}
                className="btn-ghost w-full text-xs"
              >
                Use a different email
              </button>
            </form>
          )}

          <div className="mt-5 border-t border-stone-100 pt-4 text-center">
            <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-stone-600 hover:text-stone-900">
              <ArrowLeft size={16} /> Back to Sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
