import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env, primaryClientUrl } from './src/config/env.js';
import Restaurant from './src/models/Restaurant.js';
import User from './src/models/User.js';
import Table from './src/models/Table.js';
import MenuItem from './src/models/MenuItem.js';
import Order from './src/models/Order.js';
import StaffCall from './src/models/StaffCall.js';
import { generateQrToken, generateSessionId } from './src/utils/helpers.js';

const PASSWORD = {
  superadmin: 'Super@123',
  admin: 'Admin@123',
  kitchen: 'Kitchen@123',
  staff: 'Staff@123',
};

const MENU = [
  { name: 'Veg Momo', category: 'Momo', price: 180, isVeg: true, station: 'kitchen', description: 'Steamed dumplings filled with seasoned vegetables, served with spicy achar.' },
  { name: 'Chicken Sekuwa', category: 'Grill', price: 350, isVeg: false, station: 'kitchen', description: 'Charcoal-grilled marinated chicken skewers with Himalayan spices.' },
  { name: 'Paneer Tikka', category: 'Grill', price: 320, isVeg: true, station: 'kitchen', description: 'Smoky tandoori paneer cubes with peppers and mint chutney.' },
  { name: 'Buff Chilli', category: 'Starters', price: 290, isVeg: false, station: 'kitchen', description: 'Crispy chilli-tossed buffalo with onions and capsicum.' },
  { name: 'Veg Thukpa', category: 'Mains', price: 240, isVeg: true, station: 'kitchen', description: 'Warm Himalayan noodle soup with vegetables.' },
  { name: 'Iced Latte', category: 'Drinks', price: 220, isVeg: true, station: 'bar', description: 'Chilled espresso with fresh milk over ice.' },
  { name: 'Masala Tea', category: 'Drinks', price: 90, isVeg: true, station: 'bar', description: 'Spiced milk tea brewed with ginger and cardamom.' },
  { name: 'Fresh Lime Soda', category: 'Drinks', price: 130, isVeg: true, station: 'bar', description: 'Sweet or salted, fizzy and refreshing.' },
];

const TABLES = [
  { tableNumber: 'Table 1', capacity: 2 },
  { tableNumber: 'Table 2', capacity: 4 },
  { tableNumber: 'Table 3', capacity: 4 },
  { tableNumber: 'Garden 1', capacity: 6 },
  { tableNumber: 'Garden 2', capacity: 8 },
];

async function seed() {
  await mongoose.connect(env.mongoUri);
  console.log('Connected to MongoDB, seeding...');

  // Remove any previous demo data so the script is safely re-runnable.
  const existing = await Restaurant.findOne({ slug: 'cozzy-garden' });
  if (existing) {
    await Promise.all([
      Order.deleteMany({ restaurantId: existing._id }),
      StaffCall.deleteMany({ restaurantId: existing._id }),
      Table.deleteMany({ restaurantId: existing._id }),
      MenuItem.deleteMany({ restaurantId: existing._id }),
      User.deleteMany({ restaurantId: existing._id }),
    ]);
    await existing.deleteOne();
  }
  await User.deleteOne({ email: 'superadmin@merotable.com' });

  const hash = (p) => bcrypt.hash(p, 10);

  const restaurant = await Restaurant.create({
    name: 'Cozzy Garden',
    slug: 'cozzy-garden',
    currency: 'NPR',
    taxPercent: 13,
    subscriptionStatus: 'active',
    paymentQrUrl: '',
  });

  await User.create([
    { restaurantId: null, name: 'Platform Owner', email: 'superadmin@merotable.com', role: 'superadmin', passwordHash: await hash(PASSWORD.superadmin) },
    { restaurantId: restaurant._id, name: 'Cozzy Admin', email: 'admin@cozzygarden.com', role: 'admin', passwordHash: await hash(PASSWORD.admin) },
    { restaurantId: restaurant._id, name: 'Chef Bimal', email: 'kitchen@cozzygarden.com', role: 'kitchen', passwordHash: await hash(PASSWORD.kitchen) },
    { restaurantId: restaurant._id, name: 'Waiter Sita', email: 'staff@cozzygarden.com', role: 'staff', passwordHash: await hash(PASSWORD.staff) },
  ]);

  const tables = await Table.create(
    TABLES.map((t) => ({
      ...t,
      restaurantId: restaurant._id,
      qrToken: generateQrToken(),
      activeSessionId: generateSessionId(),
      status: 'available',
    }))
  );

  await MenuItem.create(MENU.map((m) => ({ ...m, restaurantId: restaurant._id })));

  console.log('\n=== MeroTable demo data ready ===\n');
  console.log('Logins (email / password):');
  console.log(`  Super Admin : superadmin@merotable.com / ${PASSWORD.superadmin}`);
  console.log(`  Admin       : admin@cozzygarden.com    / ${PASSWORD.admin}`);
  console.log(`  Kitchen     : kitchen@cozzygarden.com  / ${PASSWORD.kitchen}`);
  console.log(`  Staff       : staff@cozzygarden.com    / ${PASSWORD.staff}`);
  console.log('\nCustomer QR menu links:');
  for (const t of tables) console.log(`  ${t.tableNumber.padEnd(9)} ${primaryClientUrl}/r/${restaurant.slug}/t/${t.qrToken}`);
  console.log('');

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
