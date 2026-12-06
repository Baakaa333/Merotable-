import { Router } from 'express';
import bcrypt from 'bcryptjs';
import Restaurant from '../models/Restaurant.js';
import Table from '../models/Table.js';
import User from '../models/User.js';
import OnboardingRequest from '../models/OnboardingRequest.js';
import SiteConfig, { getOrCreateSiteConfig } from '../models/SiteConfig.js';
import { asyncHandler, HttpError, isValidObjectId, slugify } from '../utils/helpers.js';
import { authenticate, requireRole } from '../middleware/auth.js';

const router = Router();
router.use(authenticate, requireRole('superadmin'));

router.get(
  '/restaurants',
  asyncHandler(async (req, res) => {
    const restaurants = await Restaurant.find().sort({ createdAt: -1 }).lean();
    const ids = restaurants.map((r) => r._id);
    const [tableCounts, admins] = await Promise.all([
      Table.aggregate([{ $match: { restaurantId: { $in: ids } } }, { $group: { _id: '$restaurantId', count: { $sum: 1 } } }]),
      User.find({ restaurantId: { $in: ids }, role: 'admin' }).select('name email restaurantId').lean(),
    ]);
    const tableMap = new Map(tableCounts.map((t) => [String(t._id), t.count]));
    const adminMap = new Map(admins.map((a) => [String(a.restaurantId), a]));

    res.json({
      restaurants: restaurants.map((r) => ({
        ...r,
        tableCount: tableMap.get(String(r._id)) || 0,
        admin: adminMap.get(String(r._id)) || null,
      })),
    });
  })
);

router.post(
  '/restaurants',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const slug = slugify(req.body.slug || name);
    const adminName = String(req.body.adminName || '').trim();
    const adminEmail = String(req.body.adminEmail || '').toLowerCase().trim();
    const adminPassword = String(req.body.adminPassword || '');
    const currency = String(req.body.currency || 'NPR').trim().toUpperCase();
    const taxPercent = Number(req.body.taxPercent ?? 0);

    if (!name || !slug) throw new HttpError(400, 'Restaurant name is required');
    if (!adminName || !/^\S+@\S+\.\S+$/.test(adminEmail)) throw new HttpError(400, 'A valid admin name and email are required');
    if (adminPassword.length < 6) throw new HttpError(400, 'Admin password must be at least 6 characters');
    if (!Number.isFinite(taxPercent) || taxPercent < 0 || taxPercent > 100) throw new HttpError(400, 'Tax must be between 0 and 100');

    if (await Restaurant.exists({ slug })) throw new HttpError(409, `The slug "${slug}" is already taken`);
    if (await User.exists({ email: adminEmail })) throw new HttpError(409, 'That admin email is already registered');

    const restaurant = await Restaurant.create({ name, slug, currency, taxPercent });
    try {
      await User.create({
        restaurantId: restaurant._id,
        name: adminName,
        email: adminEmail,
        role: 'admin',
        passwordHash: await bcrypt.hash(adminPassword, 10),
      });
    } catch (err) {
      await restaurant.deleteOne(); // roll back so no orphaned tenant is left behind
      throw err;
    }

    res.status(201).json({ restaurant });
  })
);

router.patch(
  '/restaurants/:id/status',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid restaurant id');
    const status = req.body.subscriptionStatus;
    if (!['active', 'suspended'].includes(status)) throw new HttpError(400, 'Status must be active or suspended');
    const restaurant = await Restaurant.findByIdAndUpdate(req.params.id, { subscriptionStatus: status }, { new: true }).lean();
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    res.json({ restaurant });
  })
);

router.get(
  '/requests',
  asyncHandler(async (req, res) => {
    const requests = await OnboardingRequest.find().sort({ createdAt: -1 }).lean();
    res.json({ requests });
  })
);

router.delete(
  '/requests/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid request id');
    await OnboardingRequest.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  })
);

/* ------------------------ Website Control Panel ------------------------ */
router.get(
  '/site-config',
  asyncHandler(async (req, res) => {
    const config = await getOrCreateSiteConfig();
    res.json({ config });
  })
);

router.put(
  '/site-config',
  asyncHandler(async (req, res) => {
    const b = req.body || {};
    const cleanList = (arr) =>
      (Array.isArray(arr) ? arr : [])
        .map((x) => ({
          name: String(x?.name || '').trim(),
          subtitle: String(x?.subtitle || '').trim(),
          location: String(x?.location || '').trim(),
        }))
        .filter((x) => x.name);

    const update = {
      heroBadge: String(b.heroBadge || '').trim(),
      heroTitle: String(b.heroTitle || '').trim() || 'QR ordering from table',
      heroHighlight: String(b.heroHighlight || '').trim() || 'straight to the kitchen',
      heroSubtitle: String(b.heroSubtitle || '').trim(),
      aboutTitle: String(b.aboutTitle || '').trim() || 'Built in Itahari for everyday service',
      aboutLocation: String(b.aboutLocation || '').trim() || 'Itahari, Sunsari, Nepal',
      aboutDescription: String(b.aboutDescription || '').trim(),
      clients: cleanList(b.clients),
      kitchens: cleanList(b.kitchens),
      contact: {
        whatsappNumber: String(b.contact?.whatsappNumber || '').trim(),
        whatsappUrl: String(b.contact?.whatsappUrl || '').trim(),
        instagramHandle: String(b.contact?.instagramHandle || '').trim(),
        instagramUrl: String(b.contact?.instagramUrl || '').trim(),
        facebookName: String(b.contact?.facebookName || '').trim(),
        facebookUrl: String(b.contact?.facebookUrl || '').trim(),
        email: String(b.contact?.email || '').trim(),
        location: String(b.contact?.location || '').trim(),
      },
      footerNote: String(b.footerNote || '').trim(),
    };

    const config = await SiteConfig.findOneAndUpdate({ key: 'main' }, update, { new: true, upsert: true }).lean();
    res.json({ config });
  })
);

export default router;
