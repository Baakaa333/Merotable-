import { useCallback, useEffect, useState } from 'react';
import { Trash2, UserPlus, Users } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { toast } from '../../store/toastStore.js';
import { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner } from '../../components/ui.jsx';
import { removeById, upsertById } from '../../lib/format.js';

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
      <form onSubmit={create} className="card h-fit space-y-4 p-4 sm:p-5">
        <div>
          <h2 className="text-[15px] font-medium text-[#111111]">Create team account</h2>
          <p className="mt-1 text-xs text-[#6b6b6b]">
            Staff and kitchen members sign in at `/login` with these credentials.
          </p>
        </div>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#b91c1c]">
            {error}
          </div>
        )}

        <div>
          <label className="label">Full name</label>
          <input required className="input" placeholder="Sita Gurung" value={form.name} onChange={set('name')} />
        </div>
        <div>
          <label className="label">Email</label>
          <input required type="email" className="input" placeholder="staff@restaurant.com" value={form.email} onChange={set('email')} autoComplete="off" />
        </div>
        <div>
          <label className="label">Password</label>
          <input required type="password" minLength={6} className="input" placeholder="Minimum 6 characters" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </div>
        <div>
          <label className="label">Role</label>
          <select className="input" value={form.role} onChange={set('role')}>
            <option value="staff">Staff / Waiter</option>
            <option value="kitchen">Kitchen</option>
          </select>
        </div>
        <button type="submit" className="btn-primary h-10 w-full" disabled={saving}>
          <UserPlus size={15} strokeWidth={1.5} /> {saving ? 'Creating…' : 'Create account'}
        </button>
      </form>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-[15px] font-medium text-[#111111]">Team members</h2>
          <span className="badge bg-[#f5f5f5] text-[#525252]">{users.length}</span>
        </div>

        {loading ? (
          <Spinner />
        ) : users.length === 0 ? (
          <EmptyState icon={Users} title="No team members yet" hint="Create a staff or kitchen account on the left." />
        ) : (
          <div className="card divide-y divide-[#111111]/[0.08] overflow-hidden">
            {users.map((u) => (
              <div key={u._id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  {u.avatarUrl ? (
                    <img src={u.avatarUrl} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />
                  ) : (
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#f5f5f5] text-sm font-medium text-[#111111]">
                      {u.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-[#111111]">{u.name}</p>
                    <p className="truncate text-xs text-[#6b6b6b]">{u.email}</p>
                  </div>
                </div>
                {u.role === 'admin' ? (
                  <span className="badge w-fit shrink-0 bg-[#111111] text-white">Admin</span>
                ) : (
                  <div className="flex w-full items-center gap-2 sm:w-auto sm:shrink-0">
                    <select
                      className="input !h-8 min-w-0 flex-1 !py-1 text-xs font-medium sm:!w-auto sm:flex-none"
                      value={u.role}
                      disabled={busyId === u._id}
                      onChange={(e) => changeRole(u, e.target.value)}
                      aria-label={`Change role for ${u.name}`}
                    >
                      <option value="staff">Staff / Waiter</option>
                      <option value="kitchen">Kitchen</option>
                    </select>
                    <button type="button" onClick={() => setConfirmRemove(u)} className="btn-danger shrink-0 btn-sm">
                      <Trash2 size={13} strokeWidth={1.5} /> Remove
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(confirmRemove)}
        title={`Remove ${confirmRemove?.name || 'team member'}`}
        message="They will lose access to this restaurant workspace immediately."
        confirmLabel="Remove member"
        busy={removing}
        onConfirm={handleConfirmRemove}
        onCancel={() => setConfirmRemove(null)}
      />
    </div>
  );
}
