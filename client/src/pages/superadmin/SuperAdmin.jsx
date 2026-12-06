import { useCallback, useEffect, useState } from 'react';
import { Building2, Globe, Inbox, Plus, Power, Trash2 } from 'lucide-react';
import DashboardLayout from '../../components/DashboardLayout.jsx';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import WebsitePanel from './WebsitePanel.jsx';
import api, { errMsg } from '../../lib/api.js';
import { toast } from '../../store/toastStore.js';
import { removeById, upsertById } from '../../lib/format.js';

const EMPTY = { name: '', slug: '', currency: 'NPR', adminName: '', adminEmail: '', adminPassword: '' };

const TABS = [
  { key: 'restaurants', label: 'Restaurants', icon: Building2 },
  { key: 'website', label: 'Website Control Panel', icon: Globe },
];

export default function SuperAdmin() {
  const [tab, setTab] = useState('restaurants');
  const [restaurants, setRestaurants] = useState([]);
  const [requests, setRequests] = useState([]);
  const [activeRequestId, setActiveRequestId] = useState('');
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [confirmSuspend, setConfirmSuspend] = useState(null);

  const load = useCallback(async () => {
    try {
      const [resR, resReq] = await Promise.all([api.get('/superadmin/restaurants'), api.get('/superadmin/requests')]);
      setRestaurants(resR.data.restaurants);
      setRequests(resReq.data.requests);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/superadmin/restaurants', { ...form, taxPercent: 0 });
      if (activeRequestId) {
        await api.delete(`/superadmin/requests/${activeRequestId}`).catch(() => {});
        setActiveRequestId('');
      }
      toast.success(`${form.name} created`);
      setOpen(false);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const applyStatus = async (r, next) => {
    setBusyId(r._id);
    try {
      const { data } = await api.patch(`/superadmin/restaurants/${r._id}/status`, { subscriptionStatus: next });
      setRestaurants((prev) => upsertById(prev, { ...r, ...data.restaurant }));
      toast.success(`${r.name} is now ${next}`);
      setConfirmSuspend(null);
    } catch (err) {
      toast.error(errMsg(err));
      setConfirmSuspend(null);
    } finally {
      setBusyId('');
    }
  };

  const toggle = (r) => {
    const next = r.subscriptionStatus === 'active' ? 'suspended' : 'active';
    if (next === 'suspended') setConfirmSuspend(r);
    else applyStatus(r, next);
  };

  const dismissRequest = async (id) => {
    try {
      await api.delete(`/superadmin/requests/${id}`);
      setRequests((prev) => removeById(prev, id));
      toast.info('Request dismissed');
    } catch (err) {
      toast.error(errMsg(err));
    }
  };

  const prefillFromRequest = (req) => {
    setError('');
    setActiveRequestId(req._id);
    setForm({ ...EMPTY, name: req.businessName, adminName: req.contactName, adminEmail: req.email });
    setOpen(true);
  };

  return (
    <DashboardLayout
      title={tab === 'website' ? 'Website Control Panel' : 'Platform Admin'}
      nav={TABS}
      activeKey={tab}
      onSelect={setTab}
      showSound={false}
    >
      <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto border-b border-stone-200 pb-3">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === key
                ? 'bg-amber-500 text-white shadow-sm'
                : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
            }`}
          >
            <Icon size={16} /> {label}
          </button>
        ))}
      </div>

      {tab === 'website' ? (
        <WebsitePanel />
      ) : (
        <>
      {requests.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
            <Inbox size={18} className="text-amber-500" /> Incoming Client &amp; Kitchen Requests
            <span className="badge bg-amber-500 text-white">{requests.length}</span>
          </h2>
          <div className="card divide-y divide-amber-100 border-amber-300 bg-amber-50/40">
            {requests.map((req) => (
              <div key={req._id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="font-bold text-stone-900">{req.businessName}</p>
                    <span className="badge bg-white capitalize text-stone-600 ring-1 ring-stone-200">{req.type}</span>
                  </div>
                  <p className="text-xs text-stone-600">
                    {req.contactName} · {req.email}{req.phone ? ` · ${req.phone}` : ''}
                  </p>
                  {req.notes && <p className="mt-0.5 text-xs text-stone-500">{req.notes}</p>}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => prefillFromRequest(req)} className="btn-primary !px-3 !py-1.5 text-xs">
                    <Plus size={14} /> Create account
                  </button>
                  <button type="button" onClick={() => dismissRequest(req._id)} className="btn-danger !px-3 !py-1.5 text-xs">
                    <Trash2 size={14} /> Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="mb-5 flex items-center justify-between">
        <p className="text-sm text-stone-500">{restaurants.length} restaurants on the platform</p>
        <button
          className="btn-primary"
          onClick={() => {
            setError('');
            setActiveRequestId('');
            setForm(EMPTY);
            setOpen(true);
          }}
        >
          <Plus size={18} /> New restaurant
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : restaurants.length === 0 ? (
        <EmptyState icon={Building2} title="No restaurants yet" />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {restaurants.map((r) => (
            <div key={r._id} className="card p-5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="truncate text-lg font-extrabold text-stone-900">{r.name}</h3>
                  <p className="text-xs font-semibold text-stone-400">/{r.slug}</p>
                </div>
                <StatusBadge status={r.subscriptionStatus} />
              </div>
              <dl className="mt-4 space-y-1.5 text-sm text-stone-600">
                <div className="flex justify-between"><dt>Admin</dt><dd className="max-w-[60%] truncate font-semibold">{r.admin?.email || '—'}</dd></div>
                <div className="flex justify-between"><dt>Tables</dt><dd className="font-semibold">{r.tableCount}</dd></div>
                <div className="flex justify-between"><dt>Currency</dt><dd className="font-semibold">{r.currency}</dd></div>
              </dl>
              <button
                onClick={() => toggle(r)}
                disabled={busyId === r._id}
                className={`mt-4 w-full ${r.subscriptionStatus === 'active' ? 'btn-danger' : 'btn-success'}`}
              >
                <Power size={16} /> {r.subscriptionStatus === 'active' ? 'Suspend' : 'Reactivate'}
              </button>
            </div>
          ))}
        </div>
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="Create restaurant">
        <form onSubmit={create} className="space-y-4 p-5">
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">Restaurant name</label>
              <input required className="input" value={form.name} onChange={set('name')} />
            </div>
            <div>
              <label className="label">Slug (optional)</label>
              <input className="input" placeholder="auto from name" value={form.slug} onChange={set('slug')} />
            </div>
            <div className="col-span-2">
              <label className="label">Currency</label>
              <input required maxLength={8} className="input uppercase" value={form.currency} onChange={set('currency')} />
            </div>
          </div>
          <p className="border-t border-stone-100 pt-3 text-xs font-bold uppercase tracking-wide text-stone-400">Initial admin account</p>
          <div>
            <label className="label">Admin name</label>
            <input required className="input" value={form.adminName} onChange={set('adminName')} />
          </div>
          <div>
            <label className="label">Admin email</label>
            <input required type="email" className="input" value={form.adminEmail} onChange={set('adminEmail')} autoComplete="off" />
          </div>
          <div>
            <label className="label">Admin password</label>
            <input required type="password" minLength={6} className="input" value={form.adminPassword} onChange={set('adminPassword')} autoComplete="new-password" />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
            <button className="btn-primary" disabled={saving}>{saving ? 'Creating…' : 'Create restaurant'}</button>
          </div>
        </form>
      </Modal>

        <ConfirmDialog
          open={Boolean(confirmSuspend)}
          title={`Suspend ${confirmSuspend?.name || 'restaurant'}?`}
          message="Guests at this restaurant will immediately be blocked from placing new orders until reactivated."
          confirmLabel="Suspend restaurant"
          busy={Boolean(confirmSuspend && busyId === confirmSuspend._id)}
          onConfirm={() => confirmSuspend && applyStatus(confirmSuspend, 'suspended')}
          onCancel={() => setConfirmSuspend(null)}
        />
        </>
      )}
    </DashboardLayout>
  );
}
