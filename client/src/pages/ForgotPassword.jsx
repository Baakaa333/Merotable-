import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

export default function ForgotPassword() {
  const location = useLocation();
  const navigate = useNavigate();

  const [step, setStep] = useState('request');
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
      toast.success('Password updated. Sign in with your new password.');
      navigate('/login', { replace: true, state: { email } });
    } catch (err) {
      setError(errMsg(err, 'Could not reset password'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center overflow-x-clip bg-[#fafafa] px-4 py-8 sm:px-6 sm:py-12">
      <div className="w-full min-w-0 max-w-[400px] animate-copy-in space-y-6">
        <div className="flex justify-center">
          <Logo size="lg" />
        </div>

        <div className="card min-w-0 p-5 sm:p-8">
          <div className="mb-6">
            <h1 className="text-xl font-medium text-[#111111]">Reset password</h1>
            <p className="mt-1 text-sm text-[#6b6b6b]">
              {step === 'request'
                ? 'Enter your account email to receive a 6-digit code'
                : 'Enter the 6-digit code and choose a new password'}
            </p>
          </div>

          {error && (
            <div className="mb-4 break-words rounded-[10px] border border-[#b91c1c]/20 bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b91c1c]">
              {error}
            </div>
          )}

          {step === 'request' ? (
            <form onSubmit={requestCode} className="space-y-4">
              <div>
                <label className="label" htmlFor="reset-email">Account email</label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  autoComplete="email"
                  className="input h-11"
                  placeholder="you@restaurant.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
                {loading ? 'Sending code…' : 'Send reset code'}
              </button>
            </form>
          ) : (
            <form onSubmit={resetPassword} className="space-y-4">
              {devCode && (
                <div className="rounded-xl border border-[#15803d]/20 bg-[#ebf7ef] px-4 py-3">
                  <p className="text-xs font-medium text-[#15803d]">Development reset code</p>
                  <p className="mt-1 break-all font-mono text-xl font-medium tracking-[0.2em] tabular-nums text-[#111111]">
                    {devCode}
                  </p>
                </div>
              )}

              <div>
                <label className="label" htmlFor="reset-code">6-digit code</label>
                <input
                  id="reset-code"
                  required
                  inputMode="numeric"
                  maxLength={6}
                  className="input h-11 font-mono tracking-[0.25em] tabular-nums"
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
                  className="input h-11"
                  placeholder="Minimum 6 characters"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>

              <div>
                <label className="label" htmlFor="new-pw2">Confirm password</label>
                <input
                  id="new-pw2"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="input h-11"
                  placeholder="Re-enter password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <button type="submit" disabled={loading} className="btn-primary h-11 w-full">
                {loading ? 'Updating…' : 'Set new password'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError('');
                }}
                className="btn-ghost h-10 w-full text-xs"
              >
                Use a different email
              </button>
            </form>
          )}

          <div className="mt-6 border-t border-[#111111]/[0.08] pt-4 text-center">
            <Link
              to="/login"
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-medium text-[#525252] transition-colors hover:text-[#111111]"
            >
              <ArrowLeft size={16} strokeWidth={1.5} /> Back to sign in
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
