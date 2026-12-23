// models/Court.js
// A court / turf that customers can book

import mongoose from 'mongoose';

const courtSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Court name is required'],
      unique: true,
      trim: true,
    },
    sport: {
      type: String,
      required: [true, 'Sport is required'],
      enum: {
        values: ['Futsal', 'Cricket', 'Basketball', 'Volleyball', 'Badminton', 'Tennis', 'Swimming'],
        message: 'Sport must be Futsal, Cricket, Basketball, Volleyball, Badminton, Tennis or Swimming',
      },
    },
    pricePerHour: {
      type: Number,
      required: [true, 'Price per hour is required'],
      min: [0, 'Price cannot be negative'],
    },
    description: { type: String, trim: true },
    image: {
      type: String, // URL or path of a picture, e.g. "/images/courts/futsal-arena-a.svg"
      trim: true,
      // if no image is sent, use the default picture for the sport
      default: function () {
        return this.sport ? `/images/courts/${this.sport.toLowerCase()}.svg` : undefined;
      },
    },
    isActive: { type: Boolean, default: true }, // false = under maintenance, cannot be booked
  },
  { timestamps: true } // adds createdAt and updatedAt
);

const Court = mongoose.model('Court', courtSchema);
export default Court;
