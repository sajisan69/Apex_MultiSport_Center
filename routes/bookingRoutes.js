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
  .get(getBookings)
  .post(createBooking);

router.get('/:id', getBookingById);
router.post('/:id/cancel', cancelBooking);
router.post('/:id/delete', deleteBooking);

export default router;
