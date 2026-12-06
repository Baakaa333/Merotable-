import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  ChefHat,
  Facebook,
  Instagram,
  MessageCircle,
  QrCode,
  ShieldCheck,
  Store,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { CONTACT_INFO } from '../lib/contact.js';

/* --------------------------------------------------------------------------
 * EDIT YOUR CLIENTS & KITCHENS DIRECTLY BELOW
 * (Edit WhatsApp / Instagram / Facebook in client/src/lib/contact.js)
 * -------------------------------------------------------------------------- */
const CLIENTS = [
  { name: 'Brewkul', subtitle: 'Café & Dining', location: 'Nepal' },
  // Add more restaurant clients here:
  // { name: 'Restaurant Name', subtitle: 'Fine Dining', location: 'Kathmandu' },
];

const KITCHENS = [
  { name: 'Brewkul Kitchen', subtitle: 'Live KDS & Bar Station', location: 'Nepal' },
  // Add more kitchens here:
  // { name: 'Central Cloud Kitchen', subtitle: 'Multi-station KDS', location: 'Lalitpur' },
];
/* -------------------------------------------------------------------------- */

const FEATURES = [
  { icon: QrCode, title: 'Scan & order', text: 'Guests scan the table QR and order from a clean mobile menu. No app, no compulsory login.' },
  { icon: ChefHat, title: 'Live kitchen display', text: 'Tickets arrive with a chime, timers turn amber then red, one tap to prepare or mark ready.' },
  { icon: Bell, title: 'Smart staff calls', text: 'Water, cutlery or the bill — waiters claim requests so nobody duplicates a trip.' },
  { icon: Zap, title: 'Real-time everywhere', text: 'Stock changes, order status and table state sync instantly over Socket.io.' },
  { icon: ShieldCheck, title: 'Multi-tenant & secure', text: 'Strict per-restaurant isolation, role-based access, and instant session resets.' },
  { icon: Store, title: 'Built for hospitality', text: 'Onboard restaurants and kitchens in seconds, each with its own team, tables, QR cards, and menu.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-cream">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/contact" className="btn-ghost">Contact us</Link>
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
          <Link to="/contact" className="btn-primary px-6 py-3 text-base">
            Contact us <ArrowRight size={18} />
          </Link>
          <Link to="/login" className="btn-secondary px-6 py-3 text-base">Sign in</Link>
        </div>
      </section>

      {/* Clients & Kitchens Showcase (edit CLIENTS & KITCHENS arrays at the top of Landing.jsx) */}
      <section className="mx-auto max-w-6xl space-y-12 px-5 pb-16">
        <div>
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Store size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-stone-900">Our Clients</h2>
              <p className="text-xs text-stone-500">Restaurants and cafés powered by MeroTable</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CLIENTS.map((c) => (
              <div key={c.name} className="card flex items-center gap-3.5 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 font-display text-lg font-bold text-white shadow-sm">
                  {c.name.charAt(0).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-stone-900">{c.name}</p>
                  <p className="truncate text-xs text-stone-500">{c.subtitle}{c.location ? ` · ${c.location}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div>
          <div className="mb-5 flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <ChefHat size={18} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-stone-900">Partner Kitchens</h2>
              <p className="text-xs text-stone-500">Live kitchens running on MeroTable KDS</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {KITCHENS.map((k) => (
              <div key={k.name} className="card flex items-center gap-3.5 p-5">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm">
                  <ChefHat size={20} />
                </span>
                <div className="min-w-0">
                  <p className="truncate font-bold text-stone-900">{k.name}</p>
                  <p className="truncate text-xs text-stone-500">{k.subtitle}{k.location ? ` · ${k.location}` : ''}</p>
                </div>
              </div>
            ))}
          </div>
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

      {/* Contact Us Callout Section */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-gradient-to-r from-amber-500 to-amber-600 px-8 py-10 text-center text-white shadow-lg sm:flex-row sm:text-left">
          <div>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Ready to bring MeroTable to your tables?</h2>
            <p className="mt-1.5 text-sm text-amber-50">
              Reach out on WhatsApp, Instagram, Facebook, or drop us a message on our Contact page.
            </p>
          </div>
          <Link to="/contact" className="btn shrink-0 bg-white px-6 py-3 text-stone-900 shadow hover:bg-stone-50">
            Contact Us <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-stone-200 bg-stone-900 text-stone-300">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-5 py-10 sm:flex-row">
          <div className="text-center sm:text-left">
            <Logo dark />
            <p className="mt-2 text-xs text-stone-400">
              © {new Date().getFullYear()} MeroTable — made for restaurants that love their guests.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <a
              href={CONTACT_INFO.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-600"
            >
              <MessageCircle size={16} />
              <span>WhatsApp: {CONTACT_INFO.whatsappNumber}</span>
            </a>
            <a
              href={CONTACT_INFO.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-pink-600"
            >
              <Instagram size={16} />
              <span>{CONTACT_INFO.instagramHandle}</span>
            </a>
            <a
              href={CONTACT_INFO.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-blue-600"
            >
              <Facebook size={16} />
              <span>{CONTACT_INFO.facebookName}</span>
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-amber-600"
            >
              Contact page
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
