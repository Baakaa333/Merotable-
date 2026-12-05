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
        setForm({ name: r.name, currency: r.currency, taxPercent: r.taxPercent, paymentQrUrl: r.paymentQrUrl || '', logoUrl: r.logoUrl || '' });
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
      const { data } = await api.put('/admin/settings', { ...form, taxPercent: Number(form.taxPercent) });
      const r = data.restaurant;
      setRestaurant({ id: r._id, name: r.name, slug: r.slug, logoUrl: r.logoUrl, currency: r.currency, taxPercent: r.taxPercent, paymentQrUrl: r.paymentQrUrl, subscriptionStatus: r.subscriptionStatus });
      toast.success('Settings saved');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="card max-w-2xl space-y-5 p-6">
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}
      <div>
        <label className="label">Restaurant name</label>
        <input required className="input" value={form.name} onChange={set('name')} />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="label">Currency</label>
          <input required maxLength={8} className="input uppercase" value={form.currency} onChange={set('currency')} placeholder="NPR" />
        </div>
        <div>
          <label className="label">Tax (%)</label>
          <input required type="number" min="0" max="100" step="any" className="input" value={form.taxPercent} onChange={set('taxPercent')} />
        </div>
      </div>
      <div>
        <label className="label">Logo URL</label>
        <input type="url" className="input" placeholder="https://…" value={form.logoUrl} onChange={set('logoUrl')} />
      </div>
      <div>
        <label className="label">Payment QR image URL</label>
        <input type="url" className="input" placeholder="https://… (shown to guests with their bill)" value={form.paymentQrUrl} onChange={set('paymentQrUrl')} />
        {form.paymentQrUrl && <img src={form.paymentQrUrl} alt="Payment QR preview" className="mt-3 h-36 w-36 rounded-xl border border-stone-200 object-contain" />}
      </div>
      <button className="btn-primary" disabled={saving}>
        <Save size={18} /> {saving ? 'Saving…' : 'Save settings'}
      </button>
    </form>
  );
}
