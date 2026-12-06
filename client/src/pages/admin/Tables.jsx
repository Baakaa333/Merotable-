import { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, Eye, LayoutGrid, Plus, Printer, Trash2 } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import Modal, { ConfirmDialog } from '../../components/Modal.jsx';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import { upsertById, removeById } from '../../lib/format.js';

/** Draws a clean minimalist printable QR table card to canvas and downloads PNG. */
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
  ctx.fillStyle = '#111111';
  ctx.fillRect(0, 0, W, 224);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 48px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(restaurantName, W / 2, 108, W - 96);
  ctx.fillStyle = '#d4d4d8';
  ctx.font = '400 24px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Scan to view the menu and order', W / 2, 162);

  ctx.drawImage(img, 110, 286, 580, 580);

  ctx.fillStyle = '#111111';
  ctx.font = '600 64px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(table.tableNumber, W / 2, 968, W - 96);
  ctx.fillStyle = '#6b6b6b';
  ctx.font = '400 22px "DM Sans", -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('MeroTable', W / 2, 1032);

  const link = document.createElement('a');
  link.download = `${restaurantName}-${table.tableNumber}-QR.png`.replace(/\s+/g, '_');
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function QrCard({ table, restaurantName }) {
  return (
    <div id="print-card" className="mx-auto w-full max-w-[288px] overflow-hidden rounded-[20px] border border-[#111111]/[0.12] bg-[#ffffff] text-center">
      <div className="bg-[#111111] px-5 py-5 text-white">
        <p className="text-lg font-medium leading-tight">{restaurantName}</p>
        <p className="mt-1 text-xs text-zinc-300">Scan to view the menu and order</p>
      </div>
      <div className="p-4 sm:p-5">
        <img src={table.qrDataUrl} alt={`QR code for ${table.tableNumber}`} className="mx-auto h-44 w-44 sm:h-52 sm:w-52" />
        <p className="mt-3 text-xl font-medium text-[#111111] sm:text-2xl">{table.tableNumber}</p>
        <p className="mt-1 text-xs text-[#6b6b6b]">MeroTable</p>
      </div>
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
      <form onSubmit={addTable} className="card space-y-3.5 p-4 sm:p-5">
        <h2 className="text-[15px] font-medium text-[#111111]">Add a table</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_7rem_auto] sm:items-end">
          <div className="min-w-0">
            <label className="label" htmlFor="tn">Table name or number</label>
            <input
              id="tn"
              required
              className="input"
              placeholder="Table 6 or Garden 3"
              value={form.tableNumber}
              onChange={(e) => setForm({ ...form, tableNumber: e.target.value })}
            />
          </div>
          <div>
            <label className="label" htmlFor="cap">Seats</label>
            <input
              id="cap"
              type="number"
              min="1"
              max="100"
              className="input font-mono tabular-nums"
              value={form.capacity}
              onChange={(e) => setForm({ ...form, capacity: e.target.value })}
            />
          </div>
          <button type="submit" className="btn-primary h-10 w-full sm:w-auto" disabled={adding}>
            <Plus size={16} strokeWidth={1.5} /> {adding ? 'Adding…' : 'Add table'}
          </button>
        </div>
      </form>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-[#b91c1c]">
          {error}
        </div>
      )}

      {loading ? (
        <Spinner />
      ) : tables.length === 0 ? (
        <EmptyState icon={LayoutGrid} title="No tables yet" hint="Add your first table above to generate its scannable QR code." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {tables.map((t) => (
            <div key={t._id} className="card flex flex-col gap-3 p-4 min-[380px]:flex-row min-[380px]:items-center sm:gap-4">
              <button
                type="button"
                onClick={() => setPreview(t)}
                className="shrink-0 self-start overflow-hidden rounded-xl border border-[#111111]/10 bg-[#ffffff] p-1 transition-colors hover:border-[#111111]/25 min-[380px]:self-center"
                aria-label={`View QR for ${t.tableNumber}`}
              >
                <img src={t.qrDataUrl} alt="" className="h-16 w-16 sm:h-20 sm:w-20" />
              </button>
              <div className="min-w-0 flex-1">
                <p className="truncate text-base font-medium text-[#111111]">{t.tableNumber}</p>
                <p className="mb-2 text-xs text-[#6b6b6b]">{t.capacity} seats</p>
                <StatusBadge status={t.status} label={t.status === 'calling' ? 'Calling staff' : undefined} />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  <a href={t.path || t.url} target="_blank" rel="noreferrer" className="btn-primary btn-sm">
                    <ExternalLink size={13} strokeWidth={1.5} /> Menu
                  </a>
                  <button type="button" onClick={() => setPreview(t)} className="btn-secondary btn-sm">
                    <Eye size={13} strokeWidth={1.5} /> QR card
                  </button>
                  <button type="button" onClick={() => setConfirmDelete(t)} className="btn-danger btn-sm">
                    <Trash2 size={13} strokeWidth={1.5} /> Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={Boolean(preview)} onClose={() => setPreview(null)} title="Printable QR card" width="max-w-md">
        {preview && (
          <div className="space-y-4 bg-[#fafafa] p-4 sm:p-5">
            <QrCard table={preview} restaurantName={restaurant?.name || 'MeroTable'} />
            <p className="break-all text-center font-mono text-[11px] text-[#6b6b6b]">{preview.url}</p>
            <div className="flex flex-wrap justify-center gap-2">
              <a href={preview.path || preview.url} target="_blank" rel="noreferrer" className="btn-secondary">
                <ExternalLink size={15} strokeWidth={1.5} /> Open menu
              </a>
              <button type="button" onClick={() => window.print()} className="btn-secondary">
                <Printer size={15} strokeWidth={1.5} /> Print
              </button>
              <button
                type="button"
                onClick={() => downloadCardPng(preview, restaurant?.name || 'MeroTable').catch(() => toast.error('Could not create the image'))}
                className="btn-primary"
              >
                <Download size={15} strokeWidth={1.5} /> Download PNG
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title={`Delete ${confirmDelete?.tableNumber || 'table'}`}
        message="This table and its QR code will be permanently removed. Occupied or calling tables must be cleared first."
        confirmLabel="Delete table"
        busy={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
}
