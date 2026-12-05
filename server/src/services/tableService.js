import Table from '../models/Table.js';
import Order from '../models/Order.js';
import StaffCall from '../models/StaffCall.js';
import { emitTableUpdated } from '../socket.js';

/**
 * Recomputes a table's status from its current session:
 *  - `calling`  while a staff call is still pending
 *  - `occupied` once the session has any orders or calls
 *  - `available` otherwise
 * Broadcasts `table:updated` to the staff room when it changes.
 */
export async function syncTableStatus(tableId) {
  const table = await Table.findById(tableId);
  if (!table) return null;
  const scope = { tableId: table._id, sessionId: table.activeSessionId };

  const [pendingCall, anyCall, anyOrder] = await Promise.all([
    StaffCall.exists({ ...scope, status: 'pending' }),
    StaffCall.exists(scope),
    Order.exists(scope),
  ]);

  const next = pendingCall ? 'calling' : anyOrder || anyCall ? 'occupied' : 'available';
  if (table.status !== next) {
    table.status = next;
    await table.save();
  }
  emitTableUpdated(table.toObject());
  return table;
}

export const calcBill = (orders, taxPercent = 0) => {
  const subtotal = orders.reduce((sum, o) => sum + o.totalAmount, 0);
  const tax = Math.round(subtotal * (taxPercent / 100) * 100) / 100;
  return { subtotal, tax, total: Math.round((subtotal + tax) * 100) / 100 };
};

export async function resolveOpenCallsForSession(restaurantId, tableId, sessionId) {
  const open = await StaffCall.find({ restaurantId, tableId, sessionId, status: { $in: ['pending', 'claimed'] } }).lean();
  if (open.length === 0) return [];
  await StaffCall.updateMany({ _id: { $in: open.map((c) => c._id) } }, { status: 'resolved' });
  return open.map((c) => ({ ...c, status: 'resolved' }));
}
