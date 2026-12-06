import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { CONTACT_INFO } from '../lib/contact.js';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

const EMPTY = { type: 'client', businessName: '', contactName: '', email: '', phone: '', notes: '' };

export default function Contact() {
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/public/onboarding-requests', form);
      setSent(true);
      setForm(EMPTY);
      toast.success('Message sent! We will get back to you soon.');
    } catch (err) {
      setError(errMsg(err, 'Could not send your message'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <Logo />
        <nav className="flex items-center gap-2">
          <Link to="/" className="btn-ghost">
            <ArrowLeft size={16} /> Home
          </Link>
          <Link to="/login" className="btn-primary">Sign in</Link>
        </nav>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20 pt-8">
        <div className="mb-10 text-center">
          <span className="badge mb-3 bg-amber-100 text-amber-800">Contact Us</span>
          <h1 className="font-display text-4xl font-bold text-stone-900 sm:text-5xl">Get in touch with MeroTable</h1>
          <p className="mx-auto mt-3 max-w-xl text-stone-600">
            Want MeroTable for your restaurant, café, or kitchen? Reach us directly on WhatsApp, Instagram, Facebook, or send us a message below.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
          {/* Left column: Direct contact & social channels */}
          <div className="space-y-4">
            <a
              href={CONTACT_INFO.whatsappUrl}
              target="_blank"
              rel="noreferrer"
              className="card flex items-center gap-4 p-5 transition hover:border-emerald-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
                <MessageCircle size={24} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-400">WhatsApp</p>
                <p className="truncate text-base font-bold text-stone-900">{CONTACT_INFO.whatsappNumber}</p>
                <p className="text-xs text-emerald-700">Tap to chat on WhatsApp →</p>
              </div>
            </a>

            <a
              href={CONTACT_INFO.instagramUrl}
              target="_blank"
              rel="noreferrer"
              className="card flex items-center gap-4 p-5 transition hover:border-pink-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-pink-100 text-pink-600">
                <Instagram size={24} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-400">Instagram</p>
                <p className="truncate text-base font-bold text-stone-900">{CONTACT_INFO.instagramHandle}</p>
                <p className="text-xs text-pink-600">Follow &amp; message us →</p>
              </div>
            </a>

            <a
              href={CONTACT_INFO.facebookUrl}
              target="_blank"
              rel="noreferrer"
              className="card flex items-center gap-4 p-5 transition hover:border-blue-300 hover:shadow-md"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-blue-600">
                <Facebook size={24} />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-400">Facebook</p>
                <p className="truncate text-base font-bold text-stone-900">{CONTACT_INFO.facebookName}</p>
                <p className="text-xs text-blue-600">Visit our Facebook page →</p>
              </div>
            </a>

            <div className="card space-y-3 p-5 text-sm text-stone-600">
              <div className="flex items-center gap-3">
                <Mail size={18} className="shrink-0 text-amber-500" />
                <a href={`mailto:${CONTACT_INFO.email}`} className="font-semibold text-stone-800 hover:underline">
                  {CONTACT_INFO.email}
                </a>
              </div>
              <div className="flex items-center gap-3">
                <MapPin size={18} className="shrink-0 text-amber-500" />
                <span>{CONTACT_INFO.location}</span>
              </div>
            </div>
          </div>

          {/* Right column: Contact form */}
          <div className="card p-6 sm:p-8">
            <h2 className="text-xl font-bold text-stone-900">Send us a message</h2>
            <p className="mt-1 text-sm text-stone-500">Tell us about your restaurant or kitchen and we’ll set everything up for you.</p>

            {sent ? (
              <div className="mt-6 flex flex-col items-center rounded-2xl border border-emerald-200 bg-emerald-50 p-8 text-center">
                <CheckCircle2 size={36} className="mb-3 text-emerald-600" />
                <p className="text-lg font-bold text-emerald-900">Thanks for reaching out!</p>
                <p className="mt-1 text-sm text-emerald-700">We received your message and will contact you shortly.</p>
                <button type="button" onClick={() => setSent(false)} className="btn-secondary mt-5">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-5 space-y-4">
                {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}

                <div>
                  <label className="label">I am inquiring for</label>
                  <div className="flex gap-2 rounded-xl bg-stone-100 p-1">
                    {[
                      ['client', 'Restaurant / Café'],
                      ['kitchen', 'Kitchen / Cloud Kitchen'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setForm({ ...form, type: val })}
                        className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
                          form.type === val ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="cbiz">Restaurant / Kitchen name</label>
                  <input id="cbiz" required className="input" placeholder="e.g. Himalayan Bistro" value={form.businessName} onChange={set('businessName')} />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="label" htmlFor="cname">Your name</label>
                    <input id="cname" required className="input" placeholder="Full name" value={form.contactName} onChange={set('contactName')} />
                  </div>
                  <div>
                    <label className="label" htmlFor="cphone">Phone / WhatsApp</label>
                    <input id="cphone" className="input" placeholder="+977 98…" value={form.phone} onChange={set('phone')} />
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="cemail">Email</label>
                  <input id="cemail" type="email" required className="input" placeholder="you@restaurant.com" value={form.email} onChange={set('email')} />
                </div>

                <div>
                  <label className="label" htmlFor="cmsg">Message</label>
                  <textarea id="cmsg" rows={3} className="input" placeholder="Number of tables, location, or any questions…" value={form.notes} onChange={set('notes')} />
                </div>

                <button type="submit" disabled={saving} className="btn-primary w-full py-3">
                  <Send size={18} /> {saving ? 'Sending…' : 'Send message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
