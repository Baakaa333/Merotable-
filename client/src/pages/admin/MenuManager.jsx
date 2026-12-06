import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, ImagePlus, Pencil, Plus, Search, Trash2, UtensilsCrossed, X } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, Switch, VegBadge } from '../../components/ui.jsx';
import { formatMoney, removeById, upsertById } from '../../lib/format.js';

const EMPTY = { name: '', description: '', category: '', price: '', imageUrl: '', isVeg: true, station: 'kitchen' };

/** Resizes & compresses a chosen/captured image file to a lightweight JPEG data URL (max 600px). */
function compressImageFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const MAX = 600;
        let { width, height } = img;
        if (width > MAX || height > MAX) {
          if (width >= height) {
            height = Math.round((height * MAX) / width);
            width = MAX;
          } else {
            width = Math.round((width * MAX) / height);
            height = MAX;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function ItemForm({ initial, categories, onSubmit, onCancel, saving, error }) {
  const [f, setF] = useState(initial);
  const [imgBusy, setImgBusy] = useState(false);
  const [imgError, setImgError] = useState('');
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setImgError('Please choose an image file');
      return;
    }
    setImgError('');
    setImgBusy(true);
    try {
      const dataUrl = await compressImageFile(file);
      setF((prev) => ({ ...prev, imageUrl: dataUrl }));
    } catch (err) {
      setImgError(err.message || 'Could not process image');
    } finally {
      setImgBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ ...f, price: Number(f.price) });
      }}
      className="space-y-4 p-4 sm:p-5"
    >
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      <div>
        <label className="label">Item name</label>
        <input required className="input" placeholder="Chicken Momo" value={f.name} onChange={set('name')} />
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label">Price</label>
          <input required type="number" min="0" step="any" className="input font-mono tabular-nums" placeholder="220" value={f.price} onChange={set('price')} />
        </div>
        <div>
          <label className="label">Category</label>
          <input required list="cats" className="input" value={f.category} onChange={set('category')} placeholder="Momo" />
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
        <label className="label">Photo (optional)</label>
        <input ref={galleryRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
        <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={handleFile} />

        {f.imageUrl ? (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#111111]/10 bg-[#fafafa] p-3 sm:flex-nowrap sm:gap-4">
            <img src={f.imageUrl} alt="Dish preview" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
            <div className="flex min-w-0 flex-1 flex-wrap gap-2">
              <button type="button" disabled={imgBusy} onClick={() => galleryRef.current?.click()} className="btn-secondary btn-sm">
                <ImagePlus size={13} strokeWidth={1.5} /> Gallery
              </button>
              <button type="button" disabled={imgBusy} onClick={() => cameraRef.current?.click()} className="btn-secondary btn-sm">
                <Camera size={13} strokeWidth={1.5} /> Camera
              </button>
              <button type="button" onClick={() => setF({ ...f, imageUrl: '' })} className="btn-danger btn-sm">
                <X size={13} strokeWidth={1.5} /> Remove
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
            <button
              type="button"
              disabled={imgBusy}
              onClick={() => galleryRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#111111]/15 bg-[#fafafa] px-3 py-4 text-xs font-medium text-[#525252] transition-colors hover:border-[#111111] hover:text-[#111111]"
            >
              <ImagePlus size={18} strokeWidth={1.5} />
              <span>{imgBusy ? 'Processing…' : 'Upload photo'}</span>
            </button>
            <button
              type="button"
              disabled={imgBusy}
              onClick={() => cameraRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed border-[#111111]/15 bg-[#fafafa] px-3 py-4 text-xs font-medium text-[#525252] transition-colors hover:border-[#111111] hover:text-[#111111]"
            >
              <Camera size={18} strokeWidth={1.5} />
              <span>{imgBusy ? 'Processing…' : 'Take photo'}</span>
            </button>
          </div>
        )}
        {imgError && <p className="mt-1.5 text-xs font-medium text-[#b91c1c]">{imgError}</p>}
      </div>

      <div>
        <label className="label">Dietary type</label>
        <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-[#f5f5f5] p-1">
          {[
            [true, 'Vegetarian'],
            [false, 'Non-vegetarian'],
          ].map(([val, label]) => (
            <button
              type="button"
              key={label}
              aria-pressed={f.isVeg === val}
              onClick={() => setF({ ...f, isVeg: val })}
              className={`flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:text-[13px] ${
                f.isVeg === val ? 'bg-[#ffffff] text-[#111111] shadow-[0_1px_2px_rgba(17,17,19,0.06)]' : 'text-[#525252]'
              }`}
            >
              <VegBadge isVeg={val} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Save item'}
        </button>
      </div>
    </form>
  );
}

export default function MenuManager() {
  const token = useAuthStore((s) => s.token);
  const currency = useAuthStore((s) => s.restaurant?.currency) || 'NPR';
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(null);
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
        toast.success('Menu item updated');
      } else {
        const { data } = await api.post('/admin/menu', values);
        setItems((prev) => upsertById(prev, data.item));
        toast.success('Menu item added');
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
      <div className="card grid grid-cols-1 gap-2.5 p-3.5 sm:flex sm:flex-wrap sm:items-center sm:gap-3 sm:p-4">
        <div className="relative min-w-0 flex-1">
          <Search size={15} strokeWidth={1.5} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b6b6b]" />
          <input className="input pl-9" placeholder="Search menu items" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex items-center gap-2 sm:contents">
          <select
            className="input min-w-0 flex-1 sm:!w-auto sm:flex-none"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter by category"
          >
            <option>All</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn-primary h-10 shrink-0"
            onClick={() => {
              setFormError('');
              setEditing({});
            }}
          >
            <Plus size={16} strokeWidth={1.5} /> Add item
          </button>
        </div>
      </div>

      {loading ? (
        <Spinner />
      ) : visible.length === 0 ? (
        <EmptyState icon={UtensilsCrossed} title="No menu items found" hint="Add a dish or drink using the button above." />
      ) : (
        <div className="card divide-y divide-[#111111]/[0.08] overflow-hidden">
          {visible.map((item) => (
            <div key={item._id} className="flex flex-col gap-3 px-4 py-3.5 md:flex-row md:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#f5f5f5]">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt="" className="h-full w-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                  ) : (
                    <UtensilsCrossed size={17} strokeWidth={1.5} className="text-[#6b6b6b]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <VegBadge isVeg={item.isVeg} />
                    <p className={`truncate text-sm font-medium ${item.isAvailable ? 'text-[#111111]' : 'text-[#6b6b6b] line-through'}`}>
                      {item.name}
                    </p>
                  </div>
                  <p className="truncate text-xs text-[#6b6b6b]">{item.category}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2.5 md:flex-nowrap md:justify-end md:gap-4">
                <p className="font-mono text-sm font-medium tabular-nums text-[#111111] md:w-24 md:text-right">
                  {formatMoney(item.price, currency)}
                </p>
                <div className="flex items-center gap-2 md:w-28">
                  <Switch checked={item.isAvailable} disabled={busyId === item._id} onChange={(v) => toggleStock(item, v)} label={`Stock for ${item.name}`} />
                  <span className={`text-xs font-medium ${item.isAvailable ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
                    {item.isAvailable ? 'In stock' : 'Out'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setEditing(item);
                    }}
                    className="btn-secondary btn-sm"
                  >
                    <Pencil size={13} strokeWidth={1.5} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(item)}
                    className="btn-danger btn-sm"
                  >
                    <Trash2 size={13} strokeWidth={1.5} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing?._id ? 'Edit menu item' : 'Add menu item'}>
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
        title={`Delete "${confirmDelete?.name || 'item'}"`}
        message="This item will be removed from guest menus immediately. Past orders referencing it remain preserved."
        confirmLabel="Delete item"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
