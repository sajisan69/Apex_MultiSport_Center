// utils/hours.js
// Opening hours and time helpers.
//
// The sports complex is open 24/7.
// Hours are whole numbers from 0 to 24:
//   0 = 12 AM (midnight), 8 = 8 AM, 12 = 12 PM, 18 = 6 PM, 23 = 11 PM, 24 = 12 AM (end of the day)
// A booking is on one date and must end by midnight (endHour 24).
// To play past midnight, make a second booking on the next date starting at 0.

export const OPEN_HOUR = 0;   // 12 AM - start of the day
export const CLOSE_HOUR = 24; // 12 AM - end of the day
export const MAX_HOURS = 4;   // longest booking allowed

// 18 -> "6 PM", 0 -> "12 AM", 24 -> "12 AM"
export const hourLabel = (hour) => {
  const h = hour % 24;
  const suffix = h < 12 ? 'AM' : 'PM';
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${suffix}`;
};

// Today's date as "YYYY-MM-DD" in the server's local time zone
export const todayString = () => new Date().toLocaleDateString('en-CA');
