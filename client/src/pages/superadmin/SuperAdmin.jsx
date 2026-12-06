import { useCallback, useEffect, useState } from 'react';
import { Building2, Globe, Plus, Power, Trash2 } from 'lucide-react';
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
  { key: 'website', label: 'Website content', icon: Globe },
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
      title={tab === 'website' ? 'Website content' : 'Platform admin'}
      nav={TABS}
      activeKey={tab}
      onSelect={setTab}
      showSound={false}
    >
      {/* Mobile-only tab bar (sidebar handles desktop) */}
      <div className="no-scrollbar -mx-4 mb-5 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:mb-6 sm:px-0 lg:hidden">
        {TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              tab === key
                ? 'bg-[#111111] text-white'
                : 'bg-[#f5f5f5] text-[#525252] hover:bg-[#e5e5e5] hover:text-[#111111]'
            }`}
          >
            <Icon size={14} strokeWidth={1.5} /> {label}
          </button>
        ))}
      </div>

      {tab === 'website' ? (
        <WebsitePanel />
      ) : (
        <>
          {requests.length > 0 && (
            <section className="mb-8 space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-[15px] font-medium text-[#111111]">Incoming onboarding requests</h2>
                <span className="badge bg-[#ebf7ef] text-[#15803d]">{requests.length}</span>
              </div>
              <div className="card divide-y divide-[#111111]/[0.08] overflow-hidden">
                {requests.map((req) => (
                  <div key={req._id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="break-words text-sm font-medium text-[#111111]">{req.businessName}</p>
                        <span className="badge bg-[#f5f5f5] capitalize text-[#525252]">{req.type}</span>
                      </div>
                      <p className="mt-0.5 break-words text-xs text-[#525252]">
                        {req.contactName} · {req.email}{req.phone ? ` · ${req.phone}` : ''}
                      </p>
                      {req.notes && <p className="mt-0.5 break-words text-xs text-[#6b6b6b]">{req.notes}</p>}
                    </div>
                    <div className="flex flex-wrap gap-2 sm:shrink-0">
                      <button type="button" onClick={() => prefillFromRequest(req)} className="btn-primary btn-sm">
                        <Plus size={13} strokeWidth={1.5} /> Create account
                      </button>
                      <button type="button" onClick={() => dismissRequest(req._id)} className="btn-danger btn-sm">
                        <Trash2 size={13} strokeWidth={1.5} /> Dismiss
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#6b6b6b]">
              <span className="font-mono font-medium tabular-nums text-[#111111]">{restaurants.length}</span>{' '}
              {restaurants.length === 1 ? 'restaurant' : 'restaurants'} on the platform
            </p>
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                setError('');
                setActiveRequestId('');
                setForm(EMPTY);
                setOpen(true);
              }}
            >
              <Plus size={16} strokeWidth={1.5} /> New restaurant
            </button>
          </div>

          {loading ? (
            <Spinner />
          ) : restaurants.length === 0 ? (
            <EmptyState icon={Building2} title="No restaurants yet" hint="Create your first restaurant workspace above." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {restaurants.map((r) => (
                <div key={r._id} className="card p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-base font-medium text-[#111111]">{r.name}</h3>
                      <p className="truncate font-mono text-xs text-[#6b6b6b]">/{r.slug}</p>
                    </div>
                    <div className="shrink-0">
                      <StatusBadge status={r.subscriptionStatus} />
                    </div>
                  </div>
                  <dl className="mt-4 space-y-2 border-t border-[#111111]/[0.08] pt-3.5 text-sm">
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#6b6b6b]">Admin</dt>
                      <dd className="max-w-[65%] truncate font-medium text-[#111111]">{r.admin?.email || '—'}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#6b6b6b]">Tables</dt>
                      <dd className="font-mono font-medium tabular-nums text-[#111111]">{r.tableCount}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className="text-[#6b6b6b]">Currency</dt>
                      <dd className="font-mono font-medium text-[#111111]">{r.currency}</dd>
                    </div>
                  </dl>
                  <button
                    type="button"
                    onClick={() => toggle(r)}
                    disabled={busyId === r._id}
                    className={`mt-4 w-full ${r.subscriptionStatus === 'active' ? 'btn-danger' : 'btn-success'}`}
                  >
                    <Power size={14} strokeWidth={1.5} /> {r.subscriptionStatus === 'active' ? 'Suspend' : 'Reactivate'}
                  </button>
                </div>
              ))}
            </div>
          )}

          <Modal open={open} onClose={() => setOpen(false)} title="Create restaurant">
            <form onSubmit={create} className="space-y-4 p-4 sm:p-5">
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#b91c1c]">
                  {error}
                </div>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Restaurant name</label>
                  <input required className="input" value={form.name} onChange={set('name')} />
                </div>
                <div>
                  <label className="label">Slug (optional)</label>
                  <input className="input" placeholder="Auto from name" value={form.slug} onChange={set('slug')} />
                </div>
                <div className="sm:col-span-2">
                  <label className="label">Currency</label>
                  <input required maxLength={8} className="input max-w-[160px] font-mono uppercase" value={form.currency} onChange={set('currency')} />
                </div>
              </div>

              <p className="border-t border-[#111111]/[0.08] pt-3 text-xs font-medium text-[#6b6b6b]">Initial admin account</p>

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

              <div className="flex flex-wrap justify-end gap-2 pt-2">
                <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  {saving ? 'Creating…' : 'Create restaurant'}
                </button>
              </div>
            </form>
          </Modal>

          <ConfirmDialog
            open={Boolean(confirmSuspend)}
            title={`Suspend ${confirmSuspend?.name || 'restaurant'}`}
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
