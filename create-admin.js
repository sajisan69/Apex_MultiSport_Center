import mongoose from 'mongoose';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import connectDB from './config/db.js';
import User from './models/User.js';

dotenv.config();

const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
  console.error('Add ADMIN_EMAIL and ADMIN_PASSWORD to the .env file first.');
  process.exit(1);
}

await connectDB();
const admin = await User.findOneAndUpdate(
  { email: ADMIN_EMAIL.trim().toLowerCase() },
  { $set: { password: await bcrypt.hash(ADMIN_PASSWORD, 10), role: 'admin' }, $setOnInsert: { name: 'Apex Admin' } },
  { upsert: true, new: true, runValidators: true }
);
console.log(`Admin ready: ${admin.email}`);
await mongoose.disconnect();
