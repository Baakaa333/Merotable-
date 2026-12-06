import { useEffect, useState } from 'react';
import { ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { toast } from '../../store/toastStore.js';
import { Spinner } from '../../components/ui.jsx';

function ShowcaseEditor({ title, items, onChange, placeholder }) {
  const [draft, setDraft] = useState({ name: '', subtitle: '', location: 'Itahari, Nepal' });

  const add = () => {
    if (!draft.name.trim()) return;
    onChange([...items, { name: draft.name.trim(), subtitle: draft.subtitle.trim(), location: draft.location.trim() }]);
    setDraft({ name: '', subtitle: '', location: 'Itahari, Nepal' });
  };

  return (
    <div className="card space-y-4 p-5">
      <h3 className="text-base font-bold text-stone-900">{title}</h3>

      {items.length > 0 && (
        <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {items.map((item, idx) => (
            <li key={`${item.name}-${idx}`} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
              <div className="min-w-0">
                <p className="truncate font-bold text-stone-900">{item.name}</p>
                <p className="truncate text-xs text-stone-500">
                  {item.subtitle}{item.location ? ` · ${item.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="btn-danger !px-2.5 !py-1.5 text-xs"
              >
                <Trash2 size={14} /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid gap-2.5 sm:grid-cols-[1fr_1fr_1fr_auto]">
        <input
          className="input"
          placeholder={placeholder}
          value={draft.name}
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <input
          className="input"
          placeholder="Type (e.g. Café & Dining)"
          value={draft.subtitle}
          onChange={(e) => setDraft({ ...draft, subtitle: e.target.value })}
        />
        <input
          className="input"
          placeholder="Location"
          value={draft.location}
          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
        />
        <button type="button" onClick={add} className="btn-secondary">
          <Plus size={16} /> Add
        </button>
      </div>
    </div>
  );
}

export default function WebsitePanel() {
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .get('/superadmin/site-config')
      .then(({ data }) => setForm(data.config))
      .catch((err) => toast.error(errMsg(err, 'Could not load website settings')));
  }, []);

  if (!form) return <Spinner />;

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const setContact = (k) => (e) => setForm({ ...form, contact: { ...form.contact, [k]: e.target.value } });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/superadmin/site-config', form);
      setForm(data.config);
      toast.success('Website updated live!');
    } catch (err) {
      toast.error(errMsg(err, 'Could not save website changes'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-stone-500">Control all content displayed on the public website (`/`) and Contact page (`/contact`).</p>
        <div className="flex gap-2">
          <a href="/" target="_blank" rel="noreferrer" className="btn-secondary">
            <ExternalLink size={16} /> Preview website
          </a>
          <button type="submit" disabled={saving} className="btn-primary">
            <Save size={16} /> {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {/* Hero Section */}
      <div className="card space-y-4 p-5">
        <h3 className="text-base font-bold text-stone-900">Hero Section</h3>
        <div>
          <label className="label">Top badge</label>
          <input className="input" value={form.heroBadge || ''} onChange={set('heroBadge')} />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Headline (first part)</label>
            <input required className="input" value={form.heroTitle || ''} onChange={set('heroTitle')} />
          </div>
          <div>
            <label className="label">Highlighted phrase (amber)</label>
            <input required className="input" value={form.heroHighlight || ''} onChange={set('heroHighlight')} />
          </div>
        </div>
        <div>
          <label className="label">Subheadline</label>
          <textarea rows={2} className="input" value={form.heroSubtitle || ''} onChange={set('heroSubtitle')} />
        </div>
      </div>

      {/* About Us */}
      <div className="card space-y-4 p-5">
        <h3 className="text-base font-bold text-stone-900">About Us (Location &amp; Story)</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Section heading</label>
            <input required className="input" value={form.aboutTitle || ''} onChange={set('aboutTitle')} />
          </div>
          <div>
            <label className="label">Location badge</label>
            <input required className="input" value={form.aboutLocation || ''} onChange={set('aboutLocation')} />
          </div>
        </div>
        <div>
          <label className="label">About Us description</label>
          <textarea rows={4} className="input" value={form.aboutDescription || ''} onChange={set('aboutDescription')} />
        </div>
      </div>

      {/* Clients & Kitchens */}
      <ShowcaseEditor
        title="Our Clients (Displayed on Website)"
        items={form.clients || []}
        onChange={(clients) => setForm({ ...form, clients })}
        placeholder="Client / Restaurant name"
      />
      <ShowcaseEditor
        title="Partner Kitchens (Displayed on Website)"
        items={form.kitchens || []}
        onChange={(kitchens) => setForm({ ...form, kitchens })}
        placeholder="Kitchen name"
      />

      {/* Contact Details */}
      <div className="card space-y-4 p-5">
        <h3 className="text-base font-bold text-stone-900">Contact Page Details (WhatsApp, Instagram &amp; Facebook)</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">WhatsApp number</label>
            <input className="input" placeholder="+977 98XXXXXXXX" value={form.contact?.whatsappNumber || ''} onChange={setContact('whatsappNumber')} />
          </div>
          <div>
            <label className="label">WhatsApp link</label>
            <input className="input" placeholder="https://wa.me/97798XXXXXXXX" value={form.contact?.whatsappUrl || ''} onChange={setContact('whatsappUrl')} />
          </div>
          <div>
            <label className="label">Instagram handle</label>
            <input className="input" placeholder="@yourhandle" value={form.contact?.instagramHandle || ''} onChange={setContact('instagramHandle')} />
          </div>
          <div>
            <label className="label">Instagram URL</label>
            <input className="input" placeholder="https://instagram.com/..." value={form.contact?.instagramUrl || ''} onChange={setContact('instagramUrl')} />
          </div>
          <div>
            <label className="label">Facebook page name</label>
            <input className="input" placeholder="Your Page Name" value={form.contact?.facebookName || ''} onChange={setContact('facebookName')} />
          </div>
          <div>
            <label className="label">Facebook URL</label>
            <input className="input" placeholder="https://facebook.com/..." value={form.contact?.facebookUrl || ''} onChange={setContact('facebookUrl')} />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" placeholder="hello@yourdomain.com" value={form.contact?.email || ''} onChange={setContact('email')} />
          </div>
          <div>
            <label className="label">City / Address</label>
            <input className="input" placeholder="Itahari, Sunsari, Nepal" value={form.contact?.location || ''} onChange={setContact('location')} />
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="card space-y-3 p-5">
        <h3 className="text-base font-bold text-stone-900">Minimal Footer Note (No Name / No Logo)</h3>
        <input className="input" value={form.footerNote || ''} onChange={set('footerNote')} />
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn-primary px-6 py-3">
          <Save size={18} /> {saving ? 'Saving…' : 'Save website changes'}
        </button>
      </div>
    </form>
  );
}
