// server.js
// Entry point: loads .env, connects to MongoDB Atlas, starts Express

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

import connectDB from './config/db.js';
import courtRoutes from './routes/courtRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());          // read JSON bodies into req.body
app.use(express.static('public')); // serve the frontend (public/index.html)

// API routes
app.get('/api', (req, res) => {
  res.json({ success: true, message: 'Apex Multi Sport Center API is running' });
});
app.use('/api/courts', courtRoutes);
app.use('/api/bookings', bookingRoutes);

// Error handling (must come after the routes)
app.use(notFound);
app.use(errorHandler);

// Connect to the database first, then start the server
connectDB().then(() => {
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
});
