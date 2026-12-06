import { Router } from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import Restaurant from '../models/Restaurant.js';
import Table from '../models/Table.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import BillHistory from '../models/BillHistory.js';
import DayHistory from '../models/DayHistory.js';
import User from '../models/User.js';
import { asyncHandler, HttpError, isValidObjectId, generateQrToken, generateSessionId } from '../utils/helpers.js';
import { authenticate, requireRole, requireTenant } from '../middleware/auth.js';
import { emitDayStatusUpdated, emitMenuUpdated, emitTableDeleted, emitTableUpdated } from '../socket.js';
import { qrClientUrl } from '../config/env.js';

const router = Router();
// Every route below is admin-only and scoped to req.user.restaurantId (from the verified JWT).
router.use(authenticate, requireTenant, requireRole('admin'));

/* ------------------------------ Day Control ------------------------------ */
const DEFAULT_DAY_PIN = '1234';

async function assertValidDayPin(restaurant, rawPin) {
  const pin = String(rawPin || '').trim();
  if (!pin) throw new HttpError(400, 'PIN is required');
  const ok = restaurant.dayPinHash ? await bcrypt.compare(pin, restaurant.dayPinHash) : pin === DEFAULT_DAY_PIN;
  if (!ok) throw new HttpError(403, 'Incorrect PIN. Please try again.');
}

router.post(
  '/day/start',
  asyncHandler(async (req, res) => {
    const existing = await Restaurant.findById(req.user.restaurantId);
    if (!existing) throw new HttpError(404, 'Restaurant not found');
    await assertValidDayPin(existing, req.body.pin);

    existing.isDayOpen = true;
    existing.dayStartedAt = new Date();
    await existing.save();
    const restaurant = existing.toObject();
    delete restaurant.dayPinHash;

    await emitDayStatusUpdated(req.user.restaurantId, {
      isDayOpen: true,
      dayStartedAt: restaurant.dayStartedAt,
      dayEndedAt: restaurant.dayEndedAt,
    });
    res.json({ restaurant });
  })
);

router.post(
  '/day/end',
  asyncHandler(async (req, res) => {
    const existing = await Restaurant.findById(req.user.restaurantId);
    if (!existing) throw new HttpError(404, 'Restaurant not found');
    await assertValidDayPin(existing, req.body.pin);

    const endedAt = new Date();
    const fallbackStart = new Date();
    fallbackStart.setHours(0, 0, 0, 0);
    const startedAt = existing.dayStartedAt || fallbackStart;

    // Archive orders & revenue for this service day into DayHistory.
    const dayOrders = await Order.find({
      restaurantId: req.user.restaurantId,
      createdAt: { $gte: startedAt, $lte: endedAt },
    })
      .select('totalAmount items')
      .lean();

    const totalOrders = dayOrders.length;
    const totalRevenue = Math.round(dayOrders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100;
    const totalItemsSold = dayOrders.reduce((s, o) => s + (o.items || []).reduce((q, it) => q + it.quantity, 0), 0);

    const daySummary = (
      await DayHistory.create({
        restaurantId: req.user.restaurantId,
        startedAt,
        endedAt,
        totalOrders,
        totalRevenue,
        totalItemsSold,
        closedBy: req.user.id,
        closedByName: req.user.name,
      })
    ).toObject();

    existing.isDayOpen = false;
    existing.dayEndedAt = endedAt;
    await existing.save();
    const restaurant = existing.toObject();
    delete restaurant.dayPinHash;

    await emitDayStatusUpdated(req.user.restaurantId, {
      isDayOpen: false,
      dayStartedAt: restaurant.dayStartedAt,
      dayEndedAt: restaurant.dayEndedAt,
    });
    res.json({ restaurant, daySummary });
  })
);

router.get(
  '/day-history',
  asyncHandler(async (req, res) => {
    const history = await DayHistory.find({ restaurantId: req.user.restaurantId }).sort({ endedAt: -1 }).limit(60).lean();
    res.json({ history });
  })
);

/* ------------------------------ Overview ------------------------------ */
router.get(
  '/overview',
  asyncHandler(async (req, res) => {
    const restaurantId = req.user.restaurantId;
    const restaurant = await Restaurant.findById(restaurantId).lean();
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    // When the day is open, track orders since Start the Day; when closed, live day stats reset to 0 (archived in dayHistory).
    const since = restaurant?.isDayOpen ? restaurant.dayStartedAt || startOfDay : null;

    const [todaysOrders, activeTables, totalTables, recentOrders, dayHistory] = await Promise.all([
      since ? Order.find({ restaurantId, createdAt: { $gte: since } }).select('totalAmount').lean() : Promise.resolve([]),
      Table.countDocuments({ restaurantId, status: { $ne: 'available' } }),
      Table.countDocuments({ restaurantId }),
      Order.find({ restaurantId }).sort({ createdAt: -1 }).limit(10).lean(),
      DayHistory.find({ restaurantId }).sort({ endedAt: -1 }).limit(60).lean(),
    ]);

    res.json({
      totalOrders: todaysOrders.length,
      totalRevenue: Math.round(todaysOrders.reduce((s, o) => s + o.totalAmount, 0) * 100) / 100,
      activeTables,
      totalTables,
      recentOrders,
      dayHistory,
    });
  })
);

/* ---------------------------- Bill History ---------------------------- */
router.get(
  '/bill-history',
  asyncHandler(async (req, res) => {
    const query = { restaurantId: req.user.restaurantId };
    if (req.query.tableId && isValidObjectId(String(req.query.tableId))) {
      query.tableId = req.query.tableId;
    }
    const history = await BillHistory.find(query).sort({ clearedAt: -1 }).limit(100).lean();
    res.json({ history });
  })
);

/* ------------------------------- Tables ------------------------------- */
const qrUrlFor = (slug, qrToken) => `${qrClientUrl}/r/${slug}/t/${qrToken}`;

async function withQr(table, slug) {
  const path = `/r/${slug}/t/${table.qrToken}`;
  const url = qrUrlFor(slug, table.qrToken);
  const qrDataUrl = await QRCode.toDataURL(url, { width: 600, margin: 2, errorCorrectionLevel: 'M' });
  return { ...table, path, url, qrDataUrl };
}

router.get(
  '/tables',
  asyncHandler(async (req, res) => {
    const restaurant = await Restaurant.findById(req.user.restaurantId).lean();
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    const tables = await Table.find({ restaurantId: req.user.restaurantId }).sort({ createdAt: 1 }).lean();
    res.json({ tables: await Promise.all(tables.map((t) => withQr(t, restaurant.slug))) });
  })
);

router.post(
  '/tables',
  asyncHandler(async (req, res) => {
    const tableNumber = String(req.body.tableNumber || '').trim();
    const capacity = Number.parseInt(req.body.capacity, 10) || 4;
    if (!tableNumber) throw new HttpError(400, 'Table name/number is required');
    if (capacity < 1 || capacity > 100) throw new HttpError(400, 'Capacity must be between 1 and 100');

    const restaurant = await Restaurant.findById(req.user.restaurantId).lean();
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    const table = await Table.create({
      restaurantId: req.user.restaurantId,
      tableNumber,
      capacity,
      qrToken: generateQrToken(),
      activeSessionId: generateSessionId(),
    });
    emitTableUpdated(table.toObject());
    res.status(201).json({ table: await withQr(table.toObject(), restaurant.slug) });
  })
);

router.delete(
  '/tables/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid table id');
    const table = await Table.findOne({ _id: req.params.id, restaurantId: req.user.restaurantId });
    if (!table) throw new HttpError(404, 'Table not found');
    if (table.status === 'occupied' || table.status === 'calling') {
      throw new HttpError(409, `Cannot delete "${table.tableNumber}" while it is ${table.status}. Clear the table first.`);
    }
    await table.deleteOne();
    emitTableDeleted(req.user.restaurantId, table._id);
    res.json({ success: true, id: table._id });
  })
);

/* -------------------------------- Menu -------------------------------- */
function parseMenuBody(body) {
  const name = String(body.name || '').trim();
  const category = String(body.category || '').trim();
  const price = Number(body.price);
  if (!name) throw new HttpError(400, 'Item name is required');
  if (!category) throw new HttpError(400, 'Category is required');
  if (!Number.isFinite(price) || price < 0) throw new HttpError(400, 'Price must be a valid number');
  const station = body.station === 'bar' ? 'bar' : 'kitchen';
  return {
    name,
    category,
    price,
    station,
    description: String(body.description || '').trim(),
    imageUrl: String(body.imageUrl || '').trim(),
    isVeg: body.isVeg === undefined ? true : Boolean(body.isVeg),
  };
}

router.get(
  '/menu',
  asyncHandler(async (req, res) => {
    const items = await MenuItem.find({ restaurantId: req.user.restaurantId, isDeleted: false })
      .sort({ category: 1, name: 1 })
      .lean();
    res.json({ items });
  })
);

router.post(
  '/menu',
  asyncHandler(async (req, res) => {
    const item = await MenuItem.create({ ...parseMenuBody(req.body), restaurantId: req.user.restaurantId });
    await emitMenuUpdated(req.user.restaurantId, item.toObject());
    res.status(201).json({ item });
  })
);

router.put(
  '/menu/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid item id');
    const update = parseMenuBody(req.body);
    if (typeof req.body.isAvailable === 'boolean') update.isAvailable = req.body.isAvailable;
    const item = await MenuItem.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.user.restaurantId, isDeleted: false },
      update,
      { new: true, runValidators: true }
    ).lean();
    if (!item) throw new HttpError(404, 'Menu item not found');
    await emitMenuUpdated(req.user.restaurantId, item);
    res.json({ item });
  })
);

// Soft delete - the document stays so historical orders remain valid.
router.delete(
  '/menu/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid item id');
    const item = await MenuItem.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.user.restaurantId, isDeleted: false },
      { isDeleted: true, isAvailable: false },
      { new: true }
    ).lean();
    if (!item) throw new HttpError(404, 'Menu item not found');
    await emitMenuUpdated(req.user.restaurantId, item);
    res.json({ success: true, id: item._id });
  })
);

/* -------------------------------- Team -------------------------------- */
router.get(
  '/team',
  asyncHandler(async (req, res) => {
    const users = await User.find({ restaurantId: req.user.restaurantId, role: { $in: ['kitchen', 'staff', 'admin'] } })
      .select('-passwordHash -resetCodeHash')
      .sort({ role: 1, name: 1 })
      .lean();
    res.json({ users });
  })
);

router.patch(
  '/team/:id/role',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user id');
    const role = req.body.role;
    if (!['kitchen', 'staff'].includes(role)) throw new HttpError(400, 'Role must be kitchen or staff');
    const user = await User.findOneAndUpdate(
      { _id: req.params.id, restaurantId: req.user.restaurantId, role: { $in: ['kitchen', 'staff'] } },
      { role },
      { new: true }
    )
      .select('-passwordHash -resetCodeHash')
      .lean();
    if (!user) throw new HttpError(404, 'Team member not found');
    res.json({ user });
  })
);

router.post(
  '/team',
  asyncHandler(async (req, res) => {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const password = String(req.body.password || '');
    const role = req.body.role;
    if (!['kitchen', 'staff'].includes(role)) throw new HttpError(400, 'Role must be kitchen or staff');
    if (!name || !email) throw new HttpError(400, 'Name and email are required');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');

    const user = await User.create({
      restaurantId: req.user.restaurantId, // never taken from the body
      name,
      email,
      role,
      passwordHash: await bcrypt.hash(password, 10),
    });
    res.status(201).json({ user: { _id: user._id, name, email, role, restaurantId: user.restaurantId } });
  })
);

router.delete(
  '/team/:id',
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) throw new HttpError(400, 'Invalid user id');
    const user = await User.findOneAndDelete({
      _id: req.params.id,
      restaurantId: req.user.restaurantId,
      role: { $in: ['kitchen', 'staff'] }, // admins and superadmins cannot be deleted here
    });
    if (!user) throw new HttpError(404, 'Team member not found');
    res.json({ success: true, id: user._id });
  })
);

/* ------------------------------- Settings ------------------------------ */
router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    const restaurant = await Restaurant.findById(req.user.restaurantId).lean();
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    const hasCustomPin = Boolean(restaurant.dayPinHash);
    delete restaurant.dayPinHash;
    res.json({ restaurant: { ...restaurant, hasCustomPin } });
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const update = {};
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name) throw new HttpError(400, 'Restaurant name cannot be empty');
      update.name = name;
    }
    if (req.body.currency !== undefined) {
      const currency = String(req.body.currency).trim().toUpperCase();
      if (!currency || currency.length > 8) throw new HttpError(400, 'Enter a valid currency code');
      update.currency = currency;
    }
    if (req.body.taxPercent !== undefined) {
      const tax = Number(req.body.taxPercent);
      if (!Number.isFinite(tax) || tax < 0 || tax > 100) throw new HttpError(400, 'Tax must be between 0 and 100');
      update.taxPercent = tax;
    }
    if (req.body.paymentQrUrl !== undefined) update.paymentQrUrl = String(req.body.paymentQrUrl).trim();
    if (req.body.logoUrl !== undefined) update.logoUrl = String(req.body.logoUrl).trim();
    if (req.body.dayPin !== undefined && String(req.body.dayPin).trim() !== '') {
      const pin = String(req.body.dayPin).trim();
      if (!/^\d{4,6}$/.test(pin)) throw new HttpError(400, 'Day control PIN must be 4 to 6 digits');
      update.dayPinHash = await bcrypt.hash(pin, 10);
    }

    const restaurant = await Restaurant.findByIdAndUpdate(req.user.restaurantId, update, { new: true }).lean();
    const hasCustomPin = Boolean(restaurant?.dayPinHash);
    if (restaurant) delete restaurant.dayPinHash;
    res.json({ restaurant: { ...restaurant, hasCustomPin } });
  })
);

export default router;
