import mongoose from 'mongoose';
import { OPEN_HOUR, CLOSE_HOUR, hourLabel } from '../utils/hours.js';

const bookingSchema = new mongoose.Schema(
  {
    court: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Court',
      required: [true, 'Court is required'],
    },
    customerName: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true,
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    date: {
      type: String,
      required: [true, 'Date is required'],
      match: [/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'],
    },
    startHour: {
      type: Number,
      required: [true, 'Start hour is required'],
      min: [OPEN_HOUR, 'startHour must be 0 to 23'],
      max: [CLOSE_HOUR - 1, 'startHour must be 0 to 23'],
    },
    endHour: {
      type: Number,
      required: [true, 'End hour is required'],
      min: [OPEN_HOUR + 1, 'endHour must be 1 to 24'],
      max: [CLOSE_HOUR, 'endHour must be 1 to 24 (24 = midnight)'],
    },
    totalPrice: { type: Number, required: true },
    status: {
      type: String,
      enum: ['confirmed', 'cancelled'],
      default: 'confirmed',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

bookingSchema.virtual('time').get(function () {
  return `${hourLabel(this.startHour)} - ${hourLabel(this.endHour)}`;
});

const Booking = mongoose.model('Booking', bookingSchema);
export default Booking;
