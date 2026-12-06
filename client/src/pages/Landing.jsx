import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  ChefHat,
  QrCode,
  Send,
  ShieldCheck,
  Store,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

const FEATURES = [
  { icon: QrCode, title: 'Scan & order', text: 'Guests scan the table QR and order from a clean mobile menu. No app, no compulsory login.' },
  { icon: ChefHat, title: 'Live kitchen display', text: 'Tickets arrive with a chime, timers turn amber then red, one tap to prepare or mark ready.' },
  { icon: Bell, title: 'Smart staff calls', text: 'Water, cutlery or the bill — waiters claim requests so nobody duplicates a trip.' },
  { icon: Zap, title: 'Real-time everywhere', text: 'Stock changes, order status and table state sync instantly over Socket.io.' },
  { icon: ShieldCheck, title: 'Multi-tenant & secure', text: 'Strict per-restaurant isolation, role-based access, and instant session resets.' },
  { icon: Store, title: 'Built for hospitality', text: 'Onboard restaurants and kitchens in seconds, each with its own team, tables, QR cards, and menu.' },
];

const EMPTY = { businessName: '', contactName: '', email: '', phone: '', notes: '' };

function OnboardingCard({ type, icon: Icon, title, subtitle, businessLabel, businessPlaceholder, accent, buttonCls }) {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/public/onboarding-requests', { type, ...form });
      setDone(true);
      setForm(EMPTY);
      toast.success(data.message);
    } catch (err) {
      setError(errMsg(err, 'Could not submit request'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card flex flex-col p-6">
      <div className="mb-4 flex items-center gap-3">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${accent} text-white shadow`}>
          <Icon size={24} />
        </span>
        <div>
          <h3 className="text-lg font-bold text-stone-900">{title}</h3>
          <p className="text-xs text-stone-500">{subtitle}</p>
        </div>
      </div>

      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center">
          <CheckCircle2 size={32} className="mb-2 text-emerald-600" />
          <p className="font-bold text-emerald-900">Request submitted!</p>
          <p className="mt-1 text-xs text-emerald-700">Our team will set up your workspace and send your login credentials.</p>
          <button type="button" onClick={() => setDone(false)} className="btn-secondary mt-4 !py-1.5 text-xs">
            Add another
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</div>}
          <div>
            <label className="label">{businessLabel}</label>
            <input required className="input" placeholder={businessPlaceholder} value={form.businessName} onChange={set('businessName')} />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Contact name</label>
              <input required className="input" placeholder="Your full name" value={form.contactName} onChange={set('contactName')} />
            </div>
            <div>
              <label className="label">Phone (optional)</label>
              <input className="input" placeholder="+977 98…" value={form.phone} onChange={set('phone')} />
            </div>
          </div>
          <div>
            <label className="label">Email</label>
            <input required type="email" className="input" placeholder="you@restaurant.com" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className="label">Details (optional)</label>
            <input className="input" placeholder="Number of tables, kitchen stations, or notes" value={form.notes} onChange={set('notes')} />
          </div>
          <button type="submit" disabled={saving} className={`${buttonCls} w-full py-2.5`}>
            <Send size={16} /> {saving ? 'Submitting…' : title}
          </button>
        </form>
      )}
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen bg-cream">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <a href="#onboard" className="btn-ghost hidden sm:inline-flex">Add client or kitchen</a>
          <Link to="/login" className="btn-primary">Sign in</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-14 pt-10 text-center sm:pt-16">
        <span className="badge mb-5 bg-emerald-100 text-emerald-800">QR ordering · Table management · Real-time</span>
        <h1 className="font-display text-4xl font-bold leading-tight text-stone-900 sm:text-6xl">
          Every table, <span className="text-amber-500">perfectly served.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-stone-600">
          MeroTable lets guests order from their phone, tells your kitchen the second a ticket lands, and keeps your waiters
          one step ahead — all in one multi-tenant platform for restaurants and cafés.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a href="#onboard" className="btn-primary px-6 py-3 text-base">
            Add your restaurant or kitchen <ArrowRight size={18} />
          </a>
          <Link to="/login" className="btn-secondary px-6 py-3 text-base">Sign in</Link>
        </div>
      </section>

      <section id="onboard" className="mx-auto max-w-5xl px-5 pb-16">
        <h2 className="mb-1 text-center text-2xl font-bold text-stone-900">Add a Client or Kitchen</h2>
        <p className="mb-8 text-center text-stone-500">
          Register a new restaurant client or kitchen workspace — our team will activate your account right away.
        </p>
        <div className="grid gap-6 md:grid-cols-2">
          <OnboardingCard
            type="client"
            icon={Store}
            title="Add a Client"
            subtitle="For restaurants, cafés, bars & dining rooms"
            businessLabel="Restaurant / Client name"
            businessPlaceholder="e.g. Himalayan Bistro"
            accent="from-amber-400 to-amber-600"
            buttonCls="btn-primary"
          />
          <OnboardingCard
            type="kitchen"
            icon={ChefHat}
            title="Add a Kitchen"
            subtitle="For cloud kitchens, central kitchens & food courts"
            businessLabel="Kitchen name"
            businessPlaceholder="e.g. Central Cloud Kitchen"
            accent="from-emerald-500 to-emerald-700"
            buttonCls="btn-success"
          />
        </div>
      </section>

      <section className="bg-white py-16">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="mb-10 text-center font-display text-3xl font-bold text-stone-900">Everything a busy floor needs</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-stone-100 bg-stone-50/60 p-6">
                <span className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Icon size={20} />
                </span>
                <h3 className="font-bold text-stone-900">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-stone-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="mx-auto max-w-6xl px-5 py-8 text-center text-sm text-stone-400">
        © {new Date().getFullYear()} MeroTable — made for restaurants that love their guests.
      </footer>
    </div>
  );
}
