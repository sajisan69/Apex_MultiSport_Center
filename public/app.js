// public/app.js
// Frontend logic. It only talks to the backend with fetch() - the same
// requests you send from Postman.

const OPEN_HOUR = 0;   // open 24/7: 0 = 12 AM
const CLOSE_HOUR = 24; // a booking must end by midnight (24)
const SPORT_ICON = {
  Futsal: '⚽', Cricket: '🏏', Basketball: '🏀', Volleyball: '🏐', Badminton: '🏸', Tennis: '🎾', Swimming: '🏊',
};

const state = {
  courts: [],
  sport: 'All',
  courtId: null,
  bookedHours: new Set(),
  startHour: null,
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
  el.textContent = message;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ---------- tabs ----------
document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.id === `tab-${btn.dataset.tab}`));
    if (btn.dataset.tab === 'bookings') loadBookings();
    if (btn.dataset.tab === 'courts') renderManageList();
    if (btn.dataset.tab === 'book') loadAvailability();
  });
});

// ================= BOOK A COURT =================

async function loadCourts() {
  try {
    const { data } = await api('/courts');
    state.courts = data;
    renderChips();
    renderCourtGrid();
    renderManageList();
    renderSelectedCourt();
  } catch (err) {
    $('#court-grid').innerHTML = `<div class="slot-empty">Could not load courts: ${escapeHtml(err.message)}</div>`;
  }
}

function renderChips() {
  const sports = ['All', ...new Set(state.courts.map((c) => c.sport))];
  $('#sport-chips').innerHTML = sports
    .map((s) => `<button type="button" class="chip ${s === state.sport ? 'active' : ''}" data-sport="${escapeHtml(s)}">${s === 'All' ? 'All' : `${SPORT_ICON[s] || ''} ${escapeHtml(s)}`}</button>`)
    .join('');
}

$('#sport-chips').addEventListener('click', (e) => {
  const chip = e.target.closest('.chip');
  if (!chip) return;
  state.sport = chip.dataset.sport;
  renderChips();
  renderCourtGrid();
});

function renderCourtGrid() {
  const list = state.courts.filter((c) => state.sport === 'All' || c.sport === state.sport);
  if (!list.length) {
    $('#court-grid').innerHTML = '<div class="slot-empty">No courts yet. Add one in “Manage Courts”.</div>';
    return;
  }
  $('#court-grid').innerHTML = list
    .map(
      (c) => `
      <button type="button" class="court-card ${c._id === state.courtId ? 'selected' : ''} ${c.isActive ? '' : 'disabled'}"
              data-id="${c._id}" ${c.isActive ? '' : 'disabled'}>
        <div class="court-art" style="background-image: url('${encodeURI(courtImage(c))}')">
          <span class="sport-icon">${SPORT_ICON[c.sport] || '🏟️'}</span>
          <span class="tag">${c.isActive ? escapeHtml(c.sport) : 'Maintenance'}</span>
        </div>
        <div class="court-body">
          <h3>${escapeHtml(c.name)}</h3>
          <p>${escapeHtml(c.description || '')}</p>
          <div class="price">${tk(c.pricePerHour)} <small>/ hour</small></div>
        </div>
      </button>`
    )
    .join('');
}

$('#court-grid').addEventListener('click', (e) => {
  const card = e.target.closest('.court-card');
  if (!card || card.disabled) return;
  state.courtId = card.dataset.id;
  state.startHour = null;
  renderCourtGrid();
  renderSelectedCourt();
  loadAvailability();
});

const selectedCourt = () => state.courts.find((c) => c._id === state.courtId);

function renderSelectedCourt() {
  const court = selectedCourt();
  const box = $('#selected-court');
  if (!court) {
    box.className = 'selected-court empty';
    box.textContent = 'Select a court on the left';
    if (state.courtId) state.courtId = null;
  } else {
    box.className = 'selected-court';
    box.textContent = `${SPORT_ICON[court.sport] || ''} ${court.name} · ${tk(court.pricePerHour)}/hr`;
  }
  renderSlots();
}

// Ask the backend which hours are already booked
async function loadAvailability() {
  const date = $('#b-date').value;
  state.bookedHours = new Set();
  if (state.courtId && date) {
    try {
      const { data } = await api(`/courts/${state.courtId}/availability?date=${date}`);
      data.booked.forEach((b) => {
        for (let h = b.startHour; h < b.endHour; h++) state.bookedHours.add(h);
      });
    } catch (err) {
      toast(err.message, 'error');
    }
  }
  if (state.startHour !== null && state.bookedHours.has(state.startHour)) state.startHour = null;
  renderSlots();
}

const duration = () => Number($('#b-duration').value);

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
  if (!state.courtId) {
    grid.innerHTML = '<div class="slot-empty">Choose a court to see free times</div>';
    renderSummary();
    return;
  }
  const end = state.startHour === null ? null : state.startHour + duration();
  let html = '';
  for (let h = OPEN_HOUR; h < CLOSE_HOUR; h++) {
    const booked = state.bookedHours.has(h);
    const inRange = end !== null && h >= state.startHour && h < end;
    const cls = ['slot', inRange ? (booked ? 'clash' : 'in-range') : ''].join(' ');
    html += `<button type="button" class="${cls}" data-hour="${h}" ${booked && !inRange ? 'disabled' : ''}
               title="${hourLabel(h)} - ${hourLabel(h + 1)}">${hourLabel(h)}</button>`;
  }
  grid.innerHTML = html;
  renderSummary();
}

$('#slot-grid').addEventListener('click', (e) => {
  const slot = e.target.closest('.slot');
  if (!slot || slot.disabled) return;
  state.startHour = Number(slot.dataset.hour);
  renderSlots();
});

function renderSummary() {
  const court = selectedCourt();
  const summary = $('#summary');
  const submit = $('#b-submit');
  const problem = rangeProblem();

  if (!court || state.startHour === null || !$('#b-date').value) {
    summary.innerHTML = '<div class="hint">Choose a court, a date and a start time to see the price.</div>';
    submit.disabled = true;
    return;
  }
  const hours = duration();
  const end = state.startHour + hours;
  summary.innerHTML = `
    <div class="row"><span>Court</span><span>${escapeHtml(court.name)}</span></div>
    <div class="row"><span>Date</span><span>${prettyDate($('#b-date').value)}</span></div>
    <div class="row"><span>Time</span><span>${hourLabel(state.startHour)} – ${hourLabel(end)}${end === 24 ? ' (midnight)' : ''}</span></div>
    <div class="row"><span>${hours} hr × ${tk(court.pricePerHour)}</span><span></span></div>
    ${problem ? `<div class="warn">${escapeHtml(problem)}</div>` : `<div class="row total"><span>Total</span><span>${tk(hours * court.pricePerHour)}</span></div>`}
  `;
  submit.disabled = Boolean(problem);
}

$('#b-date').addEventListener('change', () => {
  state.startHour = null;
  loadAvailability();
});
$('#b-duration').addEventListener('change', renderSlots);

$('#booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#b-name').value.trim();
  const phone = $('#b-phone').value.trim();
  if (!name || !phone) return toast('Please enter your name and phone number', 'error');

  const submit = $('#b-submit');
  submit.disabled = true;
  try {
    const { data } = await api('/bookings', {
      method: 'POST',
      body: {
        court: state.courtId,
        customerName: name,
        phone,
        date: $('#b-date').value,
        startHour: state.startHour,
        endHour: state.startHour + duration(),
      },
    });
    toast(`Booked! ${data.court.name}, ${data.time} · ${tk(data.totalPrice)}`);
    state.startHour = null;
    $('#b-name').value = '';
    $('#b-phone').value = '';
    await loadAvailability();
  } catch (err) {
    toast(err.message, 'error'); // e.g. "Slot already booked ..." from the server
    await loadAvailability();
  }
});

// ================= BOOKINGS =================

async function loadBookings() {
  const params = new URLSearchParams();
  if ($('#f-date').value) params.set('date', $('#f-date').value);
  if ($('#f-status').value) params.set('status', $('#f-status').value);

  const body = $('#bookings-body');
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
          <td><strong>${escapeHtml(b.court?.name || 'Deleted court')}</strong><span class="sub">${SPORT_ICON[b.court?.sport] || ''} ${escapeHtml(b.court?.sport || '')}</span></td>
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
    <div class="stat"><div class="label">Hours booked</div><div class="value">${hours}</div></div>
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
          <p>${escapeHtml(c.sport)}${c.description ? ` · ${escapeHtml(c.description)}` : ''}</p>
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
loadCourts().then(() => {
  // Pre-select the first active court so the time slots are visible straight away
  const first = state.courts.find((c) => c.isActive);
  if (first) {
    state.courtId = first._id;
    renderCourtGrid();
    renderSelectedCourt();
  }
  loadAvailability();
});
