import express from 'express';
import {
  getBookings,
  getBookingById,
  createBooking,
  cancelBooking,
  deleteBooking,
} from '../controllers/bookingController.js';
import { checkLogin, requireLogin, requireAdmin } from '../middleware/requireLogin.js';

const router = express.Router();

router.route('/')
  .get(checkLogin, getBookings)
  .post(requireLogin, createBooking);

router.get('/:id', checkLogin, getBookingById);
router.post('/:id/cancel', requireAdmin, cancelBooking);
router.post('/:id/delete', requireAdmin, deleteBooking);

export default router;
