import { Router } from 'express';
import Order from '../models/Order.js';
import { asyncHandler, HttpError, isValidObjectId } from '../utils/helpers.js';
import { authenticate, requireRole, requireTenant } from '../middleware/auth.js';
import { emitToTeam, emitToStaff, emitToTable } from '../socket.js';
import { syncTableStatus } from '../services/tableService.js';

const router = Router();
router.use(authenticate, requireTenant, requireRole('kitchen', 'staff', 'admin'));

// GET /api/orders?scope=kitchen|ready
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const scope = req.query.scope === 'ready' ? ['ready'] : ['pending', 'preparing'];
    const orders = await Order.find({ restaurantId: req.user.restaurantId, status: { $in: scope } })
      .sort({ createdAt: 1 })
      .lean();
    res.json({ orders });
  })
);

// Allowed transitions and who may perform them.
const TRANSITIONS = {
  preparing: { from: 'pending', roles: ['kitchen', 'admin'] },
  ready: { from: 'preparing', roles: ['kitchen', 'admin'] },
  served: { from: 'ready', roles: ['staff', 'admin'] },
};

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const next = String(req.body.status || '');
    const rule = TRANSITIONS[next];
    if (!isValidObjectId(id)) throw new HttpError(400, 'Invalid order id');
    if (!rule) throw new HttpError(400, 'Invalid status');
    if (!rule.roles.includes(req.user.role)) throw new HttpError(403, 'You cannot set this status');

    // Atomic, tenant-scoped transition: guards against double taps and cross-tenant access.
    const order = await Order.findOneAndUpdate(
      { _id: id, restaurantId: req.user.restaurantId, status: rule.from },
      { status: next },
      { new: true }
    ).lean();

    if (!order) {
      const exists = await Order.exists({ _id: id, restaurantId: req.user.restaurantId });
      if (!exists) throw new HttpError(404, 'Order not found');
      throw new HttpError(409, 'Order was already updated by someone else');
    }

    const rid = req.user.restaurantId;
    const payload = { order };
    emitToTeam(rid, 'order:updated', payload);
    if (next === 'ready') emitToStaff(rid, 'order:ready', payload);
    emitToTable(order.tableId, order.sessionId, 'order:updated', payload);

    res.json({ order });
  })
);

// Cancel a single item from an order (Staff or Admin). Removes the whole order if it was the last item.
router.delete(
  '/:id/items/:itemIndex',
  requireRole('staff', 'admin'),
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    const itemIndex = Number.parseInt(req.params.itemIndex, 10);
    if (!isValidObjectId(id)) throw new HttpError(400, 'Invalid order id');

    const order = await Order.findOne({ _id: id, restaurantId: req.user.restaurantId });
    if (!order) throw new HttpError(404, 'Order not found');
    if (!Number.isInteger(itemIndex) || itemIndex < 0 || itemIndex >= order.items.length) {
      throw new HttpError(400, 'Invalid item index');
    }

    const [removed] = order.items.splice(itemIndex, 1);
    const rid = req.user.restaurantId;

    if (order.items.length === 0) {
      await order.deleteOne();
      const payload = { orderId: String(order._id), tableId: String(order.tableId), sessionId: order.sessionId };
      emitToTeam(rid, 'order:deleted', payload);
      emitToTable(order.tableId, order.sessionId, 'order:deleted', payload);
      await syncTableStatus(order.tableId);
      return res.json({ deleted: true, orderId: String(order._id), removedName: removed.name });
    }

    order.totalAmount = Math.round(order.items.reduce((s, i) => s + i.price * i.quantity, 0) * 100) / 100;
    await order.save();
    const updated = order.toObject();
    emitToTeam(rid, 'order:updated', { order: updated });
    emitToTable(order.tableId, order.sessionId, 'order:updated', { order: updated });
    res.json({ deleted: false, order: updated, removedName: removed.name });
  })
);

export default router;
