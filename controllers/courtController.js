import Court from '../models/Court.js';
import Booking from '../models/Booking.js';
import { OPEN_HOUR, CLOSE_HOUR, todayString } from '../utils/hours.js';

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

export const getCourtById = async (req, res, next) => {
  try {
    const court = await Court.findById(req.params.id);
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });
    res.status(200).json({ success: true, data: court });
  } catch (err) {
    next(err);
  }
};

export const createCourt = async (req, res, next) => {
  try {
    const court = await Court.create(req.body);
    res.status(201).json({ success: true, message: 'Court created', data: court });
  } catch (err) {
    next(err);
  }
};

export const updateCourt = async (req, res, next) => {
  try {
    const court = await Court.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!court) return res.status(404).json({ success: false, message: 'Court not found' });
    res.status(200).json({ success: true, message: 'Court updated', data: court });
  } catch (err) {
    next(err);
  }
};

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

    await Booking.deleteMany({ court: court._id });
    await court.deleteOne();
    res.status(200).json({ success: true, message: 'Court deleted', data: court });
  } catch (err) {
    next(err);
  }
};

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
