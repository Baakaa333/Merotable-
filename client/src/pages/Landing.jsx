import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  ChefHat,
  MapPin,
  QrCode,
  ShieldCheck,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import api from '../lib/api.js';
import { DEFAULT_SITE_CONFIG } from '../lib/contact.js';

const FEATURES = [
  { icon: QrCode, title: 'Instant QR ordering', text: 'Guests scan the table QR and browse a crisp mobile menu — no app download, no forced login.' },
  { icon: ChefHat, title: 'Live kitchen display', text: 'Tickets arrive with an audio chime, live elapsed timers, and one-tap status updates.' },
  { icon: Bell, title: 'Smart staff calls', text: 'Water, cutlery, or the bill — waiters claim requests in real time so no trip is duplicated.' },
  { icon: Zap, title: 'Real-time sync', text: 'Stock availability, order progress, and table status stay updated across every screen.' },
  { icon: ShieldCheck, title: 'Multi-tenant isolation', text: 'Every restaurant runs in its own isolated workspace with role-based access control.' },
  { icon: Store, title: 'Built for hospitality', text: 'Designed for cafés, bistros, dining rooms, and high-volume kitchens.' },
];

export default function Landing() {
  const [site, setSite] = useState(DEFAULT_SITE_CONFIG);

  useEffect(() => {
    api
      .get('/public/site-config')
      .then(({ data }) => {
        if (data?.config) setSite({ ...DEFAULT_SITE_CONFIG, ...data.config, contact: { ...DEFAULT_SITE_CONFIG.contact, ...(data.config.contact || {}) } });
      })
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-cream text-stone-800">
      {/* Clean Top Bar — No Sign In button */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-cream/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <Logo />
          <nav className="flex items-center gap-1 sm:gap-2">
            <a href="#about" className="btn-ghost hidden sm:inline-flex">About</a>
            <a href="#clients" className="btn-ghost hidden sm:inline-flex">Clients</a>
            <a href="#features" className="btn-ghost hidden sm:inline-flex">Features</a>
            <Link to="/contact" className="btn-primary !px-5">Contact Us</Link>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-5 pb-20 pt-16 text-center sm:pt-24">
        {site.heroBadge && (
          <span className="badge mb-6 border border-emerald-200 bg-emerald-50 px-3.5 py-1 text-emerald-800">
            {site.heroBadge}
          </span>
        )}
        <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-tight text-stone-900 sm:text-6xl">
          {site.heroTitle} <span className="text-amber-500">{site.heroHighlight}</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
          {site.heroSubtitle}
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-3">
          <Link to="/contact" className="btn-primary px-7 py-3.5 text-base shadow-md shadow-amber-500/20">
            Get in touch <ArrowRight size={18} />
          </Link>
          <a href="#about" className="btn-secondary px-7 py-3.5 text-base">
            About us
          </a>
        </div>
      </section>

      {/* About Us — Based in Itahari */}
      <section id="about" className="border-y border-stone-200/70 bg-white py-20">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 lg:grid-cols-[1.15fr_1fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-700 ring-1 ring-amber-200">
              <MapPin size={14} /> {site.aboutLocation}
            </span>
            <h2 className="mt-4 font-display text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
              {site.aboutTitle}
            </h2>
            <p className="mt-4 text-base leading-relaxed text-stone-600">
              {site.aboutDescription}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-stone-200/80 bg-cream p-5">
              <Sparkles size={20} className="mb-3 text-amber-500" />
              <p className="font-bold text-stone-900">Rooted in Itahari</p>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Built with local restaurants and cafés in mind — fast setup, NPR support, and responsive local support.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200/80 bg-cream p-5">
              <Zap size={20} className="mb-3 text-emerald-600" />
              <p className="font-bold text-stone-900">Zero-friction dining</p>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Guests scan, browse, and order directly from their phone with live status updates from kitchen to table.
              </p>
            </div>
            <div className="rounded-2xl border border-stone-200/80 bg-cream p-5 sm:col-span-2">
              <ShieldCheck size={20} className="mb-3 text-stone-700" />
              <p className="font-bold text-stone-900">Built for reliability</p>
              <p className="mt-1 text-xs leading-relaxed text-stone-500">
                Real-time synchronization across Customer Menu, Kitchen Display, Staff Floor, and Restaurant Control Panel.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Our Clients & Partner Kitchens */}
      {(site.clients?.length > 0 || site.kitchens?.length > 0) && (
        <section id="clients" className="mx-auto max-w-6xl space-y-12 px-5 py-20">
          {site.clients?.length > 0 && (
            <div>
              <div className="mb-6 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <Store size={20} />
                </span>
                <div>
                  <h2 className="text-2xl font-bold text-stone-900">Our Clients</h2>
                  <p className="text-xs text-stone-500">Restaurants and cafés running smooth table service</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {site.clients.map((c, idx) => (
                  <div key={`${c.name}-${idx}`} className="card flex items-center gap-4 p-5 transition hover:shadow-md">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 font-display text-lg font-bold text-white shadow-sm">
                      {c.name.charAt(0).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-stone-900">{c.name}</p>
                      <p className="truncate text-xs text-stone-500">
                        {c.subtitle}{c.location ? ` · ${c.location}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {site.kitchens?.length > 0 && (
            <div>
              <div className="mb-6 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <ChefHat size={20} />
                </span>
                <div>
                  <h2 className="text-2xl font-bold text-stone-900">Partner Kitchens</h2>
                  <p className="text-xs text-stone-500">Kitchens powered by live real-time order displays</p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {site.kitchens.map((k, idx) => (
                  <div key={`${k.name}-${idx}`} className="card flex items-center gap-4 p-5 transition hover:shadow-md">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-emerald-700 text-white shadow-sm">
                      <ChefHat size={22} />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-bold text-stone-900">{k.name}</p>
                      <p className="truncate text-xs text-stone-500">
                        {k.subtitle}{k.location ? ` · ${k.location}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Features */}
      <section id="features" className="border-t border-stone-200/70 bg-white py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mb-12 text-center">
            <h2 className="font-display text-3xl font-bold text-stone-900 sm:text-4xl">Everything a busy floor needs</h2>
            <p className="mt-2 text-sm text-stone-500">Simple for guests, fast for chefs, effortless for staff.</p>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-stone-200/70 bg-stone-50/70 p-6 transition hover:bg-white hover:shadow-md">
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                  <Icon size={20} />
                </span>
                <h3 className="font-bold text-stone-900">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Us Callout */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <div className="flex flex-col items-center justify-between gap-6 rounded-3xl bg-stone-900 px-8 py-10 text-center text-white shadow-xl sm:flex-row sm:text-left">
          <div>
            <h2 className="font-display text-2xl font-bold sm:text-3xl">Want digital QR ordering for your tables?</h2>
            <p className="mt-1.5 text-sm text-stone-300">
              Reach out on WhatsApp, Instagram, Facebook, or send us a message from our Contact page.
            </p>
          </div>
          <Link to="/contact" className="btn-primary shrink-0 px-6 py-3 text-base">
            Contact Us <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      {/* Minimal Footer — NO brand name and NO logo */}
      <footer className="border-t border-stone-200 bg-stone-100/80">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-5 py-7 text-xs text-stone-500 sm:flex-row">
          <p>© {new Date().getFullYear()} · {site.footerNote}</p>
          <div className="flex items-center gap-5 font-semibold">
            <a href="#about" className="hover:text-stone-900">About</a>
            <a href="#clients" className="hover:text-stone-900">Clients</a>
            <Link to="/contact" className="hover:text-stone-900">Contact Us</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
