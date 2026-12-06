import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { env } from '../config/env.js';

export const signToken = (user) =>
  jwt.sign(
    {
      id: user._id.toString(),
      role: user.role,
      restaurantId: user.restaurantId ? user.restaurantId.toString() : null,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );

/** Verifies a JWT and loads the *current* user from the DB (so deleted/changed users lose access immediately). */
export async function resolveUserFromToken(token) {
  if (!token) return null;
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    return null;
  }
  const user = await User.findById(payload.id).lean();
  if (!user || user.status === 'pending') return null;
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    // Tenant id ALWAYS comes from the DB-verified user, never from the request.
    restaurantId: user.restaurantId ? user.restaurantId.toString() : null,
  };
}

export const authenticate = async (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const user = await resolveUserFromToken(token);
    if (!user) return res.status(401).json({ message: 'Authentication required' });
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
};

export const requireRole =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action' });
    }
    next();
  };

/** Guards tenant-scoped routes: the caller must belong to a restaurant. */
export const requireTenant = (req, res, next) => {
  if (!req.user?.restaurantId) {
    return res.status(403).json({ message: 'This action requires a restaurant account' });
  }
  next();
};
