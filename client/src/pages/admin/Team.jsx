import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Download, ExternalLink, QrCode, RefreshCw, ShieldCheck, Trash2, UserPlus, Users, X } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner } from '../../components/ui.jsx';
import { removeById, upsertById } from '../../lib/format.js';

const ROLE_STYLE = { admin: 'bg-stone-800 text-white', kitchen: 'bg-orange-100 text-orange-800', staff: 'bg-emerald-100 text-emerald-800' };
const EMPTY = { name: '', email: '', password: '', role: 'staff' };

export default function Team() {
  const token = useAuthStore((s) => s.token);
  const restaurant = useAuthStore((s) => s.restaurant);

  const [users, setUsers] = useState([]);
  const [joinQr, setJoinQr] = useState(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [roleDrafts, setRoleDrafts] = useState({});
  const [busyId, setBusyId] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const [teamRes, qrRes] = await Promise.all([api.get('/admin/team'), api.get('/admin/team/join-qr')]);
      setUsers(teamRes.data.users);
      setJoinQr(qrRes.data);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Real-time notification when a staff member scans the QR and submits a join request.
  useSocket({
    token,
    events: {
      'team:updated': ({ user }) => {
        setUsers((prev) => upsertById(prev, user));
        if (user.status === 'pending') toast.info(`${user.name} requested to join your team`);
      },
    },
  });

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/admin/team', form);
      setUsers((prev) => upsertById(prev, { ...data.user, status: 'active' }));
      setForm(EMPTY);
      toast.success(`${data.user.name} can now sign in as ${data.user.role}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const verifyPending = async (user) => {
    const role = roleDrafts[user._id] || 'staff';
    setBusyId(user._id);
    try {
      const { data } = await api.patch(`/admin/team/${user._id}/verify`, { role });
      setUsers((prev) => upsertById(prev, data.user));
      toast.success(`${user.name} verified as ${role}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const changeRole = async (user, role) => {
    setBusyId(user._id);
    try {
      const { data } = await api.patch(`/admin/team/${user._id}/role`, { role });
      setUsers((prev) => upsertById(prev, data.user));
      toast.success(`${user.name} is now ${role}`);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmRemove = async () => {
    if (!confirmRemove) return;
    setRemoving(true);
    try {
      await api.delete(`/admin/team/${confirmRemove._id}`);
      setUsers((prev) => removeById(prev, confirmRemove._id));
      toast.success(confirmRemove.status === 'pending' ? 'Request rejected' : 'Team member removed');
      setConfirmRemove(null);
    } catch (err) {
      toast.error(errMsg(err));
      setConfirmRemove(null);
    } finally {
      setRemoving(false);
    }
  };

  const handleRegenerateQr = async () => {
    setRegenerating(true);
    try {
      const { data } = await api.post('/admin/team/join-qr/regenerate');
      setJoinQr(data);
      setConfirmRegen(false);
      toast.success('Staff Join QR regenerated — old QR is now invalid');
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setRegenerating(false);
    }
  };

  const downloadJoinQr = () => {
    if (!joinQr?.qrDataUrl) return;
    const link = document.createElement('a');
    link.download = `${restaurant?.name || 'MeroTable'}-Staff-Join-QR.png`.replace(/\s+/g, '_');
    link.href = joinQr.qrDataUrl;
    link.click();
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const pendingUsers = users.filter((u) => u.status === 'pending');
  const activeUsers = users.filter((u) => u.status !== 'pending');

  return (
    <div className="space-y-6">
      {/* Staff Join QR Card */}
      {joinQr && (
        <section className="card flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          <img src={joinQr.qrDataUrl} alt="Staff Join QR" className="h-36 w-36 shrink-0 self-center rounded-2xl border border-stone-200 p-1.5 sm:self-auto" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <QrCode size={18} className="text-amber-500" />
              <h2 className="text-base font-bold text-stone-900">Staff Join QR Code</h2>
            </div>
            <p className="text-sm text-stone-600">
              Let new staff scan this QR to create their ID with <strong>Google</strong> or <strong>Email &amp; Password</strong>. They stay locked until <strong>you verify them</strong> and assign their role (Staff or Kitchen) below.
            </p>
            <p className="break-all rounded-lg bg-stone-50 px-2.5 py-1.5 font-mono text-xs text-stone-500">{joinQr.url}</p>
            <div className="flex flex-wrap gap-2 pt-1">
              <a href={joinQr.path} target="_blank" rel="noreferrer" className="btn-primary !px-3.5 !py-2 text-xs">
                <ExternalLink size={14} /> Open join page
              </a>
              <button type="button" onClick={downloadJoinQr} className="btn-secondary !px-3.5 !py-2 text-xs">
                <Download size={14} /> Download QR
              </button>
              <button type="button" onClick={() => setConfirmRegen(true)} className="btn-secondary !px-3.5 !py-2 text-xs">
                <RefreshCw size={14} /> Regenerate QR
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Pending Verification Requests */}
      {pendingUsers.length > 0 && (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
            <Clock size={18} className="text-amber-500" /> Pending Admin Verification
            <span className="badge bg-amber-500 text-white">{pendingUsers.length}</span>
          </h2>
          <div className="card divide-y divide-amber-100 border-amber-300 bg-amber-50/40">
            {pendingUsers.map((u) => (
              <div key={u._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                {u.avatarUrl ? (
                  <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-200 font-bold text-amber-800">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-bold text-stone-900">{u.name}</p>
                    <span className="badge bg-white text-stone-600 ring-1 ring-stone-200">
                      {u.authProvider === 'google' ? 'Google' : 'Email'}
                    </span>
                  </div>
                  <p className="truncate text-sm text-stone-500">{u.email}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    className="input !w-auto !py-1.5 text-xs font-semibold"
                    value={roleDrafts[u._id] || 'staff'}
                    onChange={(e) => setRoleDrafts({ ...roleDrafts, [u._id]: e.target.value })}
                    aria-label={`Assign role for ${u.name}`}
                  >
                    <option value="staff">Staff / Waiter</option>
                    <option value="kitchen">Kitchen</option>
                  </select>
                  <button
                    type="button"
                    disabled={busyId === u._id}
                    onClick={() => verifyPending(u)}
                    className="btn-success !px-3 !py-1.5 text-xs"
                  >
                    <Check size={14} /> Verify &amp; Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === u._id}
                    onClick={() => setConfirmRemove(u)}
                    className="btn-danger !px-3 !py-1.5 text-xs"
                  >
                    <X size={14} /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <form onSubmit={create} className="card h-fit space-y-4 p-5">
          <h2 className="flex items-center gap-2 font-bold text-stone-900">
            <UserPlus size={18} className="text-amber-500" /> Add team member manually
          </h2>
          {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}
          <div>
            <label className="label">Full name</label>
            <input required className="input" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className="label">Email</label>
            <input required type="email" className="input" value={form.email} onChange={set('email')} autoComplete="off" />
          </div>
          <div>
            <label className="label">Temporary password</label>
            <input required type="password" minLength={6} className="input" value={form.password} onChange={set('password')} autoComplete="new-password" />
          </div>
          <div>
            <label className="label">Role</label>
            <select className="input" value={form.role} onChange={set('role')}>
              <option value="staff">Staff / Waiter</option>
              <option value="kitchen">Kitchen</option>
            </select>
          </div>
          <button className="btn-primary w-full" disabled={saving}>{saving ? 'Creating…' : 'Create account'}</button>
        </form>

        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
            <ShieldCheck size={18} className="text-emerald-600" /> Verified team ({activeUsers.length})
          </h2>
          {loading ? (
            <Spinner />
          ) : activeUsers.length === 0 ? (
            <EmptyState icon={Users} title="No verified team members" />
          ) : (
            <div className="card divide-y divide-stone-100">
              {activeUsers.map((u) => (
                <div key={u._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                  {u.avatarUrl ? (
                    <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">{u.name.charAt(0).toUpperCase()}</span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-stone-900">{u.name}</p>
                    <p className="truncate text-sm text-stone-500">{u.email}</p>
                  </div>
                  {u.role === 'admin' ? (
                    <span className={`badge capitalize ${ROLE_STYLE.admin}`}>admin</span>
                  ) : (
                    <>
                      <select
                        className="input !w-auto !py-1.5 text-xs font-semibold"
                        value={u.role}
                        disabled={busyId === u._id}
                        onChange={(e) => changeRole(u, e.target.value)}
                        aria-label={`Change role for ${u.name}`}
                      >
                        <option value="staff">Staff / Waiter</option>
                        <option value="kitchen">Kitchen</option>
                      </select>
                      <button type="button" onClick={() => setConfirmRemove(u)} className="btn-danger !px-3 !py-1.5 text-xs">
                        <Trash2 size={14} /> Remove
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title={confirmRemove?.status === 'pending' ? `Reject ${confirmRemove?.name}?` : `Remove ${confirmRemove?.name || 'team member'}?`}
        message={
          confirmRemove?.status === 'pending'
            ? 'This pending join request will be deleted and they will not be granted access.'
            : 'They will lose access to the restaurant immediately.'
        }
        confirmLabel={confirmRemove?.status === 'pending' ? 'Reject request' : 'Remove member'}
        busy={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmRemove(null)}
      />

      <ConfirmDialog
        open={confirmRegen}
        title="Regenerate Staff Join QR?"
        message="The previous Staff Join QR code will stop working immediately. Already-verified staff will keep their access."
        confirmLabel="Regenerate QR"
        danger={false}
        busy={regenerating}
        onConfirm={handleRegenerateQr}
        onCancel={() => setConfirmRegen(false)}
      />
    </div>
  );
}
