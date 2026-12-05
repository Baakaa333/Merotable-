import { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, Eye, LayoutGrid, Plus, Printer, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import { upsertById, removeById } from '../../lib/format.js';

/** Draws the printable QR card to a canvas and downloads it as PNG. */
async function downloadCardPng(table, restaurantName) {
  const W = 800;
  const H = 1100;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = table.qrDataUrl;
  });

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
  const grad = ctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, '#f59e0b');
  grad.addColorStop(1, '#d97706');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, 230);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText(restaurantName, W / 2, 110, W - 80);
  ctx.font = '28px Arial, sans-serif';
  ctx.fillText('Scan to view the menu & order', W / 2, 170);

  ctx.drawImage(img, 100, 290, 600, 600);

  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 76px Arial, sans-serif';
  ctx.fillText(table.tableNumber, W / 2, 990, W - 80);
  ctx.fillStyle = '#a8a29e';
  ctx.font = '24px Arial, sans-serif';
  ctx.fillText('Powered by MeroTable', W / 2, 1050);

  const link = document.createElement('a');
  link.download = `${restaurantName}-${table.tableNumber}-QR.png`.replace(/\s+/g, '_');
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function QrCard({ table, restaurantName }) {
  return (
    <div id="print-card" className="mx-auto w-72 overflow-hidden rounded-3xl border border-stone-200 bg-white text-center shadow-lg">
      <div className="bg-gradient-to-r from-amber-500 to-amber-600 px-4 py-5 text-white">
        <p className="font-display text-xl font-bold leading-tight">{restaurantName}</p>
        <p className="mt-1 text-xs text-amber-50">Scan to view the menu &amp; order</p>
      </div>
      <img src={table.qrDataUrl} alt={`QR code for ${table.tableNumber}`} className="mx-auto mt-4 h-56 w-56" />
      <p className="mt-2 text-3xl font-extrabold text-stone-900">{table.tableNumber}</p>
      <p className="mb-4 mt-1 text-[11px] text-stone-400">Powered by MeroTable</p>
    </div>
  );
}

export default function Tables() {
  const token = useAuthStore((s) => s.token);
  const restaurant = useAuthStore((s) => s.restaurant);
  const [tables, setTables] = useState([]);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({ tableNumber: '', capacity: 4 });
  const [adding, setAdding] = useState(false);
  const [preview, setPreview] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get('/admin/tables');
      setTables(data.tables);
    } catch (err) {
      toast.error(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Live status updates (merge into existing rows to keep the generated QR data).
  useSocket({
    token,
    events: {
      'table:updated': ({ table }) =>
        setTables((prev) => (prev.some((t) => t._id === table._id) ? prev.map((t) => (t._id === table._id ? { ...t, ...table } : t)) : prev)),
      'table:deleted': ({ tableId }) => setTables((prev) => removeById(prev, tableId)),
    },
  });

  const addTable = async (e) => {
    e.preventDefault();
    setAdding(true);
    setError('');
    try {
      const { data } = await api.post('/admin/tables', { tableNumber: form.tableNumber, capacity: Number(form.capacity) });
      setTables((prev) => upsertById(prev, data.table));
      setForm({ tableNumber: '', capacity: 4 });
      toast.success(`${data.table.tableNumber} added`);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setAdding(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeleting(true);
    setError('');
    try {
      await api.delete(`/admin/tables/${confirmDelete._id}`);
      setTables((prev) => removeById(prev, confirmDelete._id));
      toast.success(`${confirmDelete.tableNumber} deleted`);
      setConfirmDelete(null);
    } catch (err) {
      const message = errMsg(err);
      setError(message);
      toast.error(message);
      setConfirmDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={addTable} className="card space-y-3 p-5">
        <h2 className="text-sm font-bold uppercase tracking-wide text-stone-700">Add a new table</h2>
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[180px] flex-1">
            <label className="label" htmlFor="tn">Table name / number</label>
            <input id="tn" required className="input" placeholder="e.g. Table 6 or Garden 3" value={form.tableNumber} onChange={(e) => setForm({ ...form, tableNumber: e.target.value })} />
          </div>
          <div className="w-28">
            <label className="label" htmlFor="cap">Seats</label>
            <input id="cap" type="number" min="1" max="100" className="input" value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} />
          </div>
          <button className="btn-primary" disabled={adding}>
            <Plus size={18} /> {adding ? 'Adding…' : 'Add table'}
          </button>
        </div>
      </form>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}

      {loading ? (
        <Spinner />
      ) : tables.length === 0 ? (
        <EmptyState icon={LayoutGrid} title="No tables yet" hint="Add your first table above to generate a QR code." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((t) => (
            <div key={t._id} className="card flex items-center gap-4 p-4">
              <button onClick={() => setPreview(t)} className="shrink-0 overflow-hidden rounded-xl border border-stone-200" aria-label={`View QR for ${t.tableNumber}`}>
                <img src={t.qrDataUrl} alt="" className="h-24 w-24" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-lg font-extrabold text-stone-900">{t.tableNumber}</p>
                <p className="mb-2 text-xs font-semibold text-stone-500">{t.capacity} seats</p>
                <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling staff' : t.status} />
                <div className="mt-3 flex flex-wrap gap-2">
                  <a href={t.path || t.url} target="_blank" rel="noreferrer" className="btn-primary !px-3 !py-1.5 text-xs">
                    <ExternalLink size={14} /> Open menu
                  </a>
                  <button type="button" onClick={() => setPreview(t)} className="btn-secondary !px-3 !py-1.5 text-xs">
                    <Eye size={14} /> QR card
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(t)} className="btn-danger !px-3 !py-1.5 text-xs">
                    <Trash2 size={14} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title="Printable QR card" width="max-w-md">
        {preview && (
          <div className="space-y-4 bg-stone-50 p-5">
            <QrCard table={preview} restaurantName={restaurant?.name || 'MeroTable'} />
            <p className="break-all text-center text-xs text-stone-400">{preview.url}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <a href={preview.path || preview.url} target="_blank" rel="noreferrer" className="btn-secondary">
                <ExternalLink size={16} /> Open menu
              </a>
              <button type="button" onClick={() => window.print()} className="btn-secondary">
                <Printer size={16} /> Print
              </button>
              <button type="button" onClick={() => downloadCardPng(preview, restaurant?.name || 'MeroTable').catch(() => toast.error('Could not create the image'))} className="btn-primary">
                <Download size={16} /> Download PNG
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.tableNumber || 'table'}?`}
        message="This table and its QR code will be permanently removed. Occupied or calling tables must be cleared first."
        confirmLabel="Delete table"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
