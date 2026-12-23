// controllers/courtController.js
// CRUD for courts + an availability check for one date

import Court from '../models/Court.js';
import Booking from '../models/Booking.js';
import { OPEN_HOUR, CLOSE_HOUR, todayString } from '../utils/hours.js';

// @desc    Get all courts   (optional: ?sport=Futsal  ?active=true)
// @route   GET /api/courts
export const getCourts = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.sport) filter.sport = req.query.sport;
    if (req.query.active) filter.isActive = req.query.active === 'true';

    const courts = await Court.find(filter).sort('name');
    res.status(200).json({ success: true, count: courts.length, data: courts });
  } catch (err) {
    next(err);
  }
};

// @desc    Get one court
// @route   GET /api/courts/:id
export const getCourtById = async (req, res, next) => {
  try {
    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });
    res.status(200).json({ success: true, data: court });
  } catch (err) {
    next(err);
  }
};

// @desc    Create a court
// @route   POST /api/courts
export const createCourt = async (req, res, next) => {
  try {
    const court = await Court.create(req.body);
    res.status(201).json({ success: true, message: 'Court created', data: court });
  } catch (err) {
    next(err);
  }
};

// @desc    Update a court (price, name, isActive ...)
// @route   PUT /api/courts/:id
export const updateCourt = async (req, res, next) => {
  try {
    const court = await Court.findByIdAndUpdate(req.params.id, req.body, {
      new: true,           // return the updated document
      runValidators: true, // apply schema rules on update too
    });
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });
    res.status(200).json({ success: true, message: 'Court updated', data: court });
  } catch (err) {
    next(err);
  }
};

// @desc    Delete a court (not allowed while it has upcoming confirmed bookings)
// @route   DELETE /api/courts/:id
export const deleteCourt = async (req, res, next) => {
  try {
    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });

    const upcoming = await Booking.countDocuments({
      court: court._id,
      status: 'confirmed',
      date: { $gte: todayString() },
    });
    if (upcoming > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete: ${court.name} has ${upcoming} upcoming booking(s). Cancel them first.`,
      });
    }

    await Booking.deleteMany({ court: court._id }); // remove its old bookings too
    await court.deleteOne();
    res.status(200).json({ success: true, message: 'Court deleted', data: court });
  } catch (err) {
    next(err);
  }
};

// @desc    Which hours are booked / free on a date
// @route   GET /api/courts/:id/availability?date=YYYY-MM-DD
export const getAvailability = async (req, res, next) => {
  try {
    const { date } = req.query;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ success: false, message: 'Query ?date=YYYY-MM-DD is required' });
    }

    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });

    const bookings = await Booking.find({ court: court._id, date, status: 'confirmed' })
      .select('startHour endHour')
      .sort('startHour');

    // Mark every hour that is inside a booking
    const bookedHours = new Set();
    bookings.forEach((b) => {
      for (let h = b.startHour; h < b.endHour; h++) bookedHours.add(h);
    });

    const freeHours = [];
    for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
      if (!bookedHours.has(h)) freeHours.push(h);
    }

    res.status(200).json({
      success: true,
      data: {
        court: court.name,
        date,
        openHour: OPEN_HOUR,
        closeHour: CLOSE_HOUR,
        booked: bookings,
        freeHours,
      },
    });
  } catch (err) {
    next(err);
  }
};
