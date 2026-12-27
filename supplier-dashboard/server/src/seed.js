// Creates (or resets) one admin and one supplier account.
// Usage: npm run seed
import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDB, requireEnv } from './db.js';
import User from './models/User.js';
import Request from './models/Request.js';
import Counter from './models/Counter.js';
import SupplierResponse from './models/SupplierResponse.js';
import AuditLog from './models/AuditLog.js';

requireEnv('MONGODB_URI');

const accounts = [
  {
    name: process.env.SEED_ADMIN_NAME || 'Sourcing Admin',
    email: process.env.SEED_ADMIN_EMAIL || 'admin@ibiospecimen.com',
    password: process.env.SEED_ADMIN_PASSWORD || 'ChangeMe-Admin123',
    role: 'admin',
    company: 'iBioSpecimen',
  },
  {
    name: process.env.SEED_SUPPLIER_NAME || 'Demo Supplier',
    email: process.env.SEED_SUPPLIER_EMAIL || 'supplier@example.com',
    password: process.env.SEED_SUPPLIER_PASSWORD || 'ChangeMe-Supplier123',
    role: 'supplier',
    company: process.env.SEED_SUPPLIER_COMPANY || 'Demo Biobank Ltd.',
  },
];

async function run() {
  await connectDB(process.env.MONGODB_URI);

  // Make sure unique indexes exist before anyone starts uploading.
  await Promise.all([User, Request, Counter, SupplierResponse, AuditLog].map((m) => m.syncIndexes()));

  for (const acc of accounts) {
    let user = await User.findOne({ email: acc.email.toLowerCase() });
    const isNew = !user;
    if (!user) user = new User({ email: acc.email });
    user.name = acc.name;
    user.role = acc.role;
    user.company = acc.company;
    user.active = true;
    await user.setPassword(acc.password);
    await user.save();
    console.log(`${isNew ? 'Created' : 'Updated'} ${acc.role.padEnd(8)} ${acc.email}  /  ${acc.password}`);
  }

  console.log('\nDone. Change these passwords before going live.');
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Seeding failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
