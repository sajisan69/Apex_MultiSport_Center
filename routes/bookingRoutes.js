// routes/bookingRoutes.js
// URL + HTTP method -> controller function

import express from 'express';
import {
  getBookings,
  getBookingById,
  createBooking,
  cancelBooking,
  deleteBooking,
} from '../controllers/bookingController.js';

const router = express.Router();

router.route('/')
  .get(getBookings)       // GET    /api/bookings
  .post(createBooking);   // POST   /api/bookings

router.put('/:id/cancel', cancelBooking); // PUT /api/bookings/:id/cancel

router.route('/:id')
  .get(getBookingById)    // GET    /api/bookings/:id
  .delete(deleteBooking); // DELETE /api/bookings/:id

export default router;
