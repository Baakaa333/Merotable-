import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2, UserPlus, Users } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { toast } from '../../store/toastStore.js';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner } from '../../components/ui.jsx';
import { removeById, upsertById } from '../../lib/format.js';

const ROLE_STYLE = { admin: 'bg-stone-800 text-white' };
const EMPTY = { name: '', email: '', password: '', role: 'staff' };

export default function Team() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [confirmRemove, setConfirmRemove] = useState(null);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/team');
      setUsers(data.users);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const { data } = await api.post('/admin/team', form);
      setUsers((prev) => upsertById(prev, data.user));
      setForm(EMPTY);
      toast.success(`${data.user.name} can now sign in as ${data.user.role}`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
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
      toast.success('Team member removed');
      setConfirmRemove(null);
    } catch (err) {
      toast.error(errMsg(err));
      setConfirmRemove(null);
    } finally {
      setRemoving(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <form onSubmit={create} className="card h-fit space-y-4 p-5">
        <div>
          <h2 className="flex items-center gap-2 font-bold text-stone-900">
            <UserPlus size={18} className="text-amber-500" /> Create Staff / Kitchen ID
          </h2>
          <p className="mt-1 text-xs text-stone-500">
            Staff and Kitchen members can sign in with this email &amp; password (or with Google if this is their Gmail).
          </p>
        </div>
        {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}
        <div>
          <label className="label">Full name</label>
          <input required className="input" placeholder="e.g. Sita Gurung" value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label">Email</label>
          <input required type="email" className="input" placeholder="staff@gmail.com" value={form.email} onChange={set('email')} autoComplete="off" />
        </div>
        <div>
          <label className="label">Password</label>
          <input required type="password" minLength={6} className="input" placeholder="Min 6 characters" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </div>
        <div>
          <label className="label">Role</label>
          <select className="input" value={form.role} onChange={set('role')}>
            <option value="staff">Staff / Waiter</option>
            <option value="kitchen">Kitchen</option>
          </select>
        </div>
        <button className="btn-primary w-full" disabled={saving}>{saving ? 'Creating…' : 'Create ID'}</button>
      </form>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-stone-900">
          <ShieldCheck size={18} className="text-emerald-600" /> Team members ({users.length})
        </h2>
        {loading ? (
          <Spinner />
        ) : users.length === 0 ? (
          <EmptyState icon={Users} title="No team members yet" hint="Create a Staff or Kitchen ID on the left." />
        ) : (
          <div className="card divide-y divide-stone-100">
            {users.map((u) => (
              <div key={u._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                {u.avatarUrl ? (
                  <img src={u.avatarUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 font-bold text-amber-700">
                    {u.name.charAt(0).toUpperCase()}
                  </span>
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

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title={`Remove ${confirmRemove?.name || 'team member'}?`}
        message="They will lose access to the restaurant immediately."
        confirmLabel="Remove member"
        busy={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmRemove(null)}
      />
    </div>
  );
}
