import { Router } from 'express';
import Restaurant from '../models/Restaurant.js';
import Table from '../models/Table.js';
import MenuItem from '../models/MenuItem.js';
import Order from '../models/Order.js';
import StaffCall from '../models/StaffCall.js';
import OnboardingRequest from '../models/OnboardingRequest.js';
import { getOrCreateSiteConfig } from '../models/SiteConfig.js';
import { asyncHandler, HttpError, isValidObjectId } from '../utils/helpers.js';
import { resolveUserFromToken } from '../middleware/auth.js';
import { requireActiveSubscription } from '../middleware/errors.js';
import { emitToTeam, emitToStaff, emitToTable } from '../socket.js';
import { syncTableStatus, calcBill } from '../services/tableService.js';

/**
 * Public, zero-login customer API. Tenant + table are resolved from the (slug, qrToken) pair,
 * and the session is always the table's current activeSessionId - never client supplied.
 */
const router = Router();

const CALL_TYPES = ['water', 'cutlery', 'bill', 'help'];

async function resolveContext(req, res, next) {
  try {
    const { slug, qrToken } = req.params;
    const restaurant = await Restaurant.findOne({ slug: String(slug).toLowerCase() });
    if (!restaurant) throw new HttpError(404, 'Restaurant not found');
    const table = await Table.findOne({ restaurantId: restaurant._id, qrToken: String(qrToken) });
    if (!table) throw new HttpError(404, 'This QR code is not valid. Please ask a staff member.');
    req.restaurant = restaurant;
    req.table = table;
    next();
  } catch (err) {
    next(err);
  }
}

const restaurantView = (r) => ({
  id: r._id,
  name: r.name,
  slug: r.slug,
  logoUrl: r.logoUrl,
  currency: r.currency,
  taxPercent: r.taxPercent,
  paymentQrUrl: r.paymentQrUrl,
  subscriptionStatus: r.subscriptionStatus,
  isDayOpen: Boolean(r.isDayOpen),
});

const tableView = (t) => ({ id: t._id, tableNumber: t.tableNumber, status: t.status, sessionId: t.activeSessionId });

// Landing-page helper: link to the first available table of an active restaurant.
router.get(
  '/demo',
  asyncHandler(async (req, res) => {
    const restaurants = await Restaurant.find({ subscriptionStatus: 'active' }).sort({ createdAt: 1 }).lean();
    for (const restaurant of restaurants) {
      const table = await Table.findOne({ restaurantId: restaurant._id }).sort({ createdAt: 1 }).lean();
      if (table) return res.json({ path: `/r/${restaurant.slug}/t/${table.qrToken}` });
    }
    throw new HttpError(404, 'No active restaurant tables exist yet. Add a table in the Admin panel first.');
  })
);

// Public website configuration (About Us, Clients, Kitchens, Contact details)
router.get(
  '/site-config',
  asyncHandler(async (req, res) => {
    const config = await getOrCreateSiteConfig();
    res.json({ config });
  })
);

// Public landing-page inquiry: prospective restaurant client or kitchen requesting onboarding.
router.post(
  '/onboarding-requests',
  asyncHandler(async (req, res) => {
    const type = req.body.type === 'kitchen' ? 'kitchen' : 'client';
    const businessName = String(req.body.businessName || '').trim();
    const contactName = String(req.body.contactName || '').trim();
    const email = String(req.body.email || '').toLowerCase().trim();
    const phone = String(req.body.phone || '').trim().slice(0, 40);
    const notes = String(req.body.notes || '').trim().slice(0, 400);

    if (!businessName) throw new HttpError(400, type === 'kitchen' ? 'Kitchen name is required' : 'Restaurant / client name is required');
    if (!contactName) throw new HttpError(400, 'Contact name is required');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');

    const request = await OnboardingRequest.create({ type, businessName, contactName, email, phone, notes });
    res.status(201).json({
      request,
      message: 'Request submitted! Our Super Admin team will review and set up your account shortly.',
    });
  })
);

router.use('/r/:slug/t/:qrToken', resolveContext);

// Restaurant info + table + menu
router.get(
  '/r/:slug/t/:qrToken',
  asyncHandler(async (req, res) => {
    const menu = await MenuItem.find({ restaurantId: req.restaurant._id, isDeleted: false })
      .sort({ category: 1, name: 1 })
      .lean();
    res.json({ restaurant: restaurantView(req.restaurant), table: tableView(req.table), menu });
  })
);

// Orders + calls + bill of the current session
router.get(
  '/r/:slug/t/:qrToken/session',
  asyncHandler(async (req, res) => {
    const scope = { restaurantId: req.restaurant._id, tableId: req.table._id, sessionId: req.table.activeSessionId };
    const [orders, calls] = await Promise.all([
      Order.find(scope).sort({ createdAt: 1 }).lean(),
      StaffCall.find(scope).sort({ createdAt: -1 }).lean(),
    ]);
    res.json({
      table: tableView(req.table),
      orders,
      calls,
      bill: calcBill(orders, req.restaurant.taxPercent),
    });
  })
);

// Place an order
router.post(
  '/r/:slug/t/:qrToken/orders',
  requireActiveSubscription,
  asyncHandler(async (req, res) => {
    if (!req.restaurant.isDayOpen) {
      return res.status(403).json({
        code: 'DAY_CLOSED',
        message: 'Ordering is currently closed. Please wait until the restaurant starts the day.',
      });
    }
    const incoming = Array.isArray(req.body.items) ? req.body.items : [];
    if (incoming.length === 0 || incoming.length > 50) throw new HttpError(400, 'Your cart is empty');

    const ids = incoming.map((i) => String(i.menuItemId));
    if (!ids.every(isValidObjectId)) throw new HttpError(400, 'Invalid item in cart');

    const menuItems = await MenuItem.find({ _id: { $in: ids }, restaurantId: req.restaurant._id, isDeleted: false }).lean();
    const byId = new Map(menuItems.map((m) => [String(m._id), m]));

    const items = [];
    for (const line of incoming) {
      const menuItem = byId.get(String(line.menuItemId));
      if (!menuItem) throw new HttpError(400, 'An item in your cart is no longer on the menu');
      if (!menuItem.isAvailable) throw new HttpError(409, `Sorry, "${menuItem.name}" is out of stock right now`);
      const quantity = Number.parseInt(line.quantity, 10);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) throw new HttpError(400, 'Invalid quantity');
      items.push({
        menuItemId: menuItem._id,
        name: menuItem.name,
        price: menuItem.price, // price always comes from the DB, not the client
        quantity,
        notes: String(line.notes || '').trim().slice(0, 200),
        station: menuItem.station,
      });
    }

    // Optional customer auth: if a customer chose to sign in with Google, tag the order with their name.
    const authHeader = req.headers.authorization || '';
    const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;
    const customer = bearer ? await resolveUserFromToken(bearer) : null;

    const totalAmount = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
    const order = await Order.create({
      restaurantId: req.restaurant._id,
      tableId: req.table._id,
      tableNumber: req.table.tableNumber,
      sessionId: req.table.activeSessionId,
      items,
      totalAmount,
      customerId: customer?.id || null,
      customerName: customer?.name || '',
    });

    const payload = { order: order.toObject() };
    const rid = String(req.restaurant._id);
    emitToTeam(rid, 'order:new', payload);
    emitToTable(req.table._id, req.table.activeSessionId, 'order:updated', payload);
    await syncTableStatus(req.table._id);

    res.status(201).json({ order });
  })
);

// Call staff
router.post(
  '/r/:slug/t/:qrToken/calls',
  asyncHandler(async (req, res) => {
    const type = String(req.body.type || '');
    if (!CALL_TYPES.includes(type)) throw new HttpError(400, 'Invalid request type');

    const scope = { restaurantId: req.restaurant._id, tableId: req.table._id, sessionId: req.table.activeSessionId };

    // De-duplicate: one open call per type per session.
    const existing = await StaffCall.findOne({ ...scope, type, status: { $in: ['pending', 'claimed'] } });
    if (existing) return res.json({ call: existing, duplicate: true });

    const call = await StaffCall.create({ ...scope, tableNumber: req.table.tableNumber, type });
    const payload = { call: call.toObject() };
    const rid = String(req.restaurant._id);
    emitToStaff(rid, 'staff:call', payload);
    emitToTable(req.table._id, req.table.activeSessionId, 'staff:call_updated', payload);

    // When a guest requests Water via Call Staff, also add Water to their table order list.
    let order = null;
    if (type === 'water') {
      const waterMenuItem = await MenuItem.findOne({
        restaurantId: req.restaurant._id,
        isDeleted: false,
        name: { $regex: /\bwater\b/i },
      }).lean();

      const waterItem = {
        menuItemId: waterMenuItem?._id || null,
        name: waterMenuItem?.name || 'Water',
        price: waterMenuItem?.price ?? 0,
        quantity: 1,
        notes: 'Requested via Call Staff',
        station: waterMenuItem?.station || 'bar',
      };

      order = await Order.create({
        restaurantId: req.restaurant._id,
        tableId: req.table._id,
        tableNumber: req.table.tableNumber,
        sessionId: req.table.activeSessionId,
        items: [waterItem],
        totalAmount: waterItem.price,
      });

      const orderPayload = { order: order.toObject() };
      emitToTeam(rid, 'order:new', orderPayload);
      emitToTable(req.table._id, req.table.activeSessionId, 'order:updated', orderPayload);
    }

    await syncTableStatus(req.table._id);
    res.status(201).json({ call, order });
  })
);

export default router;
