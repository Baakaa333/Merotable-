import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  CheckCircle2,
  Facebook,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react';
import Logo from '../components/Logo.jsx';
import { DEFAULT_SITE_CONFIG } from '../lib/contact.js';
import api, { errMsg } from '../lib/api.js';
import { toast } from '../store/toastStore.js';

const EMPTY = { type: 'client', businessName: '', contactName: '', email: '', phone: '', notes: '' };

export default function Contact() {
  const [site, setSite] = useState(DEFAULT_SITE_CONFIG);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/public/site-config')
      .then(({ data }) => {
        if (data?.config) {
          setSite({
            ...DEFAULT_SITE_CONFIG,
            ...data.config,
            contact: { ...DEFAULT_SITE_CONFIG.contact, ...(data.config.contact || {}) },
          });
        }
      })
      .catch(() => {});
  }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/public/onboarding-requests', form);
      setSent(true);
      setForm(EMPTY);
      toast.success('Message sent. We will respond shortly.');
    } catch (err) {
      setError(errMsg(err, 'Could not send your message'));
    } finally {
      setSaving(false);
    }
  };

  const c = site.contact;

  const channels = [
    c.whatsappNumber && {
      key: 'whatsapp',
      href: c.whatsappUrl,
      icon: MessageCircle,
      label: 'WhatsApp',
      value: c.whatsappNumber,
      external: true,
    },
    c.instagramHandle && {
      key: 'instagram',
      href: c.instagramUrl,
      icon: Instagram,
      label: 'Instagram',
      value: c.instagramHandle,
      external: true,
    },
    c.facebookName && {
      key: 'facebook',
      href: c.facebookUrl,
      icon: Facebook,
      label: 'Facebook',
      value: c.facebookName,
      external: true,
    },
    c.email && {
      key: 'email',
      href: `mailto:${c.email}`,
      icon: Mail,
      label: 'Email',
      value: c.email,
      external: false,
    },
  ].filter(Boolean);

  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#fafafa] text-[#111111]">
      {/* Header — No Sign In button */}
      <header className="sticky top-0 z-30 border-b border-[#111111]/[0.08] bg-[#fafafa]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-8">
          <div className="min-w-0 shrink-0">
            <Logo />
          </div>
          <Link
            to="/"
            className="btn-ghost h-10 shrink-0 whitespace-nowrap px-2.5 text-xs sm:px-3 sm:text-sm"
          >
            <ArrowLeft size={16} strokeWidth={1.5} />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-16 pt-10 sm:px-8 sm:pb-20 sm:pt-16">
        <div className="max-w-2xl animate-copy-in">
          <h1 className="text-[32px] font-bold leading-[1.08] tracking-[-0.025em] text-[#111111] sm:text-[48px] lg:text-[52px]">
            Talk to us about <span className="text-[#c1121f]">your tables</span>
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#525252] sm:text-base">
            Based in {c.location || 'Itahari, Nepal'}. Message us directly on any channel below or share your venue details.
          </p>
        </div>

        <div className="mt-8 grid animate-copy-in gap-6 sm:mt-10 sm:gap-8 lg:grid-cols-[1fr_1.3fr]" style={{ animationDelay: '60ms' }}>
          {/* Direct contact channels */}
          <div className="min-w-0 space-y-4">
            <div className="card divide-y divide-[#111111]/[0.08] overflow-hidden">
              {channels.map(({ key, href, icon: Icon, label, value, external }) => (
                <a
                  key={key}
                  href={href}
                  target={external ? '_blank' : undefined}
                  rel={external ? 'noreferrer' : undefined}
                  className="group flex min-h-[60px] items-center gap-3 px-4 py-3.5 transition-colors hover:bg-[#fafafa]/60 sm:px-5 sm:py-4"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f5f5f5] text-[#525252] transition-colors group-hover:bg-[#c1121f] group-hover:text-white">
                    <Icon size={16} strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#6b6b6b]">{label}</p>
                    <p className="truncate text-sm font-medium text-[#111111]">{value}</p>
                  </div>
                  <ArrowUpRight size={16} strokeWidth={1.5} className="shrink-0 text-[#6b6b6b] transition-transform duration-150 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-[#c1121f]" />
                </a>
              ))}

              {c.location && (
                <div className="flex min-h-[60px] items-center gap-3 px-4 py-3.5 sm:px-5 sm:py-4">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#f5f5f5] text-[#525252]">
                    <MapPin size={16} strokeWidth={1.5} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-[#6b6b6b]">Location</p>
                    <p className="truncate text-sm font-medium text-[#111111]">{c.location}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Contact form */}
          <div className="card min-w-0 p-5 sm:p-8">
            <h2 className="text-lg font-medium text-[#111111]">Send a message</h2>
            <p className="mt-1 text-sm text-[#6b6b6b]">
              Tell us about your restaurant or kitchen and we will prepare your workspace.
            </p>

            {sent ? (
              <div className="mt-6 flex animate-ticket-in flex-col items-center rounded-xl border border-[#15803d]/20 bg-[#ebf7ef] p-6 text-center sm:p-8">
                <CheckCircle2 size={24} strokeWidth={1.5} className="mb-3 text-[#15803d]" />
                <p className="text-base font-medium text-[#111111]">Message received</p>
                <p className="mt-1 max-w-xs text-sm text-[#525252]">
                  We have your details and will follow up shortly.
                </p>
                <button type="button" onClick={() => setSent(false)} className="btn-secondary mt-5 h-10">
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={submit} className="mt-6 space-y-4">
                {error && (
                  <div className="rounded-[10px] border border-[#b91c1c]/20 bg-[#fdecec] px-4 py-3 text-sm font-medium text-[#b91c1c]">
                    {error}
                  </div>
                )}

                <div>
                  <label className="label">Inquiry type</label>
                  <div className="grid grid-cols-1 gap-1 rounded-[10px] bg-[#f5f5f5] p-1 min-[400px]:grid-cols-2">
                    {[
                      ['client', 'Restaurant / Café'],
                      ['kitchen', 'Kitchen / Cloud kitchen'],
                    ].map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        aria-pressed={form.type === val}
                        onClick={() => setForm({ ...form, type: val })}
                        className={`min-h-[40px] rounded-md px-3 py-2 text-xs font-medium leading-tight transition-colors ${
                          form.type === val
                            ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(31,27,22,0.06)]'
                            : 'text-[#525252] hover:text-[#111111]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="cbiz">Restaurant or kitchen name</label>
                  <input
                    id="cbiz"
                    required
                    className="input h-11"
                    placeholder="Himalayan Bistro"
                    value={form.businessName}
                    onChange={set('businessName')}
                  />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="min-w-0">
                    <label className="label" htmlFor="cname">Your name</label>
                    <input
                      id="cname"
                      required
                      className="input h-11"
                      placeholder="Full name"
                      value={form.contactName}
                      onChange={set('contactName')}
                    />
                  </div>
                  <div className="min-w-0">
                    <label className="label" htmlFor="cphone">Phone or WhatsApp</label>
                    <input
                      id="cphone"
                      className="input h-11"
                      placeholder="+977 980-000-0000"
                      value={form.phone}
                      onChange={set('phone')}
                    />
                  </div>
                </div>

                <div>
                  <label className="label" htmlFor="cemail">Email</label>
                  <input
                    id="cemail"
                    type="email"
                    required
                    className="input h-11"
                    placeholder="you@restaurant.com"
                    value={form.email}
                    onChange={set('email')}
                  />
                </div>

                <div>
                  <label className="label" htmlFor="cmsg">Details</label>
                  <textarea
                    id="cmsg"
                    rows={3}
                    className="input"
                    placeholder="Number of tables, location, or questions"
                    value={form.notes}
                    onChange={set('notes')}
                  />
                </div>

                <button type="submit" disabled={saving} className="btn-primary h-11 w-full">
                  <Send size={16} strokeWidth={1.5} />
                  {saving ? 'Sending…' : 'Send message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      {/* Minimal Footer — NO brand name and NO logo */}
      <footer className="border-t border-[#111111]/[0.08] bg-[#fafafa]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-center text-xs text-[#6b6b6b] sm:flex-row sm:px-8 sm:text-left">
          <p>© {new Date().getFullYear()} · {site.footerNote}</p>
          <Link to="/" className="font-medium transition-colors hover:text-[#111111]">Home</Link>
        </div>
      </footer>
    </div>
  );
}
