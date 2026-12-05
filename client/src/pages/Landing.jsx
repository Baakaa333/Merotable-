import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  ChefHat,
  ConciergeBell,
  LayoutDashboard,
  QrCode,
  ShieldCheck,
  Smartphone,
  Store,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

const FEATURES = [
  { icon: QrCode, title: 'Scan & order', text: 'Guests scan the table QR and order from a beautiful mobile menu. No app, no login.' },
  { icon: ChefHat, title: 'Live kitchen display', text: 'Tickets arrive with a chime, timers turn amber then red, one tap to prepare or mark ready.' },
  { icon: Bell, title: 'Smart staff calls', text: 'Water, cutlery or the bill — waiters claim requests so nobody duplicates a trip.' },
  { icon: Zap, title: 'Real-time everywhere', text: 'Stock changes, order status and table state sync instantly over Socket.io.' },
  { icon: ShieldCheck, title: 'Multi-tenant & secure', text: 'Strict per-restaurant isolation, role-based access, suspendable subscriptions.' },
  { icon: Store, title: 'Built for SaaS', text: 'Super Admin onboards restaurants in seconds, each with its own team, tables and menu.' },
];

export default function Landing() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const openCustomerDemo = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/public/demo');
      navigate(data.path);
    } catch (err) {
      toast.error(errMsg(err, 'No restaurant tables are set up yet. Sign in to Admin to add a table.'));
    } finally {
      setLoading(false);
    }
  };

  const demos = [
    { icon: Smartphone, title: 'Customer QR Menu', text: 'Scan & order — no login', color: 'from-amber-400 to-amber-600', onClick: openCustomerDemo },
    { icon: ChefHat, title: 'Kitchen Display', text: 'Chef login', color: 'from-orange-400 to-red-500', to: '/login?role=kitchen' },
    { icon: ConciergeBell, title: 'Staff Dashboard', text: 'Waiter login', color: 'from-emerald-400 to-emerald-600', to: '/login?role=staff' },
    { icon: LayoutDashboard, title: 'Admin Panel', text: 'Owner login', color: 'from-stone-600 to-stone-800', to: '/login?role=admin' },
  ];

  return (
    <div className="min-h-screen bg-cream">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/login?role=superadmin" className="btn-ghost hidden sm:inline-flex">Super Admin</Link>
          <Link to="/login" className="btn-primary">Sign in</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-5 pb-16 pt-10 text-center sm:pt-16">
        <span className="badge mb-5 bg-emerald-100 text-emerald-800">QR ordering · Table management · Real-time</span>
        <h1 className="font-display text-4xl font-bold leading-tight text-stone-900 sm:text-6xl">
          Every table, <span className="text-amber-500">perfectly served.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-stone-600">
          MeroTable lets guests order from their phone, tells your kitchen the second a ticket lands, and keeps your waiters
          one step ahead — all in one multi-tenant platform for restaurants and cafés.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button onClick={openCustomerDemo} disabled={loading} className="btn-primary px-6 py-3 text-base">
            {loading ? 'Opening…' : 'Try the customer demo'} <ArrowRight size={18} />
          </button>
          <Link to="/login?role=admin" className="btn-secondary px-6 py-3 text-base">Explore admin panel</Link>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <h2 className="mb-1 text-center text-2xl font-bold text-stone-900">Quick access by role</h2>
        <p className="mb-8 text-center text-stone-500">Open each role in its own browser tab to see live updates across the restaurant.</p>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {demos.map(({ icon: Icon, title, text, color, to, onClick }) => {
            const inner = (
              <>
                <span className={`mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${color} text-white shadow`}>
                  <Icon size={24} />
                </span>
                <p className="font-bold text-stone-900">{title}</p>
                <p className="text-sm text-stone-500">{text}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-amber-600">
                  Open <ArrowRight size={14} />
                </span>
              </>
            );
            const cls = 'card block p-5 text-left transition hover:-translate-y-1 hover:shadow-lg';
            return to ? (
              <Link key={title} to={to} className={cls}>{inner}</Link>
            ) : (
              <button key={title} onClick={onClick} className={cls}>{inner}</button>
            );
          })}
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
