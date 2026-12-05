import { Router } from 'express';
import Table from '../models/Table.js';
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
    res.json({ tables });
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
    const resolved = await resolveOpenCallsForSession(table.restaurantId, table._id, oldSessionId);

    table.status = 'available';
    table.activeSessionId = generateSessionId();
    await table.save();

    for (const call of resolved) {
      emitToStaff(call.restaurantId, 'staff:call_updated', { call });
      emitToTable(call.tableId, oldSessionId, 'staff:call_updated', { call });
    }
    await closeSessionRoom(table._id, oldSessionId);
    emitTableUpdated(table.toObject());

    res.json({ table });
  })
);

export default router;
