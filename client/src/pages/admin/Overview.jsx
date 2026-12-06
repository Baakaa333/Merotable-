import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, CalendarCheck2, ClipboardList, LayoutGrid, UtensilsCrossed } from 'lucide-react';
import api, { errMsg } from '../../lib/api.js';
import { useAuthStore } from '../../store/authStore.js';
import { useSocket } from '../../hooks/useSocket.js';
import { toast } from '../../store/toastStore.js';
import { EmptyState, Spinner, StatusBadge } from '../../components/ui.jsx';
import { formatMoney, formatTime, shortId } from '../../lib/format.js';

function Stat({ label, value, tone = 'default' }) {
  const valCls =
    tone === 'brand'
      ? 'text-[#15803d]'
      : tone === 'danger'
        ? 'text-[#b91c1c]'
        : 'text-[#111111]';

  return (
    <div className="card p-4 sm:p-5">
      <p className="text-[13px] text-[#6b6b6b]">{label}</p>
      <p className={`mt-1.5 break-words font-mono text-xl font-medium tabular-nums sm:text-2xl ${valCls}`}>
        {value}
      </p>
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
    events: {
      'order:new': load,
      'order:updated': load,
      'order:deleted': load,
      'table:updated': load,
      'restaurant:day_updated': load,
    },
  });

  if (!data) return <Spinner />;
  const currency = restaurant?.currency || 'NPR';

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Stat label="Orders today" value={data.totalOrders} />
        <Stat label="Revenue today" value={formatMoney(data.totalRevenue, currency)} tone="brand" />
        <Stat label="Active tables" value={`${data.activeTables} / ${data.totalTables}`} />
        <Stat label="Realtime status" value={connected ? 'Connected' : 'Offline'} tone={connected ? 'brand' : 'danger'} />
      </div>

      {onNavigateTab && (
        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onNavigateTab('tables')}
            className="card flex items-center justify-between gap-4 p-4 text-left transition-colors hover:border-[#111111]/20 hover:bg-[#fafafa]/60"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f5f5f5] text-[#111111]">
                <LayoutGrid size={17} strokeWidth={1.5} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111111]">Tables &amp; QR codes</p>
                <p className="text-xs text-[#6b6b6b]">Add tables, download printable cards, or open live menus</p>
              </div>
            </div>
            <ArrowUpRight size={16} strokeWidth={1.5} className="shrink-0 text-[#6b6b6b]" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('menu')}
            className="card flex items-center justify-between gap-4 p-4 text-left transition-colors hover:border-[#111111]/20 hover:bg-[#fafafa]/60"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f5f5f5] text-[#111111]">
                <UtensilsCrossed size={17} strokeWidth={1.5} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-medium text-[#111111]">Food &amp; menu items</p>
                <p className="text-xs text-[#6b6b6b]">Add dishes, adjust pricing, or toggle live availability</p>
              </div>
            </div>
            <ArrowUpRight size={16} strokeWidth={1.5} className="shrink-0 text-[#6b6b6b]" />
          </button>
        </div>
      )}

      <section>
        <h2 className="mb-3 text-[15px] font-medium text-[#111111]">Recent orders</h2>
        {data.recentOrders.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No orders yet" hint="Orders placed by guests appear here in real time." />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-[#111111]/[0.08] bg-[#fafafa] text-xs font-medium text-[#6b6b6b]">
                <tr>
                  <th className="px-4 py-3 font-medium">Order</th>
                  <th className="px-4 py-3 font-medium">Table</th>
                  <th className="px-4 py-3 font-medium">Items</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 text-right font-medium">Total</th>
                  <th className="px-4 py-3 text-right font-medium">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/[0.08]">
                {data.recentOrders.map((o) => (
                  <tr key={o._id} className="transition-colors hover:bg-[#fafafa]/60">
                    <td className="px-4 py-3 font-mono text-xs text-[#525252]">#{shortId(o._id)}</td>
                    <td className="px-4 py-3 font-medium text-[#111111]">{o.tableNumber}</td>
                    <td className="max-w-[260px] truncate px-4 py-3 text-[#525252]">
                      {o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={o.status} /></td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-[#111111]">
                      {formatMoney(o.totalAmount, currency)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#6b6b6b]">
                      {formatTime(o.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-[15px] font-medium text-[#111111]">Daily closing history</h2>
        {(data.dayHistory || []).length === 0 ? (
          <EmptyState
            icon={CalendarCheck2}
            title="No closed days recorded"
            hint="Ending the service day permanently archives that day’s order count and revenue here."
          />
        ) : (
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-[#111111]/[0.08] bg-[#fafafa] text-xs font-medium text-[#6b6b6b]">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Service hours</th>
                  <th className="px-4 py-3 text-right font-medium">Orders</th>
                  <th className="px-4 py-3 text-right font-medium">Items sold</th>
                  <th className="px-4 py-3 text-right font-medium">Revenue</th>
                  <th className="px-4 py-3 text-right font-medium">Closed by</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#111111]/[0.08]">
                {(data.dayHistory || []).map((d) => (
                  <tr key={d._id} className="transition-colors hover:bg-[#fafafa]/60">
                    <td className="px-4 py-3 font-medium text-[#111111]">
                      {new Date(d.endedAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums text-[#525252]">
                      {formatTime(d.startedAt)} – {formatTime(d.endedAt)}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#111111]">{d.totalOrders}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-[#525252]">{d.totalItemsSold || 0}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs font-medium tabular-nums text-[#15803d]">
                      {formatMoney(d.totalRevenue, currency)}
                    </td>
                    <td className="px-4 py-3 text-right text-[#525252]">{d.closedByName || '—'}</td>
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
