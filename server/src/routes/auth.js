import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError, slugify } from '../utils/helpers.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { emitToStaff } from '../socket.js';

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
  avatarUrl: u.avatarUrl || '',
});

/** Verifies a Google Identity Services ID token with Google's tokeninfo endpoint. */
async function verifyGoogleCredential(credential) {
  if (!env.googleClientId) {
    throw new HttpError(503, 'Google Sign-In is not configured on the server yet (missing GOOGLE_CLIENT_ID).');
  }
  const res = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!res.ok) throw new HttpError(401, 'Invalid or expired Google sign-in token');
  const data = await res.json();
  if (data.aud !== env.googleClientId) throw new HttpError(401, 'Google token audience mismatch');
  if (data.email_verified !== 'true' && data.email_verified !== true) {
    throw new HttpError(401, 'Your Google email must be verified to sign in');
  }
  return {
    googleId: String(data.sub),
    email: String(data.email || '').toLowerCase().trim(),
    name: String(data.name || data.email?.split('@')[0] || 'User').trim(),
    avatarUrl: String(data.picture || ''),
  };
}

const hashResetCode = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email });
    const ok = user && user.passwordHash && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });
    if (user.status === 'pending') {
      return res.status(403).json({ message: 'Your account is waiting for Admin verification. Please ask your restaurant manager to approve your access.' });
    }

    const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
    res.json({ token: signToken(user), user: publicUser(user), restaurant: publicRestaurant(restaurant) });
  })
);

// Self-serve restaurant owner sign-up: creates a new Restaurant tenant + its Admin user.
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const restaurantName = String(req.body.restaurantName || '').trim();
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const currency = String(req.body.currency || 'NPR').trim().toUpperCase();
    const taxPercent = Number(req.body.taxPercent ?? 13);

    if (!restaurantName) throw new HttpError(400, 'Restaurant name is required');
    if (!name) throw new HttpError(400, 'Your name is required');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) throw new HttpError(400, 'Tax must be between 0 and 100');

    if (await User.exists({ email })) throw new HttpError(409, 'An account with that email already exists');

    let baseSlug = slugify(restaurantName) || 'restaurant';
    let slug = baseSlug;
    if (await Restaurant.exists({ slug })) {
      slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
    }

    const restaurant = await Restaurant.create({ name: restaurantName, slug, currency, taxPercent });
    let user;
    try {
      user = await User.create({
        restaurantId: restaurant._id,
        name,
        email,
        role: 'admin',
        passwordHash: await bcrypt.hash(password, 10),
      });
    } catch (err) {
      await restaurant.deleteOne();
      throw err;
    }

    res.status(201).json({
      token: signToken(user),
      user: publicUser(user),
      restaurant: publicRestaurant(restaurant),
    });
  })
);

/**
 * Google Sign-In for both team users and optional customer login.
 *  - mode="customer": finds existing account or auto-creates a `customer` user (never compulsory).
 *  - mode="signup":   creates a new Restaurant + `admin` user if no account exists yet.
 *  - mode="team":     signs into an existing user account (or tells new owners to use Sign Up).
 */
router.post(
  '/google',
  asyncHandler(async (req, res) => {
    const credential = String(req.body.credential || '').trim();
    const mode = ['customer', 'signup', 'team'].includes(req.body.mode) ? req.body.mode : 'team';
    if (!credential) throw new HttpError(400, 'Google credential is required');

    const profile = await verifyGoogleCredential(credential);

    let user = await User.findOne({ $or: [{ googleId: profile.googleId }, { email: profile.email }] });
    if (user) {
      let dirty = false;
      if (!user.googleId) {
        user.googleId = profile.googleId;
        dirty = true;
      }
      if (!user.avatarUrl && profile.avatarUrl) {
        user.avatarUrl = profile.avatarUrl;
        dirty = true;
      }
      if (dirty) await user.save();
      if (user.status === 'pending') {
        throw new HttpError(403, 'Your account is waiting for Admin verification. Please ask your restaurant manager to approve your access.');
      }

      const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
      return res.json({ token: signToken(user), user: publicUser(user), restaurant: publicRestaurant(restaurant) });
    }

    if (mode === 'customer') {
      user = await User.create({
        restaurantId: null,
        name: profile.name,
        email: profile.email,
        role: 'customer',
        authProvider: 'google',
        googleId: profile.googleId,
        avatarUrl: profile.avatarUrl,
      });
      return res.status(201).json({ token: signToken(user), user: publicUser(user), restaurant: null });
    }

    if (mode === 'signup') {
      const restaurantName = String(req.body.restaurantName || '').trim() || `${profile.name}'s Restaurant`;
      const currency = String(req.body.currency || 'NPR').trim().toUpperCase();
      const taxPercent = Number(req.body.taxPercent ?? 13);
      if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) {
        throw new HttpError(400, 'Tax must be between 0 and 100');
      }

      let baseSlug = slugify(restaurantName) || 'restaurant';
      let slug = baseSlug;
      if (await Restaurant.exists({ slug })) {
        slug = `${baseSlug}-${crypto.randomBytes(2).toString('hex')}`;
      }

      const restaurant = await Restaurant.create({ name: restaurantName, slug, currency, taxPercent });
      try {
        user = await User.create({
          restaurantId: restaurant._id,
          name: profile.name,
          email: profile.email,
          role: 'admin',
          authProvider: 'google',
          googleId: profile.googleId,
          avatarUrl: profile.avatarUrl,
        });
      } catch (err) {
        await restaurant.deleteOne();
        throw err;
      }
      return res.status(201).json({ token: signToken(user), user: publicUser(user), restaurant: publicRestaurant(restaurant) });
    }

    throw new HttpError(404, 'No account found for this Google email. Use Sign Up to create a new restaurant account.');
  })
);

// Step 1 of forgot password: issue a 6-digit reset code (valid 15 minutes).
router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');

    const user = await User.findOne({ email });
    if (!user) {
      // Do not leak account existence in production; in dev return a clear hint.
      if (env.nodeEnv !== 'production') {
        throw new HttpError(404, 'No account found with that email address');
      }
      return res.json({ message: 'If an account exists for that email, a reset code has been sent.' });
    }

    const code = String(crypto.randomInt(100000, 999999));
    user.resetCodeHash = hashResetCode(code);
    user.resetCodeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    console.log(`[Password Reset] Code for ${user.email}: ${code} (expires in 15m)`);

    const response = { message: 'Reset code generated. Enter the 6-digit code below to set a new password.' };
    if (env.nodeEnv !== 'production') response.devResetCode = code;
    res.json(response);
  })
);

// Step 2 of forgot password: verify 6-digit code and set new password.
router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const code = String(req.body.code || '').trim();
    const newPassword = String(req.body.newPassword || '');

    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (!/^\d{6}$/.test(code)) throw new HttpError(400, 'Enter the 6-digit reset code');
    if (newPassword.length < 6) throw new HttpError(400, 'New password must be at least 6 characters');

    const user = await User.findOne({ email });
    if (
      !user ||
      !user.resetCodeHash ||
      !user.resetCodeExpiresAt ||
      user.resetCodeExpiresAt.getTime() < Date.now() ||
      user.resetCodeHash !== hashResetCode(code)
    ) {
      throw new HttpError(400, 'Invalid or expired reset code');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    user.resetCodeHash = null;
    user.resetCodeExpiresAt = null;
    await user.save();

    res.json({ message: 'Password updated successfully. You can now sign in.' });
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

/* ------------------------- Staff Join via QR ------------------------- */
async function resolveStaffJoinRestaurant(slug, joinToken) {
  const restaurant = await Restaurant.findOne({
    slug: String(slug || '').toLowerCase(),
    staffJoinToken: String(joinToken || ''),
  }).lean();
  if (!restaurant) throw new HttpError(404, 'This staff QR link is invalid or has expired. Ask your Admin for a fresh QR code.');
  return restaurant;
}

router.get(
  '/join/:slug/:joinToken',
  asyncHandler(async (req, res) => {
    const restaurant = await resolveStaffJoinRestaurant(req.params.slug, req.params.joinToken);
    res.json({ restaurant: { id: restaurant._id, name: restaurant.name, slug: restaurant.slug, logoUrl: restaurant.logoUrl } });
  })
);

// Staff creates an account with email & password via the restaurant's Staff Join QR (status = pending until Admin approves).
router.post(
  '/join/:slug/:joinToken',
  asyncHandler(async (req, res) => {
    const restaurant = await resolveStaffJoinRestaurant(req.params.slug, req.params.joinToken);
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');

    if (!name) throw new HttpError(400, 'Your full name is required');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (await User.exists({ email })) throw new HttpError(409, 'An account with that email already exists');

    const user = await User.create({
      restaurantId: restaurant._id,
      name,
      email,
      role: 'staff', // placeholder until Admin verifies & sets role (staff or kitchen)
      status: 'pending',
      authProvider: 'local',
      passwordHash: await bcrypt.hash(password, 10),
    });

    const summary = { _id: user._id, name: user.name, email: user.email, role: user.role, status: user.status, authProvider: user.authProvider, avatarUrl: user.avatarUrl, restaurantId: user.restaurantId };
    emitToStaff(String(restaurant._id), 'team:updated', { user: summary });
    res.status(201).json({
      pending: true,
      user: summary,
      message: `Request sent! Ask ${restaurant.name}'s Admin to verify your account and assign your role.`,
    });
  })
);

// Staff creates an account with Google Auth via the restaurant's Staff Join QR (status = pending until Admin approves).
router.post(
  '/join/:slug/:joinToken/google',
  asyncHandler(async (req, res) => {
    const restaurant = await resolveStaffJoinRestaurant(req.params.slug, req.params.joinToken);
    const credential = String(req.body.credential || '').trim();
    if (!credential) throw new HttpError(400, 'Google credential is required');

    const profile = await verifyGoogleCredential(credential);
    const existing = await User.findOne({ $or: [{ googleId: profile.googleId }, { email: profile.email }] });
    if (existing) {
      if (existing.restaurantId && String(existing.restaurantId) === String(restaurant._id)) {
        if (existing.status === 'pending') {
          return res.json({
            pending: true,
            message: `Your request for ${restaurant.name} is already pending Admin verification.`,
          });
        }
        return res.json({
          pending: false,
          token: signToken(existing),
          user: publicUser(existing),
          restaurant: publicRestaurant(restaurant),
        });
      }
      throw new HttpError(409, 'This Google email is already registered with another account.');
    }

    const user = await User.create({
      restaurantId: restaurant._id,
      name: profile.name,
      email: profile.email,
      role: 'staff', // placeholder until Admin verifies & assigns role
      status: 'pending',
      authProvider: 'google',
      googleId: profile.googleId,
      avatarUrl: profile.avatarUrl,
    });

    const summary = { _id: user._id, name: user.name, email: user.email, role: user.role, status: user.status, authProvider: user.authProvider, avatarUrl: user.avatarUrl, restaurantId: user.restaurantId };
    emitToStaff(String(restaurant._id), 'team:updated', { user: summary });
    res.status(201).json({
      pending: true,
      user: summary,
      message: `Request sent with Google! Ask ${restaurant.name}'s Admin to verify your account and assign your role.`,
    });
  })
);

export default router;
