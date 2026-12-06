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
    <div className="card space-y-4 p-4 sm:p-5">
      <h3 className="text-[15px] font-medium text-[#111111]">{title}</h3>

      {items.length > 0 && (
        <ul className="divide-y divide-[#111111]/[0.08] overflow-hidden rounded-xl border border-[#111111]/10">
          {items.map((item, idx) => (
            <li key={`${item.name}-${idx}`} className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 text-sm sm:flex-nowrap">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-[#111111]">{item.name}</p>
                <p className="truncate text-xs text-[#6b6b6b]">
                  {item.subtitle}{item.location ? ` · ${item.location}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onChange(items.filter((_, i) => i !== idx))}
                className="btn-danger shrink-0 btn-sm"
              >
                <Trash2 size={13} strokeWidth={1.5} /> Remove
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_1fr_1fr_auto]">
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
        <button type="button" onClick={add} className="btn-secondary w-full md:w-auto">
          <Plus size={15} strokeWidth={1.5} /> Add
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
      toast.success('Website content saved');
    } catch (err) {
      toast.error(errMsg(err, 'Could not save website changes'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#6b6b6b]">
          Manage copy and links shown on the public site (`/`) and contact page (`/contact`).
        </p>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <a href="/" target="_blank" rel="noreferrer" className="btn-secondary flex-1 sm:flex-none">
            <ExternalLink size={15} strokeWidth={1.5} /> Preview site
          </a>
          <button type="submit" disabled={saving} className="btn-primary flex-1 sm:flex-none">
            <Save size={15} strokeWidth={1.5} /> {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>

      {/* Hero Section */}
      <div className="card space-y-4 p-4 sm:p-5">
        <h3 className="text-[15px] font-medium text-[#111111]">Hero section</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Headline (first part)</label>
            <input required className="input" value={form.heroTitle || ''} onChange={set('heroTitle')} />
          </div>
          <div>
            <label className="label">Highlighted phrase</label>
            <input required className="input" value={form.heroHighlight || ''} onChange={set('heroHighlight')} />
          </div>
        </div>
        <div>
          <label className="label">Subheadline</label>
          <textarea rows={2} className="input" value={form.heroSubtitle || ''} onChange={set('heroSubtitle')} />
        </div>
      </div>

      {/* About */}
      <div className="card space-y-4 p-4 sm:p-5">
        <h3 className="text-[15px] font-medium text-[#111111]">About section</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label">Section heading</label>
            <input required className="input" value={form.aboutTitle || ''} onChange={set('aboutTitle')} />
          </div>
          <div>
            <label className="label">Location</label>
            <input required className="input" value={form.aboutLocation || ''} onChange={set('aboutLocation')} />
          </div>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea rows={4} className="input" value={form.aboutDescription || ''} onChange={set('aboutDescription')} />
        </div>
      </div>

      {/* Clients & Kitchens */}
      <ShowcaseEditor
        title="Our clients"
        items={form.clients || []}
        onChange={(clients) => setForm({ ...form, clients })}
        placeholder="Client or restaurant name"
      />
      <ShowcaseEditor
        title="Partner kitchens"
        items={form.kitchens || []}
        onChange={(kitchens) => setForm({ ...form, kitchens })}
        placeholder="Kitchen name"
      />

      {/* Contact Details */}
      <div className="card space-y-4 p-4 sm:p-5">
        <h3 className="text-[15px] font-medium text-[#111111]">Contact details</h3>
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
            <input className="input" placeholder="Page name" value={form.contact?.facebookName || ''} onChange={setContact('facebookName')} />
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
            <label className="label">City or address</label>
            <input className="input" placeholder="Itahari, Sunsari, Nepal" value={form.contact?.location || ''} onChange={setContact('location')} />
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="card space-y-3 p-4 sm:p-5">
        <h3 className="text-[15px] font-medium text-[#111111]">Footer note</h3>
        <input className="input" value={form.footerNote || ''} onChange={set('footerNote')} />
      </div>

      <div className="flex justify-end">
        <button type="submit" disabled={saving} className="btn-primary w-full px-6 sm:w-auto">
          <Save size={15} strokeWidth={1.5} /> {saving ? 'Saving…' : 'Save changes'}
        </button>
      </div>
    </form>
  );
}
