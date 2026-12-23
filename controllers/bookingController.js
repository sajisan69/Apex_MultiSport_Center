// controllers/bookingController.js
// Booking logic: checks the time, prevents double booking, calculates price

import Booking from '../models/Booking.js';
import Court from '../models/Court.js';
import { OPEN_HOUR, CLOSE_HOUR, MAX_HOURS, hourLabel, todayString } from '../utils/hours.js';

// @desc    Get all bookings   (optional: ?date=2026-12-28  ?court=<id>  ?status=confirmed  ?phone=...)
// @route   GET /api/bookings
export const getBookings = async (req, res, next) => {
  try {
    const { date, court, status, phone } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (court) filter.court = court;
    if (status) filter.status = status;
    if (phone) filter.phone = phone;

    const bookings = await Booking.find(filter)
      .populate('court', 'name sport pricePerHour') // replace the court id with court details
      .sort({ date: -1, startHour: 1 });

    res.status(200).json({ success: true, count: bookings.length, data: bookings });
  } catch (err) {
    next(err);
  }
};

// @desc    Get one booking
// @route   GET /api/bookings/:id
export const getBookingById = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('court', 'name sport pricePerHour');
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.status(200).json({ success: true, data: booking });
  } catch (err) {
    next(err);
  }
};

// @desc    Book a court
// @route   POST /api/bookings
// @body    { court, customerName, phone, date, startHour, endHour }
export const createBooking = async (req, res, next) => {
  try {
    const { court: courtId, customerName, phone, date } = req.body;
    const startHour = Number(req.body.startHour);
    const endHour = Number(req.body.endHour);

    // 1. The court must exist and be active
    if (!courtId) return res.status(400).json({ success: false, message: 'Court is required' });
    const court = await Court.findById(courtId);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });
    if (!court.isActive) {
      return res.status(400).json({ success: false, message: `${court.name} is under maintenance` });
    }

    // 2. The date must be valid and not in the past
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Date must be in YYYY-MM-DD format' });
    }
    if (date < todayString()) {
      return res.status(400).json({ success: false, message: 'Cannot book a date in the past' });
    }

    // 3. The time must be whole hours within the day (open 24/7), and not too long
    if (!Number.isInteger(startHour) || !Number.isInteger(endHour)) {
      return res.status(400).json({ success: false, message: 'startHour and endHour must be whole numbers (0 = 12 AM, 13 = 1 PM, 24 = midnight)' });
    }
    if (startHour < OPEN_HOUR || startHour > CLOSE_HOUR - 1) {
      return res.status(400).json({ success: false, message: 'startHour must be 0 to 23' });
    }
    if (endHour > CLOSE_HOUR) {
      return res.status(400).json({ success: false, message: 'A booking must end by midnight (endHour 24). Book the rest on the next date.' });
    }
    if (endHour <= startHour) {
      return res.status(400).json({ success: false, message: 'End time must be after start time' });
    }
    if (endHour - startHour > MAX_HOURS) {
      return res.status(400).json({ success: false, message: `Maximum booking is ${MAX_HOURS} hours` });
    }

    // 4. No double booking: look for a confirmed booking that overlaps this time.
    //    Two time ranges overlap when: existing.start < new.end AND existing.end > new.start
    const clash = await Booking.findOne({
      court: court._id,
      date,
      status: 'confirmed',
      startHour: { $lt: endHour },
      endHour: { $gt: startHour },
    });
    if (clash) {
      return res.status(409).json({
        success: false,
        message: `Slot already booked: ${court.name} is taken from ${hourLabel(clash.startHour)} to ${hourLabel(clash.endHour)} on ${date}`,
      });
    }

    // 5. Calculate price on the server (never trust a price sent by the client)
    const totalPrice = (endHour - startHour) * court.pricePerHour;

    const booking = await Booking.create({
      court: court._id,
      customerName,
      phone,
      date,
      startHour,
      endHour,
      totalPrice,
    });
    await booking.populate('court', 'name sport pricePerHour');

    res.status(201).json({ success: true, message: 'Booking confirmed', data: booking });
  } catch (err) {
    next(err);
  }
};

// @desc    Cancel a booking (keeps the record, frees the slot)
// @route   PUT /api/bookings/:id/cancel
export const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    if (booking.status === 'cancelled') {
      return res.status(400).json({ success: false, message: 'Booking is already cancelled' });
    }

    booking.status = 'cancelled';
    await booking.save();
    await booking.populate('court', 'name sport pricePerHour');
    res.status(200).json({ success: true, message: 'Booking cancelled', data: booking });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a booking permanently
// @route   DELETE /api/bookings/:id
export const deleteBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findByIdAndDelete(req.params.id);
    if (!booking) return res.status(404).json({ success: false, message: 'Booking not found' });
    res.status(200).json({ success: true, message: 'Booking deleted', data: booking });
  } catch (err) {
    next(err);
  }
};
