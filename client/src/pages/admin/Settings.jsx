import { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';
import { Spinner } from '../../components/ui.jsx';

export default function Settings() {
  const setRestaurant = useAuthStore((s) => s.setRestaurant);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/admin/settings')
      .then(({ data }) => {
        const r = data.restaurant;
        setForm({
          name: r.name,
          currency: r.currency,
          paymentQrUrl: r.paymentQrUrl || '',
          logoUrl: r.logoUrl || '',
          dayPin: '',
          hasCustomPin: Boolean(r.hasCustomPin),
        });
      })
      .catch((err) => toast.error(errMsg(err)));
  }, []);

  if (!form) return <Spinner />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload = { name: form.name, currency: form.currency, paymentQrUrl: form.paymentQrUrl, logoUrl: form.logoUrl, taxPercent: 0 };
      if (form.dayPin.trim()) payload.dayPin = form.dayPin.trim();
      const { data } = await api.put('/admin/settings', payload);
      const r = data.restaurant;
      setRestaurant({
        id: r._id,
        name: r.name,
        slug: r.slug,
        logoUrl: r.logoUrl,
        currency: r.currency,
        taxPercent: r.taxPercent,
        paymentQrUrl: r.paymentQrUrl,
        subscriptionStatus: r.subscriptionStatus,
        isDayOpen: Boolean(r.isDayOpen),
        dayStartedAt: r.dayStartedAt || null,
        dayEndedAt: r.dayEndedAt || null,
      });
      setForm((prev) => ({ ...prev, dayPin: '', hasCustomPin: Boolean(r.hasCustomPin) }));
      toast.success('Settings saved');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card max-w-2xl space-y-5 p-4 sm:p-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      <div>
        <label className="label">Restaurant name</label>
        <input required className="input" value={form.name} onChange={set('name')} />
      </div>

      <div>
        <label className="label">Currency</label>
        <input required maxLength={8} className="input max-w-[160px] font-mono uppercase" value={form.currency} onChange={set('currency')} placeholder="NPR" />
      </div>

      <div>
        <label className="label">Logo URL</label>
        <input type="url" className="input" placeholder="https://…" value={form.logoUrl} onChange={set('logoUrl')} />
      </div>

      <div>
        <label className="label">Payment QR image URL</label>
        <input type="url" className="input" placeholder="https://… (displayed on guest bills)" value={form.paymentQrUrl} onChange={set('paymentQrUrl')} />
        {form.paymentQrUrl && (
          <img
            src={form.paymentQrUrl}
            alt="Payment QR preview"
            className="mt-3 h-36 w-36 rounded-xl border border-[#111111]/10 bg-[#ffffff] object-contain p-2"
          />
        )}
      </div>

      <div>
        <label className="label">Start / end day security PIN (4–6 digits)</label>
        <input
          type="password"
          inputMode="numeric"
          maxLength={6}
          className="input max-w-full font-mono tracking-[0.25em] placeholder:tracking-normal sm:max-w-xs sm:tracking-[0.35em]"
          placeholder={form.hasCustomPin ? 'Leave blank to keep current PIN' : 'Default: 1234'}
          value={form.dayPin}
          onChange={(e) => setForm({ ...form, dayPin: e.target.value.replace(/\D/g, '').slice(0, 6) })}
        />
        <p className="mt-1.5 text-xs text-[#6b6b6b]">
          {form.hasCustomPin
            ? 'A custom PIN is active. Enter a new 4–6 digit PIN to change it.'
            : 'Currently using default PIN 1234. Set your own 4–6 digit PIN here.'}
        </p>
      </div>

      <div className="border-t border-[#111111]/[0.08] pt-4">
        <button type="submit" className="btn-primary w-full sm:w-auto" disabled={saving}>
          <Save size={15} strokeWidth={1.5} /> {saving ? 'Saving…' : 'Save settings'}
        </button>
      </div>
    </form>
  );
}
