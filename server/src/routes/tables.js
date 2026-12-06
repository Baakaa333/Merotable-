import { Router } from 'express';
import Table from '../models/Table.js';
import Order from '../models/Order.js';
import BillHistory from '../models/BillHistory.js';
import { asyncHandler, HttpError, isValidObjectId, generateSessionId } from '../utils/helpers.js';
import { authenticate, requireRole, requireTenant } from '../middleware/auth.js';
import { closeSessionRoom, emitToStaff, emitToTable, emitTableUpdated } from '../socket.js';
import { resolveOpenCallsForSession } from '../services/tableService.js';

const router = Router();
router.use(authenticate, requireTenant, requireRole('staff', 'admin'));

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const tables = await Table.find({ restaurantId: req.user.restaurantId }).sort({ createdAt: 1 }).lean();
    const sessionIds = tables.map((t) => t.activeSessionId).filter(Boolean);

    const sessionOrders = sessionIds.length
      ? await Order.find({ restaurantId: req.user.restaurantId, sessionId: { $in: sessionIds } })
          .sort({ createdAt: 1 })
          .lean()
      : [];

    const bySession = new Map();
    for (const o of sessionOrders) {
      const list = bySession.get(o.sessionId) || [];
      list.push(o);
      bySession.set(o.sessionId, list);
    }

    const enriched = tables.map((t) => {
      const orders = bySession.get(t.activeSessionId) || [];
      const billTotal = Math.round(orders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
      const itemCount = orders.reduce((s, o) => s + o.items.reduce((q, it) => q + it.quantity, 0), 0);
      return { ...t, orders, billTotal, itemCount };
    });

    res.json({ tables: enriched });
  })
);

// Clear / reset: marks available and rotates the session so the next party starts fresh.
router.post(
  '/:id/clear',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid table id');
    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId });
    if (!table) throw new HttpError(404, 'Table not found');

    const oldSessionId = table.activeSessionId;
    const [sessionOrders, resolved] = await Promise.all([
      Order.find({ restaurantId: table.restaurantId, tableId: table._id, sessionId: oldSessionId }).sort({ createdAt: 1 }).lean(),
      resolveOpenCallsForSession(table.restaurantId, table._id, oldSessionId),
    ]);

    // Save a permanent bill history snapshot whenever a table with orders is cleared.
    let historyRecord = null;
    if (sessionOrders.length > 0) {
      const items = sessionOrders.flatMap((o) =>
        o.items.map((it) => ({ name: it.name, price: it.price, quantity: it.quantity, notes: it.notes || '' }))
      );
      const totalAmount = Math.round(sessionOrders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
      const saved = await BillHistory.create({
        restaurantId: table.restaurantId,
        tableId: table._id,
        tableNumber: table.tableNumber,
        sessionId: oldSessionId,
        items,
        orderCount: sessionOrders.length,
        totalAmount,
        clearedBy: req.user.id,
        clearedByName: req.user.name,
        startedAt: sessionOrders[0].createdAt,
        clearedAt: new Date(),
      });
      historyRecord = saved.toObject();
    }

    table.status = 'available';
    table.activeSessionId = generateSessionId();
    await table.save();

    for (const call of resolved) {
      emitToStaff(call.restaurantId, 'staff:call_updated', { call });
      emitToTable(call.tableId, oldSessionId, 'staff:call_updated', { call });
    }
    await closeSessionRoom(table._id, oldSessionId);
    const cleared = { ...table.toObject(), orders: [], billTotal: 0, itemCount: 0 };
    emitTableUpdated(cleared);
    if (historyRecord) emitToStaff(table.restaurantId, 'bill:archived', { bill: historyRecord });

    res.json({ table: cleared, history: historyRecord });
  })
);

export default router;
