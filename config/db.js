// config/db.js
// Connects to MongoDB Atlas using MONGODB_URI from the .env file

import mongoose from 'mongoose';
import dns from 'dns';

// Fix for "querySrv ECONNREFUSED" on some Windows PCs / Wi-Fi networks:
// make Node.js use public DNS servers (Google + Cloudflare) to find the Atlas cluster.
dns.setServers(['8.8.8.8', '1.1.1.1']);

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI);
    console.log(`MongoDB connected: ${conn.connection.host} / database: ${conn.connection.name}`);
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1); // stop the app if the database cannot be reached
  }
};

export default connectDB;
