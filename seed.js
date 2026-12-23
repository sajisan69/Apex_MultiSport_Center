// seed.js
// Fills the database with a realistic sports complex:
// 18 courts + bookings from 3 days ago to 6 days ahead.  Run: npm run seed
// WARNING: deletes all existing courts and bookings first.

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import dns from 'dns';
import Court from './models/Court.js';
import Booking from './models/Booking.js';
import { OPEN_HOUR, CLOSE_HOUR } from './utils/hours.js';

dotenv.config();
dns.setServers(['8.8.8.8', '1.1.1.1']); // same DNS fix as config/db.js

// ---------- Courts ----------
const courts = [
  // Futsal
  { name: 'Futsal Arena A', sport: 'Futsal', pricePerHour: 2500, description: '5-a-side FIFA-grade artificial turf with floodlights' },
  { name: 'Futsal Arena B', sport: 'Futsal', pricePerHour: 2200, description: '5-a-side open-air turf' },
  { name: 'Futsal Arena C', sport: 'Futsal', pricePerHour: 1800, description: 'Indoor futsal court, air-conditioned' },
  { name: 'Rooftop Futsal', sport: 'Futsal', pricePerHour: 3000, description: 'Rooftop 7-a-side turf with city view' },
  // Cricket
  { name: 'Cricket Box 1', sport: 'Cricket', pricePerHour: 3500, description: 'Box cricket with side nets, 6-a-side' },
  { name: 'Cricket Box 2', sport: 'Cricket', pricePerHour: 3200, description: 'Box cricket, floodlit' },
  { name: 'Cricket Practice Nets', sport: 'Cricket', pricePerHour: 1500, description: 'Two lanes with bowling machine', isActive: false },
  // Basketball
  { name: 'Basketball Court 1', sport: 'Basketball', pricePerHour: 2000, description: 'Indoor maple-wood court, full size' },
  { name: 'Basketball Court 2', sport: 'Basketball', pricePerHour: 1800, description: 'Indoor wooden court with electronic scoreboard' },
  { name: 'Basketball Court 3', sport: 'Basketball', pricePerHour: 1200, description: 'Outdoor acrylic court, floodlit' },
  // Volleyball
  { name: 'Volleyball Court 1', sport: 'Volleyball', pricePerHour: 1500, description: 'Indoor court with sprung floor' },
  { name: 'Volleyball Sand Court', sport: 'Volleyball', pricePerHour: 1300, description: 'Beach volleyball on imported sand' },
  // Swimming
  { name: 'Swimming Pool', sport: 'Swimming', pricePerHour: 4000, description: '25 m, 6 lanes, heated - private pool booking' },
  // Badminton
  { name: 'Badminton Court 1', sport: 'Badminton', pricePerHour: 800, description: 'Wooden floor, BWF-standard lighting' },
  { name: 'Badminton Court 2', sport: 'Badminton', pricePerHour: 800, description: 'Wooden floor, BWF-standard lighting' },
  { name: 'Badminton Court 3', sport: 'Badminton', pricePerHour: 700, description: 'Synthetic mat court' },
  // Tennis
  { name: 'Tennis Hard Court', sport: 'Tennis', pricePerHour: 1500, description: 'Hard court, open air' },
  { name: 'Tennis Clay Court', sport: 'Tennis', pricePerHour: 1800, description: 'Red clay court with floodlights' },
];

// ---------- Customers ----------
const customers = [
  ['Rahim Uddin', '01711000001'], ['Karim Hasan', '01811000002'], ['Nadia Islam', '01911000003'],
  ['Tanvir Ahmed', '01611000004'], ['Sadia Rahman', '01511000005'], ['Arif Hossain', '01712000006'],
  ['Mehedi Hasan', '01812000007'], ['Farzana Akter', '01912000008'], ['Imran Khan', '01612000009'],
  ['Sabbir Rahman', '01512000010'], ['Jisan Ali', '01713000011'], ['Rafiq Islam', '01813000012'],
  ['Nusrat Jahan', '01913000013'], ['Shakil Ahmed', '01613000014'], ['Tamim Iqbal', '01513000015'],
  ['Ayesha Siddika', '01714000016'], ['Fahim Chowdhury', '01814000017'], ['Rasel Mia', '01914000018'],
  ['Mitu Das', '01614000019'], ['Hasib Rahman', '01514000020'], ['CSE Batch 23', '01715000021'],
  ['Dhanmondi FC', '01815000022'], ['Uttara Strikers', '01915000023'], ['Night Owls XI', '01615000024'],
  ['Gulshan Hoopers', '01716000025'], ['Spike Squad', '01816000026'], ['Aqua Club BD', '01916000027'],
];

// ---------- Helpers ----------

// Small seeded random generator, so every seed gives the same data
let randomState = 20261223;
const random = () => {
  randomState = (randomState * 1103515245 + 12345) % 2147483648;
  return randomState / 2147483648;
};
const pick = (list) => list[Math.floor(random() * list.length)];

// Date "YYYY-MM-DD" that is `offset` days from today
const dateFromToday = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toLocaleDateString('en-CA');
};

// How likely a slot is booked, by hour (open 24/7, evenings are busiest)
const demand = (hour, sport) => {
  if (hour < 5) return 0.07;                         // 12 AM - 5 AM: night owls
  if (hour < 8) return sport === 'Swimming' ? 0.45 : 0.12; // early morning swimmers
  if (hour < 12) return 0.2;                         // morning
  if (hour < 16) return 0.12;                        // afternoon heat
  if (hour < 18) return 0.35;                        // late afternoon
  if (hour < 23) return 0.65;                        // prime time 6 PM - 11 PM
  return 0.3;                                        // 11 PM - 12 AM
};

// Typical game length by sport
const lengths = {
  Futsal: [1, 1, 2, 2, 2], Cricket: [2, 2, 3, 3, 4], Basketball: [1, 2, 2], Volleyball: [1, 2, 2],
  Badminton: [1, 1, 1, 2], Tennis: [1, 1, 2], Swimming: [1, 1, 2],
};

// Build bookings for one court on one date, never overlapping
const bookingsFor = (court, date, isPast, isWeekend) => {
  const result = [];
  let hour = OPEN_HOUR;
  while (hour < CLOSE_HOUR) {
    const chance = Math.min(0.9, demand(hour, court.sport) + (isWeekend ? 0.15 : 0));
    if (random() < chance) {
      const hours = Math.min(pick(lengths[court.sport]), CLOSE_HOUR - hour);
      const [customerName, phone] = pick(customers);
      result.push({
        court: court._id,
        customerName,
        phone,
        date,
        startHour: hour,
        endHour: hour + hours,
        totalPrice: hours * court.pricePerHour,
        // a few bookings were cancelled (more often for future dates)
        status: random() < (isPast ? 0.05 : 0.08) ? 'cancelled' : 'confirmed',
      });
      hour += hours;
    } else {
      hour += 1;
    }
  }
  return result;
};

// ---------- Seed ----------
const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    await Booking.deleteMany({});
    await Court.deleteMany({});

    // Each court gets its own picture from public/images/courts, e.g. "Futsal Arena A" -> futsal-arena-a.svg
    const withImages = courts.map((c) => ({
      ...c,
      image: `/images/courts/${c.name.toLowerCase().replace(/\s+/g, '-')}.svg`,
    }));
    const createdCourts = await Court.insertMany(withImages);

    const bookings = [];
    for (let offset = -3; offset <= 6; offset++) {
      const date = dateFromToday(offset);
      const day = new Date(`${date}T00:00:00`).getDay();
      const isWeekend = day === 5 || day === 6; // Friday & Saturday
      for (const court of createdCourts) {
        if (!court.isActive) continue; // closed for maintenance
        bookings.push(...bookingsFor(court, date, offset < 0, isWeekend));
      }
    }
    await Booking.insertMany(bookings);

    const confirmed = bookings.filter((b) => b.status === 'confirmed');
    const revenue = confirmed.reduce((sum, b) => sum + b.totalPrice, 0);
    console.log(`Inserted ${createdCourts.length} courts and ${bookings.length} bookings`);
    console.log(`Dates: ${dateFromToday(-3)} to ${dateFromToday(6)}`);
    console.log(`Confirmed: ${confirmed.length}, cancelled: ${bookings.length - confirmed.length}, revenue: Tk ${revenue.toLocaleString('en-US')}`);
  } catch (err) {
    console.error('Seeding failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
};

seed();
