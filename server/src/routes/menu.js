import { Router } from 'express';
import MenuItem from '../models/MenuItem.js';
import { asyncHandler, HttpError, isValidObjectId } from '../utils/helpers.js';
import { authenticate, requireRole, requireTenant } from '../middleware/auth.js';
import { emitMenuUpdated } from '../socket.js';

const router = Router();
router.use(authenticate, requireTenant);

// Menu (read) for team members - used by the kitchen stock drawer.
router.get(
  '/',
  requireRole('kitchen', 'staff', 'admin'),
  asyncHandler(async (req, res) => {
    const items = await MenuItem.find({ restaurantId: req.user.restaurantId, isDeleted: false })
      .sort({ category: 1, name: 1 })
      .lean();
    res.json({ items });
  })
);

// One-click stock toggle (kitchen or admin).
router.patch(
  '/:id/stock',
  requireRole('kitchen', 'admin'),
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid item id');
    const current = await MenuItem.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId, isDeleted: false });
    if (!current) throw new HttpError(404, 'Menu item not found');

    const isAvailable = typeof req.body.isAvailable === 'boolean' ? req.body.isAvailable : !current.isAvailable;
    current.isAvailable = isAvailable;
    await current.save();

    const item = current.toObject();
    await emitMenuUpdated(req.user.restaurantId, item);
    res.json({ item });
  })
);

export default router;
