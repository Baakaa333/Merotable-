import { Router } from 'express';
import StaffCall from '../models/StaffCall.js';
import { asyncHandler, HttpError, isValidObjectId } from '../utils/helpers.js';
import { authenticate, requireRole, requireTenant } from '../middleware/auth.js';
import { emitToStaff, emitToTable } from '../socket.js';
import { syncTableStatus } from '../services/tableService.js';

const router = Router();
router.use(authenticate, requireTenant, requireRole('staff', 'admin'));

// Open calls (pending + claimed) for the live priority feed.
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const calls = await StaffCall.find({
      restaurantId: req.user.restaurantId,
      status: { $in: ['pending', 'claimed'] },
    })
      .sort({ createdAt: 1 })
      .lean();
    res.json({ calls });
  })
);

async function broadcast(call) {
  const payload = { call };
  emitToStaff(call.restaurantId, 'staff:call_updated', payload);
  emitToTable(call.tableId, call.sessionId, 'staff:call_updated', payload);
  await syncTableStatus(call.tableId);
}

// Claim / "On my way" - atomic so two waiters can never both claim.
router.patch(
  '/:id/claim',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid call id');
    const call = await StaffCall.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.user.restaurantId, status: 'pending' },
      { status: 'claimed', claimedBy: req.user.id, claimedByName: req.user.name },
      { new: true }
    ).lean();

    if (!call) {
      const existing = await StaffCall.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId }).lean();
      if (!existing) throw new HttpError(404, 'Request not found');
      throw new HttpError(409, existing.claimedByName ? `Already claimed by ${existing.claimedByName}` : 'Request already handled');
    }
    await broadcast(call);
    res.json({ call });
  })
);

router.patch(
  '/:id/resolve',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid call id');
    const existing = await StaffCall.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId }).lean();
    if (!existing) throw new HttpError(404, 'Request not found');
    if (existing.status === 'resolved') return res.json({ call: existing });
    if (existing.status === 'claimed' && existing.claimedBy && String(existing.claimedBy) !== req.user.id && req.user.role !== 'admin') {
      throw new HttpError(403, `Claimed by ${existing.claimedByName || 'another waiter'}`);
    }

    const call = await StaffCall.findOneAndUpdate(
      { _id: existing._id, restaurantId: req.user.restaurantId, status: { $ne: 'resolved' } },
      { status: 'resolved' },
      { new: true }
    ).lean();
    await broadcast(call || existing);
    res.json({ call: call || existing });
  })
);

export default router;
