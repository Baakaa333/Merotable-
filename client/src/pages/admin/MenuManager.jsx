import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, UtensilsCrossed } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, Switch, VegBadge } from '../../components/ui.jsx';
import { formatMoney, removeById, upsertById } from '../../lib/format.js';

const EMPTY = { name: '', description: '', category: '', price: '', imageUrl: '', isVeg: true, station: 'kitchen' };

function ItemForm({ initial, categories, onSubmit, onCancel, saving, error }) {
  const [f, setF] = useState(initial);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...f, price: Number(f.price) });
      }}
      className="space-y-4 p-5"
    >
      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-700">{error}</div>}
      <div>
        <label className="label">Food / Drink Name</label>
        <input required className="input" placeholder="e.g. Chicken Momo" value={f.name} onChange={set('name')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Price</label>
          <input required type="number" min="0" step="any" className="input" placeholder="e.g. 220" value={f.price} onChange={set('price')} />
        </div>
        <div>
          <label className="label">Category</label>
          <input required list="cats" className="input" value={f.category} onChange={set('category')} placeholder="e.g. Momo" />
          <datalist id="cats">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>
      </div>
      <div>
        <label className="label">Description</label>
        <textarea rows={2} className="input" placeholder="Short description for guests" value={f.description} onChange={set('description')} />
      </div>
      <div>
        <label className="label">Image URL (optional)</label>
        <input type="url" className="input" placeholder="https://…" value={f.imageUrl} onChange={set('imageUrl')} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Type</label>
          <div className="flex gap-1 rounded-xl bg-stone-100 p-1">
            {[
              [true, 'Veg'],
              [false, 'Non-veg'],
            ].map(([val, label]) => (
              <button
                type="button"
                key={label}
                onClick={() => setF({ ...f, isVeg: val })}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold ${f.isVeg === val ? 'bg-white shadow' : 'text-stone-500'}`}
              >
                <VegBadge isVeg={val} /> {label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="label">Station</label>
          <select className="input" value={f.station} onChange={set('station')}>
            <option value="kitchen">Kitchen</option>
            <option value="bar">Bar</option>
          </select>
        </div>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="btn-ghost">Cancel</button>
        <button className="btn-primary" disabled={saving}>{saving ? 'Saving…' : 'Save food item'}</button>
      </div>
    </form>
  );
}

export default function MenuManager() {
  const token = useAuthStore((s) => s.token);
  const currency = useAuthStore((s) => s.restaurant?.currency) || 'NPR';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null); // null | {} (new) | item
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [filter, setFilter] = useState('All');
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/menu');
      setItems(data.items);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useSocket({
    token,
    onConnect: load,
    events: { 'menu:updated': ({ item }) => setItems((prev) => (item.isDeleted ? removeById(prev, item._id) : upsertById(prev, item))) },
  });

  const categories = useMemo(() => [...new Set(items.map((i) => i.category))].sort(), [items]);
  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((i) => (filter === 'All' || i.category === filter) && (!q || i.name.toLowerCase().includes(q) || i.category.toLowerCase().includes(q)))
      .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  }, [items, filter, search]);

  const save = async (values) => {
    setSaving(true);
    setFormError('');
    try {
      if (editing?._id) {
        const { data } = await api.put(`/admin/menu/${editing._id}`, values);
        setItems((prev) => upsertById(prev, data.item));
        toast.success('Food item updated');
      } else {
        const { data } = await api.post('/admin/menu', values);
        setItems((prev) => upsertById(prev, data.item));
        toast.success('Food item added');
      }
      setEditing(null);
    } catch (err) {
      setFormError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleStock = async (item, isAvailable) => {
    setBusyId(item._id);
    setItems((prev) => upsertById(prev, { ...item, isAvailable }));
    try {
      await api.patch(`/menu/${item._id}/stock`, { isAvailable });
    } catch (err) {
      setItems((prev) => upsertById(prev, item));
      toast.error(errMsg(err));
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/menu/${confirmDelete._id}`);
      setItems((prev) => removeById(prev, confirmDelete._id));
      toast.success(`"${confirmDelete.name}" deleted`);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(errMsg(err));
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="card flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[200px] flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
          <input className="input pl-10" placeholder="Search food items" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input !w-auto" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter by category">
          <option>All</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <button
          type="button"
          className="btn-primary"
          onClick={() => {
            setFormError('');
            setEditing({});
          }}
        >
          <Plus size={18} /> Add food item
        </button>
      </div>

      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="No food items found" hint="Click 'Add food item' above to add a dish or drink." />
      ) : (
        <div className="card divide-y divide-stone-100">
          {visible.map((item) => (
            <div key={item._id} className="flex flex-wrap items-center gap-3 px-4 py-3.5 sm:flex-nowrap">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-amber-50">
                {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} /> : <UtensilsCrossed size={20} className="text-amber-300" />}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <VegBadge isVeg={item.isVeg} />
                  <p className={`truncate font-bold ${item.isAvailable ? 'text-stone-900' : 'text-stone-400 line-through'}`}>{item.name}</p>
                </div>
                <p className="text-xs text-stone-500">
                  {item.category} · {item.station === 'bar' ? 'Bar' : 'Kitchen'}
                </p>
              </div>
              <p className="w-24 text-right font-bold text-stone-900">{formatMoney(item.price, currency)}</p>
              <div className="flex w-28 items-center gap-2">
                <Switch checked={item.isAvailable} disabled={busyId === item._id} onChange={(v) => toggleStock(item, v)} label={`Stock for ${item.name}`} />
                <span className={`text-xs font-semibold ${item.isAvailable ? 'text-emerald-600' : 'text-red-600'}`}>{item.isAvailable ? 'In stock' : 'Out'}</span>
              </div>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setEditing(item);
                  }}
                  className="btn-secondary !px-3 !py-1.5 text-xs"
                >
                  <Pencil size={14} /> Edit
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(item)}
                  className="btn-danger !px-3 !py-1.5 text-xs"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?._id ? 'Edit food item' : 'Add food item'}>
        {editing !== null && (
          <ItemForm
            key={editing._id || 'new'}
            initial={editing._id ? { ...EMPTY, ...editing, price: String(editing.price) } : EMPTY}
            categories={categories}
            onSubmit={save}
            onCancel={() => setEditing(null)}
            saving={saving}
            error={formError}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete "${confirmDelete?.name || 'item'}"?`}
        message="This food item will be removed from the live menu immediately. Past orders referencing it are safely preserved."
        confirmLabel="Delete item"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
