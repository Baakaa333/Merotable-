import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck2, ClipboardList, LayoutGrid, Plus, Receipt, UtensilsCrossed, Wallet } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import { formatMoney, formatTime, shortId } from '../../lib/format.js';

function Stat({ icon: Icon, label, value, tint }) {
  return (
    <div className="card flex items-center gap-4 p-5">
      <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${tint}`}>
        <Icon size={24} />
      </span>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{label}</p>
        <p className="text-2xl font-extrabold text-stone-900">{value}</p>
      </div>
    </div>
  );
}

export default function Overview({ onNavigateTab }) {
  const token = useAuthStore((s) => s.token);
  const restaurant = useAuthStore((s) => s.restaurant);
  const [data, setData] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/overview');
      setData(res.data);
    } catch (err) {
      toast.error(errMsg(err, 'Could not load overview'));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const { connected } = useSocket({
    token,
    onConnect: load,
    events: { 'order:new': load, 'order:updated': load, 'order:deleted': load, 'table:updated': load, 'restaurant:day_updated': load },
  });

  if (!data) return <Spinner />;
  const currency = restaurant?.currency || 'NPR';

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={ClipboardList} label="Orders today" value={data.totalOrders} tint="bg-amber-100 text-amber-700" />
        <Stat icon={Wallet} label="Revenue today" value={formatMoney(data.totalRevenue, currency)} tint="bg-emerald-100 text-emerald-700" />
        <Stat icon={LayoutGrid} label="Active tables" value={`${data.activeTables} / ${data.totalTables}`} tint="bg-sky-100 text-sky-700" />
        <Stat icon={Receipt} label="Live updates" value={connected ? 'Connected' : 'Offline'} tint={connected ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'} />
      </div>

      {onNavigateTab && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onNavigateTab('tables')}
            className="card flex items-center justify-between p-4 text-left transition hover:border-amber-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <LayoutGrid size={20} />
              </span>
              <div>
                <p className="font-bold text-stone-900">Manage Tables &amp; QR Codes</p>
                <p className="text-xs text-stone-500">Add new tables, download QR cards, or delete tables</p>
              </div>
            </div>
            <span className="btn-primary !px-3 !py-1.5 text-xs">
              <Plus size={14} /> Open
            </span>
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="card flex items-center justify-between p-4 text-left transition hover:border-emerald-300 hover:shadow-md"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
                <UtensilsCrossed size={20} />
              </span>
              <div>
                <p className="font-bold text-stone-900">Manage Food &amp; Menu Items</p>
                <p className="text-xs text-stone-500">Add, edit, toggle stock, or delete dishes &amp; drinks</p>
              </div>
            </div>
            <span className="btn-success !px-3 !py-1.5 text-xs">
              <Plus size={14} /> Open
            </span>
          </button>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-base font-bold text-stone-900">Recent orders</h2>
        {data.recentOrders.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No orders yet" hint="Orders placed by guests will appear here." />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-stone-100 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Table</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.recentOrders.map((o) => (
                  <tr key={o._id}>
                    <td className="px-4 py-3 font-semibold text-stone-700">#{shortId(o._id)}</td>
                    <td className="px-4 py-3 font-semibold text-stone-900">{o.tableNumber}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-stone-500">{o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-right font-bold">{formatMoney(o.totalAmount, currency)}</td>
                    <td className="px-4 py-3 text-right text-stone-500">{formatTime(o.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Daily Closing History — saved whenever End the Day is clicked */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
          <CalendarCheck2 size={18} className="text-emerald-600" /> Daily History (Orders &amp; Revenue)
        </h2>
        {(data.dayHistory || []).length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No closed days recorded yet"
            hint="When you click End the Day, that day's total orders and revenue are permanently saved here."
          />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-stone-100 text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Service Hours</th>
                  <th className="px-4 py-3 text-center">Orders</th>
                  <th className="px-4 py-3 text-center">Items Sold</th>
                  <th className="px-4 py-3 text-right">Revenue</th>
                  <th className="px-4 py-3 text-right">Closed By</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(data.dayHistory || []).map((d) => (
                  <tr key={d._id}>
                    <td className="px-4 py-3 font-bold text-stone-900">
                      {new Date(d.endedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-stone-500">
                      {formatTime(d.startedAt)} – {formatTime(d.endedAt)}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-stone-800">{d.totalOrders}</td>
                    <td className="px-4 py-3 text-center text-stone-600">{d.totalItemsSold || 0}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-emerald-700">
                      {formatMoney(d.totalRevenue, currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-stone-500">{d.closedByName || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
