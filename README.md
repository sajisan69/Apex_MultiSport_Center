# Apex Multi Sport Center – Court Booking System

A booking system for a sports complex (Futsal, Cricket, Basketball, Volleyball, Badminton, Tennis and a Swimming Pool), built with **Node.js + Express + MongoDB Atlas (Mongoose)**.
The API is tested with **Postman**, and a browser frontend uses the same API.

- Prices are in **Tk**
- Open **24/7**
- Bookings are **1 to 4 whole hours**

---

## How it works

```
Browser / Postman  ──request──▶  server.js  ──▶  routes  ──▶  controllers  ──▶  models  ──▶  MongoDB Atlas
                   ◀──JSON─────────────────────────────────────────────────────────────────
```

| Folder / file | Job |
|---|---|
| `server.js` | Starts Express, adds middleware, connects routes, connects to the database |
| `config/db.js` | Connects to MongoDB Atlas using `MONGODB_URI` from `.env` |
| `models/Court.js` | Shape and rules of a court (name, sport, pricePerHour, image, isActive) |
| `models/User.js` | Shape and rules of a user (name, email, hashed password, role) |
| `middleware/requireLogin.js` | Checks the login (401) and the admin role (403) |
| `models/Booking.js` | Shape and rules of a booking (court, customer, date, hours, price, status) |
| `controllers/` | The logic: what happens for each request |
| `routes/` | Which URL + method runs which controller |
| `middleware/errorHandler.js` | Turns errors into clean JSON (400 / 404 / 409 / 500) |
| `utils/hours.js` | Opening hours + helper to show `18` as `6 PM` |
| `public/` | The frontend (HTML, CSS, JS) and court pictures (`public/images/courts/`) |
| `seed.js` | Adds sample courts and bookings |
| `ApexMultiSportCenter.postman_collection.json` | Ready-made Postman requests |

### How hours are stored

The complex is open 24/7. Hours are whole numbers in 24-hour format:

| Number | 0 | 6 | 12 | 13 | 18 | 23 | **24** |
|---|---|---|---|---|---|---|---|
| Time | 12 AM | 6 AM | 12 PM | 1 PM | 6 PM | 11 PM | 12 AM (midnight, end of day) |

A booking is on **one date** and must end by midnight (`endHour` ≤ 24).
To play from 11 PM to 1 AM, make two bookings: `23 → 24` on the first date and `0 → 1` on the next date.
With numbers, checking for overlaps is plain comparison.

---

## Setup – what YOU do

### Step 1: MongoDB Atlas (about 10 min)
1. Go to https://cloud.mongodb.com, sign up, and create a **free M0 cluster**.
2. **Database Access** → *Add New Database User*: set a username and password, with the role *Read and write to any database*.
3. **Network Access** → *Add IP Address* → **Allow access from anywhere** (`0.0.0.0/0`).
4. **Database** → **Connect** → **Drivers**: copy the connection string.

### Step 2: Put the string in `.env`
Open the `.env` file and replace the whole `MONGODB_URI` line. Add `/turfbooking` (the database name) before the `?`:

```
MONGODB_URI=mongodb+srv://myuser:mypassword@cluster0.abcde.mongodb.net/turfbooking?retryWrites=true&w=majority
PORT=5000
JWT_SECRET=any-long-random-text
ADMIN_EMAIL=admin@apex.com
ADMIN_PASSWORD=choose-a-password
```

`JWT_SECRET` signs the login cookie. Keep it private. Run `npm run admin` once to create the admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD`. The Postman collection logs in with `admin@apex.com` / `admin1234`, so use the same values or edit that request.

If your password has special characters such as `@ # : /`, change your Atlas password to letters and numbers only. That's the easiest fix.

### Step 3: Run it
Open a terminal in the `apex-multi-sport-center` folder:

```bash
npm install      # only the first time (already done)
npm run seed     # adds 18 courts + ~10 days of sample bookings
npm run dev      # starts the server (auto-restarts when you edit code)
```

You should see:
```
MongoDB connected: ... / database: turfbooking
Server running on http://localhost:5000
```

### Step 4: Open the frontend
Go to **http://localhost:5000** in your browser.
- **Book a Court**: choose a court and a start time, then confirm. Grey slots are already booked.
- **Bookings** (admin only): see all bookings, then cancel or delete them.
- **Manage Courts** (admin only): add courts, change prices, or set a court to maintenance.

In Atlas you can now open **Browse Collections** and see the `courts` and `bookings` collections with your data.

### Step 5: Test with Postman
1. Install Postman from https://www.postman.com/downloads/.
2. **Import** → choose `ApexMultiSportCenter.postman_collection.json`.
3. Click the collection → **Variables** tab → set `bookingDate` to today or a future date, e.g. `2026-12-31`.
4. Run the requests **from top to bottom**. *Create court* and *Create booking* save their ids automatically, so later requests work without copy-pasting.

---

## API reference

Base URL: `http://localhost:5000/api`

The API uses only **GET** (read) and **POST** (create, update, cancel, delete).

### Health check
`GET http://localhost:5000/health` (no `/api`) returns 200 when the server is running.

### Login
| Method | URL | Body | Result |
|---|---|---|---|
| POST | `/auth/signup` | `{ "name", "email", "password" }` | 201 created and logged in, or 409 if the email is used |
| POST | `/auth/login` | `{ "email", "password" }` | 200, or 401 if wrong |
| POST | `/auth/logout` | – | 200 |
| GET | `/auth/me` | – | the logged-in user, or 401 |

There are two roles. Sign up always creates a **user**; the **admin** is created with `npm run admin`.

| Action | Visitor | User | Admin |
|---|---|---|---|
| See courts and free hours | yes | yes | yes |
| Book a court | 401 | yes | yes |
| Cancel or delete a booking | 401 | 403 | yes |
| Add, update or delete a court | 401 | 403 | yes |
| See customer names and phones | no | no | yes |

Postman keeps the login cookie by itself after **Log in as admin**.

Passwords are hashed with bcrypt, never stored as plain text.

### Users
| Method | URL | Who | Result |
|---|---|---|---|
| GET | `/users` | admin | all users (name, email, role) |

Passwords are never included.

### Courts
| Method | URL | Body | Result |
|---|---|---|---|
| GET | `/courts` | – | all courts |
| GET | `/courts?sport=Futsal` | – | filter by sport (`?active=true` also works) |
| GET | `/courts/:id` | – | one court |
| GET | `/courts/:id/availability?date=2026-12-31` | – | booked hours + free hours for that date |
| POST | `/courts` | `{ "name", "sport", "pricePerHour", "description" }` | 201 created |
| POST | `/courts/:id/update` | any field, e.g. `{ "pricePerHour": 2200 }` or `{ "isActive": false }` | 200 updated |
| POST | `/courts/:id/delete` | – | 200, **or 400 if it still has upcoming bookings** |

### Bookings
| Method | URL | Body | Result |
|---|---|---|---|
| GET | `/bookings` | – | all bookings with court details |
| GET | `/bookings?date=2026-12-31&status=confirmed` | – | filtered (`court`, `phone` also work) |
| GET | `/bookings/:id` | – | one booking |
| POST | `/bookings` | see below | 201 confirmed, **or 409 if the slot is taken** |
| POST | `/bookings/:id/cancel` | – | status becomes `cancelled` and the slot is free again |
| POST | `/bookings/:id/delete` | – | removed permanently |

Example POST `/bookings` body:
```json
{
  "court": "PASTE_COURT_ID_HERE",
  "customerName": "Rahim",
  "phone": "01711000000",
  "date": "2026-12-31",
  "startHour": 18,
  "endHour": 20
}
```
You do **not** send a price. The server calculates `totalPrice = hours × pricePerHour`.

### Booking rules (checked in `controllers/bookingController.js`)
1. The court must exist and be active (not under maintenance).
2. The date must be `YYYY-MM-DD` and not in the past.
3. The time must be whole hours within the date (`startHour` 0–23, `endHour` ≤ 24), with the end after the start, and at most 4 hours.
4. **No double booking.** Two time ranges overlap when `existing.start < new.end AND existing.end > new.start`, which in MongoDB is:
   ```js
   Booking.findOne({ court, date, status: 'confirmed',
                     startHour: { $lt: endHour }, endHour: { $gt: startHour } })
   ```
5. The price is calculated on the server.

### Status codes used
| Code | Meaning | Example |
|---|---|---|
| 200 | OK | get / update / delete worked |
| 201 | Created | new court or booking saved |
| 400 | Bad request | missing field, invalid id, past date, outside hours |
| 401 | Not logged in | no login, wrong email or password |
| 403 | Not allowed | a normal user tries an admin action |
| 404 | Not found | id does not exist, unknown URL |
| 409 | Conflict | slot already booked, duplicate court name |
| 500 | Server error | something unexpected |

---

## Demo script for the exam (5 minutes)

1. Show `.env` (the Atlas connection) and start the server: *"MongoDB connected"*.
2. Postman: **Create court**, then **Get all courts**.
3. **Create booking (6 PM – 8 PM)**: 201, and point out `totalPrice` was calculated.
4. **Double booking (7 PM – 9 PM)**: **409 "Slot already booked"**. This is the key logic.
5. **Late night booking (10 PM – 12 AM)**: works; then show **Past midnight (11 PM – 1 AM)** being rejected, because a booking must end by midnight.
6. **Cancel booking**, then try 7–9 PM again: now it works, because the slot was freed.
7. Show an error case (outside hours or missing fields), then **Update court** price and **Delete**.
8. Open Atlas → Browse Collections to show the data is really saved there.
9. Optionally, show the frontend at `http://localhost:5000`.

---

## Questions teachers often ask

**What is REST / an API?**
A way for programs to talk over HTTP. Each URL is a resource (`/courts`, `/bookings`), and the method says what to do. REST normally uses GET, POST, PUT and DELETE. This project keeps to two: GET reads data and POST changes it, with the action in the URL (`/courts/:id/update`, `/bookings/:id/cancel`).

**What is Express?** A Node.js framework for building servers and routes easily.

**What is Mongoose?** A library for working with MongoDB. It gives us schemas (structure + validation) and methods like `find`, `create`, `findByIdAndUpdate`, `findByIdAndDelete`.

**MongoDB vs SQL?** MongoDB stores JSON-like *documents* in *collections*. SQL stores rows in tables with a fixed structure.

**What is Atlas?** MongoDB's cloud service. The database runs online, not on your PC.

**What is `.env` and why use it?** It keeps secrets like the database password out of the code. `dotenv` loads it into `process.env`.

**What is middleware?** A function that runs before the routes. `express.json()` reads the JSON body into `req.body`, and `cors()` allows requests from other sites.

**What does `ref: 'Court'` and `.populate()` do?** A booking stores only the court's `_id`. `populate('court')` replaces that id with the full court document in the response, which works like a JOIN.

**Why `async/await`?** Database calls take time. `await` waits for the result without blocking the server.

**What is `req.params` vs `req.query` vs `req.body`?**
`/courts/:id` → `req.params.id`; `/courts?sport=Futsal` → `req.query.sport`; JSON sent in POST → `req.body`.

**Why is the price calculated on the server?** So a user can't send a fake low price from Postman.

**Why 409 and not 400 for double booking?** 409 Conflict means the request is valid but clashes with existing data.

**What does `timestamps: true` do?** It adds `createdAt` and `updatedAt` automatically.

---

## Common problems

| Problem | Fix |
|---|---|
| `querySrv ENOTFOUND` / timeout | Add your IP in Atlas *Network Access* (allow from anywhere), and check the cluster host |
| `bad auth : authentication failed` | Wrong database username or password. This is the Database Access user, not your Atlas login |
| `EADDRINUSE: 5000` | The server is already running in another terminal. Close it, or change `PORT` in `.env` |
| POST says fields are required | In Postman choose Body → **raw** → **JSON** |
| `Cannot book a date in the past` | Set `bookingDate` in Postman to today or later |
