import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import { asyncHandler } from '../utils/helpers.js';
import { authenticate, signToken } from '../middleware/auth.js';

const router = Router();

const publicRestaurant = (r) =>
  r && {
    id: r._id,
    name: r.name,
    slug: r.slug,
    logoUrl: r.logoUrl,
    currency: r.currency,
    taxPercent: r.taxPercent,
    paymentQrUrl: r.paymentQrUrl,
    subscriptionStatus: r.subscriptionStatus,
  };

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  restaurantId: u.restaurantId,
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email });
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });

    const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
    res.json({ token: signToken(user), user: publicUser(user), restaurant: publicRestaurant(restaurant) });
  })
);

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
    res.json({ user: publicUser(user), restaurant: publicRestaurant(restaurant) });
  })
);

export default router;
