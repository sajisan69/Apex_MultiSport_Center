// public/app.js
// Frontend logic. It only talks to the backend with fetch() - the same
// requests you send from Postman.

const OPEN_HOUR = 0;   // open 24/7: 0 = 12 AM
const CLOSE_HOUR = 24; // a booking must end by midnight (24)

// Busiest hours. Only a label: the price is the same, because the server
// always charges hours x pricePerHour.
const PEAK_START = 17;
const PEAK_END = 23;

const state = {
  courts: [],
  sport: 'All',
  courtId: null,
  bookedHours: new Set(),
  startHour: null,
  loadingSlots: false,
  busyToday: null, // court id -> Set of booked hours today (null = not loaded)
};

// ---------- helpers ----------
const $ = (sel) => document.querySelector(sel);

const escapeHtml = (text) =>
  String(text ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// The court's picture, or the default picture for its sport
const courtImage = (c) => c.image || `/images/courts/${String(c.sport).toLowerCase()}.svg`;

const tk = (amount) => `Tk ${Number(amount).toLocaleString('en-US')}`;

const hourLabel = (hour) => {
  const h = hour % 24;
  const twelve = h % 12 === 0 ? 12 : h % 12;
  return `${twelve} ${h < 12 ? 'AM' : 'PM'}`;
};

const todayString = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD

const prettyDate = (dateStr) =>
  new Date(`${dateStr}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

// "2026-12-24" + 1 -> "2026-12-25"
const shiftDate = (dateStr, days) => {
  const d = new Date(`${dateStr}T00:00:00`);
  d.setDate(d.getDate() + days);
  return d.toLocaleDateString('en-CA');
};

const calmMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

// Line icons, drawn on a 24 x 24 grid
const ICONS = {
  All: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
  Futsal: '<circle cx="12" cy="12" r="9"/><path d="M12 8.2l3.5 2.5-1.3 4.1H9.8l-1.3-4.1zM12 3v5.2M20.5 9.2l-5 1.5M17.4 19.2l-3.2-4.4M6.6 19.2l3.2-4.4M3.5 9.2l5 1.5"/>',
  Cricket: '<path d="M13.5 5.5l5 5-8 8a2 2 0 0 1-2.8 0l-2.2-2.2a2 2 0 0 1 0-2.8zM16 8l4.5-4.5"/><circle cx="18.5" cy="18.5" r="2"/>',
  Basketball: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6a9 9 0 0 1 0 12.8M18.4 5.6a9 9 0 0 0 0 12.8"/>',
  Volleyball: '<circle cx="12" cy="12" r="9"/><path d="M12 12c-.3-4 1-7 3.6-8.3M12 12c3.6 1.7 5.6 4.3 5.7 7M12 12c-3.3 2.3-6.7 2.6-8.9 1.2M8 4c-1.5 2.5-1.6 6-.5 9.5M20.8 10c-2.7-1.3-6-1.2-9 .2M9 20.5c2.9-.3 5.7-2.2 7-4.8"/>',
  Badminton: '<path d="M9 16.5a3 3 0 0 0 6 0zM9 16.5L5.5 5l3.3 2L12 4l3.2 3 3.3-2L15 16.5M12 16.5V4M7.3 11h9.4"/>',
  Tennis: '<circle cx="12" cy="12" r="9"/><path d="M5.5 5.8a9 9 0 0 1 0 12.4M18.5 5.8a9 9 0 0 0 0 12.4"/>',
  Swimming: '<path d="M3 15c2.2 0 2.2-1.5 4.5-1.5S9.8 15 12 15s2.2-1.5 4.5-1.5S18.8 15 21 15M3 19.5c2.2 0 2.2-1.5 4.5-1.5s2.3 1.5 4.5 1.5 2.2-1.5 4.5-1.5 2.3 1.5 4.5 1.5M6 10.5L11.5 7l3.5 4"/><circle cx="18" cy="8" r="2"/>',
  court: '<path d="M3 5h18v14H3zM12 5v14M3 9.5h3v5H3M21 9.5h-3v5h3"/>',
  trophy: '<path d="M8 4h8v6a4 4 0 0 1-8 0zM8 6H4.5a3.5 3.5 0 0 0 3.8 4M16 6h3.5a3.5 3.5 0 0 1-3.8 4M12 14v4M8 20h8"/>',
  tag: '<path d="M4 4h8l8.5 8.5-8 8L4 12zM8 8h.01"/>',
  indoor: '<path d="M3 11l9-7 9 7M5.5 9.5V20h13V9.5"/>',
  outdoor: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/>',
  ac: '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/>',
  floodlight: '<path d="M5 4h14v6H5zM9 7h.01M12 7h.01M15 7h.01M12 10v11M8.5 21h7"/>',
  changing: '<path d="M12 8V7a2 2 0 1 1 2-2M12 8l9 7.5H3zM7 15.5V20h10v-4.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.court}</svg>`;

// Calls the API and throws the server's message if something goes wrong
async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false) throw new Error(data.message || `Request failed (${res.status})`);
  return data;
}

function toast(message, type = 'success') {
  const el = document.createElement('div');
  el.className = `toast ${type === 'error' ? 'error' : ''}`;
  el.innerHTML = `${icon(type === 'error' ? 'alert' : 'check')}<span>${escapeHtml(message)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ---------- tabs ----------
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${btn.dataset.tab}`));
    closeSheet();
    if (btn.dataset.tab === 'bookings') loadBookings();
    if (btn.dataset.tab === 'courts') renderManageList();
    if (btn.dataset.tab === 'book') {
      loadAvailability();
      loadToday();
    }
  });
});

// The sticky filter bar sits right under the header, whatever its height is
const setHeaderHeight = () =>
  document.documentElement.style.setProperty('--header-h', `${$('.topbar').offsetHeight}px`);
setHeaderHeight();
window.addEventListener('resize', setHeaderHeight);

// ---------- banner ----------
$('#cta-book').addEventListener('click', () => {
  $('#step-courts').scrollIntoView({ behavior: calmMotion.matches ? 'auto' : 'smooth' });
});

$('#cta-prices').addEventListener('click', () => {
  const rows = [...state.courts]
    .sort((a, b) => a.sport.localeCompare(b.sport) || a.pricePerHour - b.pricePerHour)
    .map((c) => `<li>${icon(c.sport)}<span>${escapeHtml(c.name)}</span><strong>${tk(c.pricePerHour)}</strong></li>`)
    .join('');
  openDialog(`
    <h2>Prices per hour</h2>
    <p class="muted">The same price at every time of day.</p>
    <ul class="price-list">${rows || '<li>No courts loaded yet.</li>'}</ul>
    <button type="button" class="btn primary block" data-close>Close</button>`);
});

// The court drawing and the crest move at different speeds while scrolling
window.addEventListener('scroll', () => {
  if (calmMotion.matches || window.scrollY > 700) return;
  requestAnimationFrame(() => $('.hero').style.setProperty('--shift', window.scrollY));
}, { passive: true });

// ---------- dialog ----------
const dialog = $('#dialog');

function openDialog(html) {
  dialog.innerHTML = html;
  dialog.showModal();
}
dialog.addEventListener('click', (e) => {
  if (e.target === dialog || e.target.closest('[data-close]')) dialog.close(); // backdrop or a close button
});

// ================= BOOK A COURT =================

const skeletonCards = (count) =>
  '<div class="court-card skeleton-card"><div class="skeleton art"></div><div class="skeleton line"></div><div class="skeleton line short"></div></div>'.repeat(count);

async function loadCourts() {
  if (!state.courts.length) $('#court-grid').innerHTML = skeletonCards(6);
  try {
    const { data } = await api('/courts');
    state.courts = data;
    renderHeroFacts();
    renderChips();
    renderCourtGrid();
    renderManageList();
    renderSelectedCourt();
  } catch (err) {
    toast('Could not load the courts', 'error');
    $('#court-grid').innerHTML = `<div class="slot-empty">Could not load courts: ${escapeHtml(err.message)}</div>`;
  }
}

// The three figures in the banner, counted from the real courts
function renderHeroFacts() {
  const active = state.courts.filter((c) => c.isActive);
  if (!active.length) return;
  const facts = [
    ['court', 'Courts open', active.length],
    ['trophy', 'Sports', new Set(active.map((c) => c.sport)).size],
    ['tag', 'From', `${tk(Math.min(...active.map((c) => c.pricePerHour)))} / hour`],
  ];
  $('#hero-facts').innerHTML = facts
    .map(([name, label, value]) => `<div><dt>${icon(name)}${label}</dt><dd>${value}</dd></div>`)
    .join('');
}

// ---------- which courts are free right now ----------

// One request for today's confirmed bookings covers every court
async function loadToday() {
  try {
    const { data } = await api(`/bookings?date=${todayString()}&status=confirmed`);
    const busy = {};
    data.forEach((b) => {
      if (!b.court) return;
      busy[b.court._id] ??= new Set();
      for (let h = b.startHour; h < b.endHour; h++) busy[b.court._id].add(h);
    });
    state.busyToday = busy;
  } catch {
    state.busyToday = null; // the badges are extra, so the page still works without them
  }
  renderLiveStatus();
  document.querySelectorAll('.court-card[data-id]').forEach((card) => {
    const court = state.courts.find((c) => c._id === card.dataset.id);
    if (court) card.querySelector('.live-badge').outerHTML = availabilityBadge(court);
  });
}

const isBusy = (court, hour) => Boolean(state.busyToday?.[court._id]?.has(hour));

function renderLiveStatus() {
  const free = state.courts.filter((c) => c.isActive && !isBusy(c, new Date().getHours())).length;
  $('#live-status').hidden = !state.busyToday || !state.courts.length;
  $('#live-text').textContent = `${free} ${free === 1 ? 'court' : 'courts'} free right now`;
}

function availabilityBadge(court) {
  if (!court.isActive) return '<span class="live-badge off">Maintenance</span>';
  if (!state.busyToday) return '<span class="live-badge" hidden></span>';
  const now = new Date().getHours();
  if (!isBusy(court, now)) return '<span class="live-badge free">Free now</span>';
  for (let h = now + 1; h < CLOSE_HOUR; h++) {
    if (!isBusy(court, h)) return `<span class="live-badge later">Next free: ${hourLabel(h)}</span>`;
  }
  return '<span class="live-badge later">Full today</span>';
}

// ---------- courts ----------

function renderChips() {
  const sports = ['All', ...new Set(state.courts.map((c) => c.sport))];
  $('#sport-chips').innerHTML = sports
    .map((s) => {
      const count = s === 'All' ? state.courts.length : state.courts.filter((c) => c.sport === s).length;
      return `<button type="button" class="chip ${s === state.sport ? 'active' : ''}" data-sport="${escapeHtml(s)}" aria-pressed="${s === state.sport}">
                ${icon(s)}${s === 'All' ? 'All' : escapeHtml(s)}<span class="chip-count">${count}</span></button>`;
    })
    .join('');
}

$('#sport-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  state.sport = chip.dataset.sport;
  renderChips();
  renderCourtGrid();
  // If the filter was used far down the page, go back to the first result
  if ($('#court-grid').getBoundingClientRect().top < 0) $('#step-courts').scrollIntoView();
});

// Amenities are read from the court's own description, so nothing is invented
const AMENITIES = [
  ['indoor', 'Indoor', /\bindoor\b/i],
  ['outdoor', 'Outdoor', /outdoor|open[- ]air|rooftop|beach/i],
  ['ac', 'AC', /air[- ]condition/i],
  ['floodlight', 'Floodlights', /floodli[gt]/i],
  ['changing', 'Changing room', /changing room/i],
];
const amenityList = (court) =>
  AMENITIES.filter(([, , words]) => words.test(court.description || ''))
    .map(([name, label]) => `<span>${icon(name)}${label}</span>`)
    .join('');

function renderCourtGrid() {
  const list = state.courts.filter((c) => state.sport === 'All' || c.sport === state.sport);
  if (!list.length) {
    $('#court-grid').innerHTML = '<div class="slot-empty">No courts yet. Add one in “Manage Courts”.</div>';
    return;
  }
  $('#court-grid').innerHTML = list
    .map(
      (c, i) => `
      <button type="button" class="court-card ${c._id === state.courtId ? 'selected' : ''} ${c.isActive ? '' : 'disabled'}"
              style="--i: ${Math.min(i, 8)}" data-id="${c._id}" aria-pressed="${c._id === state.courtId}" ${c.isActive ? '' : 'disabled'}>
        <div class="court-art">
          <img src="${escapeHtml(courtImage(c))}" alt="" />
          ${availabilityBadge(c)}
          <span class="picked-mark">${icon('check')}</span>
        </div>
        <div class="court-body">
          <h3>${escapeHtml(c.name)}</h3>
          <p>${escapeHtml(c.description || '')}</p>
          <div class="amenities">${amenityList(c)}</div>
          <div class="court-foot">
            <span class="price">${tk(c.pricePerHour)} <small>/ hour</small></span>
            <span class="sport-name">${escapeHtml(c.sport)}</span>
          </div>
        </div>
      </button>`
    )
    .join('');
}

$('#court-grid').addEventListener('click', (e) => {
  const card = e.target.closest('.court-card[data-id]');
  if (!card || card.disabled) return;
  if (state.courtId !== card.dataset.id) {
    state.courtId = card.dataset.id;
    state.startHour = null;
    // Only switch the classes, so the change is animated
    document.querySelectorAll('.court-card[data-id]').forEach((el) => {
      el.classList.toggle('selected', el === card);
      el.setAttribute('aria-pressed', el === card);
    });
    renderSelectedCourt();
    loadAvailability();
  }
  if (smallScreen.matches) openSheet();
  else showPanel();
});

const selectedCourt = () => state.courts.find((c) => c._id === state.courtId);

function renderSelectedCourt() {
  const court = selectedCourt();
  const box = $('#selected-court');
  if (!court) {
    box.className = 'selected-court empty';
    box.textContent = 'Choose a court first';
    if (state.courtId) state.courtId = null;
  } else {
    box.className = 'selected-court';
    box.innerHTML = `<strong>${escapeHtml(court.name)}</strong><span>${tk(court.pricePerHour)} / hour</span>`;
  }
  renderSlots();
}

// ---------- bottom sheet (step 2 on small screens) ----------
const smallScreen = window.matchMedia('(max-width: 960px)');

// On large screens the panel scrolls with the page, so a court further down
// the list brings the page back up to the panel
function showPanel() {
  const panel = $('.booking-panel');
  if (panel.getBoundingClientRect().top >= $('.topbar').offsetHeight) return; // already in view
  panel.scrollIntoView({ behavior: calmMotion.matches ? 'auto' : 'smooth' });
}

function openSheet() {
  document.body.classList.add('sheet-open');
  $('#sheet-close').focus({ preventScroll: true });
}
function closeSheet() {
  if (!document.body.classList.contains('sheet-open')) return;
  document.body.classList.remove('sheet-open');
  document.querySelector('.court-card.selected')?.focus({ preventScroll: true });
}
$('#sheet-close').addEventListener('click', closeSheet);
$('#sheet-backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !dialog.open) closeSheet();
});
smallScreen.addEventListener('change', closeSheet);

// ---------- date ----------

// Seven date chips. The (hidden) date input keeps the chosen value.
function renderDateChips() {
  const chosen = $('#b-date').value;
  const today = todayString();
  const days = Array.from({ length: 7 }, (_, i) => shiftDate(today, i));
  $('#date-chips').innerHTML = days
    .map((d, i) => {
      const date = new Date(`${d}T00:00:00`);
      const name = i === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' });
      return `<button type="button" class="date-chip ${d === chosen ? 'active' : ''}" data-date="${d}" aria-pressed="${d === chosen}"
                aria-label="${prettyDate(d)}"><span>${name}</span><b>${date.getDate()}</b></button>`;
    })
    .join('');

  // A date after these seven days is shown on the calendar button
  const later = chosen && !days.includes(chosen);
  $('#date-more').classList.toggle('active', Boolean(later));
  $('#date-more-text').textContent = later
    ? new Date(`${chosen}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
    : '';
}

function changeDate(date) {
  $('#b-date').value = date && date >= todayString() ? date : todayString();
  state.startHour = null;
  renderDateChips();
  loadAvailability();
}
$('#date-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('.date-chip');
  if (chip) changeDate(chip.dataset.date);
});
$('#date-more').addEventListener('click', () => $('#b-date').showPicker());
$('#b-date').addEventListener('change', (e) => changeDate(e.target.value));

// ---------- time ----------

let slotRequest = 0; // ignores a slow, old answer when the court or date changes quickly

// Ask the backend which hours are already booked
async function loadAvailability() {
  const date = $('#b-date').value;
  const request = ++slotRequest;
  const bookedHours = new Set();
  if (state.courtId && date) {
    state.loadingSlots = true;
    renderSlots();
    try {
      const { data } = await api(`/courts/${state.courtId}/availability?date=${date}`);
      data.booked.forEach((b) => {
        for (let h = b.startHour; h < b.endHour; h++) bookedHours.add(h);
      });
    } catch (err) {
      if (request === slotRequest) toast(err.message, 'error');
    }
  }
  if (request !== slotRequest) return;
  state.loadingSlots = false;
  state.bookedHours = bookedHours;
  if (state.startHour !== null && (bookedHours.has(state.startHour) || isPast(state.startHour))) state.startHour = null;
  renderSlots();
}

const duration = () => Number($('input[name="duration"]:checked').value);

// Hours before the current one are over. The current hour stays open for walk-ins.
const isPast = (hour) => $('#b-date').value === todayString() && hour < new Date().getHours();

const isPeak = (hour) => hour >= PEAK_START && hour < PEAK_END;

// Returns a problem with the chosen range, or '' if it is fine
function rangeProblem() {
  if (state.startHour === null) return '';
  const end = state.startHour + duration();
  if (end > CLOSE_HOUR) return `A booking must end by midnight. Choose a shorter duration, or book the rest on the next date.`;
  for (let h = state.startHour; h < end; h++) {
    if (state.bookedHours.has(h)) return `${hourLabel(h)} is already booked. Choose another time or a shorter duration.`;
  }
  return '';
}

function renderSlots() {
  const grid = $('#slot-grid');
  const court = selectedCourt();
  grid.classList.toggle('loading', state.loadingSlots);
  $('#peak-note').innerHTML = court
    ? `<span class="peak-tag">Peak</span> ${hourLabel(PEAK_START)} – ${hourLabel(PEAK_END)}. Price stays ${tk(court.pricePerHour)} / hour.`
    : '';
  if (!court) {
    grid.innerHTML = '<div class="slot-empty">Choose a court to see free times</div>';
    renderSummary();
    return;
  }
  const end = state.startHour === null ? null : state.startHour + duration();
  const partOfDay = { 0: 'Night', 6: 'Morning', 12: 'Afternoon', 18: 'Evening' };
  let html = '';
  for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
    if (partOfDay[h]) html += `<span class="slot-label">${partOfDay[h]}</span>`; // starts a new row
    const booked = state.bookedHours.has(h);
    const past = isPast(h);
    const inRange = end !== null && h >= state.startHour && h < end;
    const cls = ['slot', past ? 'past' : '', inRange ? (booked ? 'clash' : 'in-range') : ''].join(' ');
    const note = past ? ' (time has passed)' : booked ? ' (booked)' : '';
    html += `<button type="button" class="${cls}" data-hour="${h}" ${past || (booked && !inRange) ? 'disabled' : ''}
               title="${hourLabel(h)} - ${hourLabel(h + 1)}${note}">${hourLabel(h)}${isPeak(h) ? '<small>Peak</small>' : ''}</button>`;
  }
  grid.innerHTML = html;
  renderSummary();
}

$('#slot-grid').addEventListener('click', (e) => {
  const slot = e.target.closest('.slot');
  if (!slot || slot.disabled || state.loadingSlots) return;
  state.startHour = Number(slot.dataset.hour);
  renderSlots();
});

// ---------- summary ----------

function renderSummary() {
  const court = selectedCourt();
  const hours = duration();
  const picked = court && state.startHour !== null;
  const problem = rangeProblem();
  const time = picked ? `${hourLabel(state.startHour)} – ${hourLabel(state.startHour + hours)}` : 'Choose a time';

  $('#summary').innerHTML = `
    <div class="ticket">
      <div class="ticket-main">
        <strong>${court ? escapeHtml(court.name) : 'No court yet'}</strong>
        <span>${prettyDate($('#b-date').value)}</span>
        <span>${problem ? 'Time not available' : time}, ${hours} hr</span>
      </div>
      <div class="ticket-total"><span>Total</span><b>${picked && !problem ? tk(hours * court.pricePerHour) : 'Tk –'}</b></div>
    </div>`;

  // Say what is still missing, so the disabled button is never a mystery
  const missing = [
    !court && 'a court',
    state.startHour === null && 'a start time',
    !$('#b-name').value.trim() && 'your name',
    !$('#b-phone').value.trim() && 'your phone',
  ].filter(Boolean);
  const hint = $('#summary-hint');
  hint.className = problem ? 'warn' : 'hint';
  hint.textContent = problem || (missing.length ? `Still needed: ${missing.join(', ')}` : 'Ready to book');
  $('#b-submit').disabled = Boolean(problem || missing.length || state.loadingSlots);
}

$('#b-duration').addEventListener('change', renderSlots);
$('#b-name').addEventListener('input', renderSummary);
$('#b-phone').addEventListener('input', renderSummary);

$('#booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const submit = $('#b-submit');
  if (submit.disabled) return;

  submit.disabled = true;
  submit.textContent = 'Booking…';
  try {
    const { data } = await api('/bookings', {
      method: 'POST',
      body: {
        court: state.courtId,
        customerName: $('#b-name').value.trim(),
        phone: $('#b-phone').value.trim(),
        date: $('#b-date').value,
        startHour: state.startHour,
        endHour: state.startHour + duration(),
      },
    });
    state.startHour = null;
    $('#b-name').value = '';
    $('#b-phone').value = '';
    closeSheet();
    showSuccess(data);
  } catch (err) {
    toast(err.message, 'error'); // e.g. "Slot already booked ..." from the server
  }
  submit.textContent = 'Confirm booking';
  loadToday();
  await loadAvailability();
});

// ---------- after booking ----------

function showSuccess(booking) {
  const qr = qrcode(0, 'M'); // from vendor/qrcode.js, works without internet
  qr.addData(booking._id);
  qr.make();

  openDialog(`
    ${confettiHtml()}
    <div class="success-mark">${icon('check')}</div>
    <h2>Booking confirmed</h2>
    <p class="muted">Show this code at reception when you arrive.</p>
    <div class="success-body">
      <div class="qr">${qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true })}</div>
      <div class="success-details">
        <strong>${escapeHtml(booking.court.name)}</strong>
        <span>${prettyDate(booking.date)}</span>
        <span>${escapeHtml(booking.time)}</span>
        <b>${tk(booking.totalPrice)}</b>
      </div>
    </div>
    <p class="booking-id">Booking ID <code>${escapeHtml(booking._id)}</code></p>
    <div class="success-actions">
      <button type="button" class="btn ghost" id="s-calendar">Add to calendar</button>
      <button type="button" class="btn ghost" id="s-share">Share</button>
    </div>
    <button type="button" class="btn primary block" data-close>Done</button>`);

  $('#s-calendar').addEventListener('click', () => downloadCalendar(booking));
  $('#s-share').addEventListener('click', (e) => shareBooking(booking, e.target));
}

function confettiHtml() {
  if (calmMotion.matches) return '';
  const colours = ['#1fb954', '#c8f04a', '#ffffff', '#15365f'];
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const r = Math.random;
    return `<i style="left:${r() * 100}%;background:${colours[i % 4]};--drift:${r() * 160 - 80}px;--spin:${r() * 900}deg;animation-delay:${r() * 0.4}s"></i>`;
  });
  return `<div class="confetti" aria-hidden="true">${pieces.join('')}</div>`;
}

// Makes a small .ics file, which every calendar app can open
function downloadCalendar(booking) {
  const [y, m, d] = booking.date.split('-').map(Number);
  const stamp = (date) => date.toISOString().replace(/[-:]|\.\d{3}/g, ''); // 20261224T120000Z
  const clean = (text) => String(text).replace(/[\\;,]/g, '\\$&');
  const ics = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Apex Multi Sport Center//Booking//EN',
    'BEGIN:VEVENT',
    `UID:${booking._id}@apex`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(new Date(y, m - 1, d, booking.startHour))}`,
    `DTEND:${stamp(new Date(y, m - 1, d, booking.endHour))}`,
    `SUMMARY:${clean(booking.court.name)}`,
    'LOCATION:Apex Multi Sport Center',
    `DESCRIPTION:Booking ID ${booking._id}`,
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
  link.download = `apex-booking-${booking.date}.ics`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

// Uses the device's share menu, or copies the text where there is none
async function shareBooking(booking, button) {
  const text = `${booking.court.name} at Apex Multi Sport Center, ${prettyDate(booking.date)}, ${booking.time}. Booking ID: ${booking._id}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Court booking', text });
    } else {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    }
  } catch (err) {
    if (err.name !== 'AbortError') button.textContent = 'Could not share'; // AbortError = closed by the user
  }
}

// ================= BOOKINGS =================

async function loadBookings() {
  const params = new URLSearchParams();
  if ($('#f-date').value) params.set('date', $('#f-date').value);
  if ($('#f-status').value) params.set('status', $('#f-status').value);

  const body = $('#bookings-body');
  if (!body.children.length) {
    body.innerHTML = '<tr><td colspan="7"><div class="skeleton line"></div></td></tr>'.repeat(8);
  }
  try {
    const { data } = await api(`/bookings?${params}`);
    renderStats(data);
    if (!data.length) {
      body.innerHTML = '<tr class="empty-row"><td colspan="7">No bookings found</td></tr>';
      return;
    }
    body.innerHTML = data
      .map(
        (b) => `
        <tr class="${b.status === 'cancelled' ? 'is-cancelled' : ''}">
          <td><strong>${escapeHtml(b.court?.name || 'Deleted court')}</strong><span class="sub">${escapeHtml(b.court?.sport || '')}</span></td>
          <td>${prettyDate(b.date)}</td>
          <td>${hourLabel(b.startHour)} – ${hourLabel(b.endHour)}<span class="sub">${b.endHour - b.startHour} hr</span></td>
          <td>${escapeHtml(b.customerName)}<span class="sub">${escapeHtml(b.phone)}</span></td>
          <td class="num">${tk(b.totalPrice)}</td>
          <td><span class="badge ${b.status}">${b.status}</span></td>
          <td class="actions">
            ${b.status === 'confirmed' ? `<button class="btn small ghost" data-cancel="${b._id}">Cancel</button>` : ''}
            <button class="btn small danger" data-delete="${b._id}">Delete</button>
          </td>
        </tr>`
      )
      .join('');
  } catch (err) {
    body.innerHTML = `<tr class="empty-row"><td colspan="7">${escapeHtml(err.message)}</td></tr>`;
  }
}

function renderStats(bookings) {
  const confirmed = bookings.filter((b) => b.status === 'confirmed');
  const revenue = confirmed.reduce((sum, b) => sum + b.totalPrice, 0);
  const hours = confirmed.reduce((sum, b) => sum + (b.endHour - b.startHour), 0);
  $('#stats').innerHTML = `
    <div class="stat"><div class="label">Confirmed bookings</div><div class="value">${confirmed.length}</div></div>
    <div class="stat"><div class="label">Hours booked</div><div class="value">${hours.toLocaleString('en-US')}</div></div>
    <div class="stat"><div class="label">Revenue</div><div class="value">${tk(revenue)}</div></div>`;
}

$('#bookings-body').addEventListener('click', async (e) => {
  const cancelId = e.target.dataset.cancel;
  const deleteId = e.target.dataset.delete;
  try {
    if (cancelId) {
      await api(`/bookings/${cancelId}/cancel`, { method: 'PUT' });
      toast('Booking cancelled - the slot is free again');
    } else if (deleteId) {
      if (!confirm('Delete this booking permanently?')) return;
      await api(`/bookings/${deleteId}`, { method: 'DELETE' });
      toast('Booking deleted');
    } else return;
    loadBookings();
  } catch (err) {
    toast(err.message, 'error');
  }
});

$('#f-date').addEventListener('change', loadBookings);
$('#f-status').addEventListener('change', loadBookings);
$('#f-clear').addEventListener('click', () => {
  $('#f-date').value = '';
  $('#f-status').value = '';
  loadBookings();
});

// ================= MANAGE COURTS =================

function renderManageList() {
  const list = $('#manage-list');
  if (!state.courts.length) {
    list.innerHTML = '<div class="slot-empty">No courts yet - add your first one.</div>';
    return;
  }
  list.innerHTML = state.courts
    .map(
      (c) => `
      <div class="manage-item" data-id="${c._id}">
        <img class="thumb" src="${encodeURI(courtImage(c))}" alt="" />
        <div>
          <h3>${escapeHtml(c.name)} ${c.isActive ? '' : '<span class="badge inactive">Maintenance</span>'}</h3>
          <p>${escapeHtml(c.sport)}${c.description ? ` – ${escapeHtml(c.description)}` : ''}</p>
        </div>
        <div class="manage-controls">
          <div class="price-edit">
            <span>Tk</span>
            <input type="number" min="0" step="50" value="${c.pricePerHour}" aria-label="Price per hour" />
            <button class="btn small ghost" data-action="price">Save</button>
          </div>
          <button class="btn small ghost" data-action="toggle">${c.isActive ? 'Set maintenance' : 'Set active'}</button>
          <button class="btn small danger" data-action="delete">Delete</button>
        </div>
      </div>`
    )
    .join('');
}

$('#manage-list').addEventListener('click', async (e) => {
  const action = e.target.dataset.action;
  if (!action) return;
  const item = e.target.closest('.manage-item');
  const court = state.courts.find((c) => c._id === item.dataset.id);
  try {
    if (action === 'price') {
      const price = Number(item.querySelector('input').value);
      await api(`/courts/${court._id}`, { method: 'PUT', body: { pricePerHour: price } });
      toast(`${court.name}: price updated to ${tk(price)}/hr`);
    } else if (action === 'toggle') {
      await api(`/courts/${court._id}`, { method: 'PUT', body: { isActive: !court.isActive } });
      toast(`${court.name} is now ${court.isActive ? 'under maintenance' : 'active'}`);
    } else if (action === 'delete') {
      if (!confirm(`Delete ${court.name}?`)) return;
      await api(`/courts/${court._id}`, { method: 'DELETE' });
      toast(`${court.name} deleted`);
    }
    await loadCourts();
  } catch (err) {
    toast(err.message, 'error');
  }
});

$('#court-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const { data } = await api('/courts', {
      method: 'POST',
      body: {
        name: $('#c-name').value.trim(),
        sport: $('#c-sport').value,
        pricePerHour: $('#c-price').value === '' ? undefined : Number($('#c-price').value),
        description: $('#c-desc').value.trim(),
        image: $('#c-image').value.trim() || undefined, // empty = default picture for the sport
      },
    });
    toast(`${data.name} added`);
    e.target.reset();
    await loadCourts();
  } catch (err) {
    toast(err.message, 'error'); // e.g. "Court name is required"
  }
});

// ---------- start ----------
$('#b-date').value = todayString();
$('#b-date').min = todayString();
renderDateChips();

loadCourts().then(() => {
  // Pre-select the first active court so the time slots are visible straight away
  const first = state.courts.find((c) => c.isActive);
  if (first) {
    state.courtId = first._id;
    renderCourtGrid();
    renderSelectedCourt();
  }
  loadToday();
  loadAvailability();
});

// Every minute: refresh the "free now" badges. When a new hour starts,
// refresh the dates and times too, so hours that are over become disabled.
let lastHour = new Date().getHours();
setInterval(() => {
  if (document.hidden || !$('#tab-book').classList.contains('active')) return;
  loadToday();
  if (new Date().getHours() === lastHour) return;
  lastHour = new Date().getHours();
  $('#b-date').min = todayString();
  if ($('#b-date').value < todayString()) $('#b-date').value = todayString();
  renderDateChips();
  loadAvailability();
}, 60000);
