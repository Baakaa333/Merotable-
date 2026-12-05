import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { env } from './src/config/env.js';
import User from './src/models/User.js';

const SUPERADMIN_EMAIL = 'superadmin@merotable.com';
const SUPERADMIN_PASSWORD = process.env.SUPERADMIN_PASSWORD || 'Super@123';

async function seed() {
  await mongoose.connect(env.mongoUri);
  console.log('Connected to MongoDB...');

  const existing = await User.findOne({ email: SUPERADMIN_EMAIL });
  if (existing) {
    console.log(`Super Admin already exists: ${SUPERADMIN_EMAIL}`);
  } else {
    await User.create({
      restaurantId: null,
      name: 'Platform Owner',
      email: SUPERADMIN_EMAIL,
      role: 'superadmin',
      passwordHash: await bcrypt.hash(SUPERADMIN_PASSWORD, 10),
    });
    console.log('\n=== MeroTable Super Admin ready ===\n');
    console.log(`  Super Admin : ${SUPERADMIN_EMAIL} / ${SUPERADMIN_PASSWORD}`);
    console.log('  Sign in at /super-admin to create restaurants and their admin accounts.\n');
  }

  await mongoose.disconnect();
}

seed().catch(async (err) => {
  console.error('Seed failed:', err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
