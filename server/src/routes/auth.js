import crypto from 'crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Restaurant from '../models/Restaurant.js';
import { env } from '../config/env.js';
import { asyncHandler, HttpError } from '../utils/helpers.js';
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
    isDayOpen: Boolean(r.isDayOpen),
    dayStartedAt: r.dayStartedAt || null,
    dayEndedAt: r.dayEndedAt || null,
  };

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  restaurantId: u.restaurantId,
  avatarUrl: u.avatarUrl || '',
});

const hashResetCode = (code) => crypto.createHash('sha256').update(String(code)).digest('hex');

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

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });

    const user = await User.findOne({ email });
    if (user?.role === 'superadmin') {
      return res.status(403).json({ message: 'Super Admin must sign in with Google.' });
    }
    const ok = user && user.passwordHash && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Invalid email or password' });

    const restaurant = user.restaurantId ? await Restaurant.findById(user.restaurantId).lean() : null;
    res.json({ token: signToken(user), user: publicUser(user), restaurant: publicRestaurant(restaurant) });
  })
);

/**
 * Google Sign-In:
 *  - mode="customer":   optional customer login on the QR menu (auto-creates `customer` if new).
 *  - mode="superadmin": compulsory Google Sign-In for Super Admin ONLY.
 *  - Restaurant Admin, Kitchen, and Staff use email + password only (not Google Auth).
 */
router.post(
  '/google',
  asyncHandler(async (req, res) => {
    const credential = String(req.body.credential || '').trim();
    const mode = req.body.mode === 'customer' ? 'customer' : 'superadmin';
    if (!credential) throw new HttpError(400, 'Google credential is required');

    const profile = await verifyGoogleCredential(credential);

    if (mode === 'superadmin') {
      let user = await User.findOne({ role: 'superadmin', $or: [{ googleId: profile.googleId }, { email: profile.email }] });
      // If SUPERADMIN_EMAIL is configured in .env and matches, update the existing superadmin record automatically.
      if (!user && env.superAdminEmail && profile.email === env.superAdminEmail) {
        user = await User.findOne({ role: 'superadmin' });
        if (user) {
          user.email = profile.email;
          user.name = profile.name || user.name;
          user.googleId = profile.googleId;
          user.avatarUrl = profile.avatarUrl;
          user.authProvider = 'google';
          await user.save();
        }
      }
      if (!user) {
        throw new HttpError(403, 'This Google account is not authorized as Super Admin.');
      }
      let dirty = false;
      if (!user.googleId) {
        user.googleId = profile.googleId;
        dirty = true;
      }
      if (profile.avatarUrl && user.avatarUrl !== profile.avatarUrl) {
        user.avatarUrl = profile.avatarUrl;
        dirty = true;
      }
      if (dirty) await user.save();
      return res.json({ token: signToken(user), user: publicUser(user), restaurant: null });
    }

    // mode === 'customer' (optional customer login on the QR menu)
    let user = await User.findOne({ $or: [{ googleId: profile.googleId }, { email: profile.email }] });
    if (user) {
      if (user.role !== 'customer') {
        throw new HttpError(403, 'Please use a customer Google account (team accounts sign in at /login).');
      }
      if (!user.googleId || (!user.avatarUrl && profile.avatarUrl)) {
        user.googleId = user.googleId || profile.googleId;
        user.avatarUrl = user.avatarUrl || profile.avatarUrl;
        await user.save();
      }
      return res.json({ token: signToken(user), user: publicUser(user), restaurant: null });
    }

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
  })
);

// Step 1 of forgot password: issue a 6-digit reset code (valid 15 minutes).
router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const email = String(req.body.email || '').toLowerCase().trim();
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');

    const user = await User.findOne({ email });
    if (user?.role === 'superadmin') {
      throw new HttpError(403, 'Super Admin uses Google Sign-In and does not use a password.');
    }
    if (!user) {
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

export default router;
