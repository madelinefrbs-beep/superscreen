// ============================================================
// PEPPER AND BIT'S HOUSE
// Superscreen Wall Display
//
// Shared Mad & Kev calendar
// Pokemon GO catch totals
// ============================================================

import { api, token, ICONS, esc } from './shared.js';

const $ = (s, el = document) => el.querySelector(s);

const MIN = 60000;
const IDLE_TO_PHOTOS = 3 * MIN;
const IDLE_TO_TODAY = 1 * MIN;
const NIGHT = { from: 21.5, to: 6 };

let S = null;
let view = 'today';
let lastTouch = Date.now();
let lastState = 0;
let nightPeek = 0;
let remIdx = 0;

let photoIdx = -1;
let photoTimer = null;
let deck = [];

const shown = new Set();

const DOW = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday',
  'Thursday', 'Friday', 'Saturday'
];

const MON = [
  'January', 'February', 'March', 'April',
  'May', 'June', 'July', 'August',
  'September', 'October', 'November', 'December'
];

// ============================================================
// TIME HELPERS
// ============================================================

const pad = (n) => String(n).padStart(2, '0');

const dayKey = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

const hm = (d) => {
  const h = d.getHours() % 12 || 12;
  return d.getMinutes()
    ? `${h}:${pad(d.getMinutes())}`
    : `${h}`;
};

const clk = (d) =>
  `${d.getHours() % 12 || 12}:${pad(d.getMinutes())}`;

const ampm = (d) =>
  d.getHours() < 12 ? 'AM' : 'PM';

function timeRange(e) {
  const s = new Date(e.start);
  const en = new Date(e.end);

  if (en - s < MIN) {
    return `${hm(s)} ${ampm(s)}`;
  }

  return ampm(s) === ampm(en)
    ? `${hm(s)} – ${hm(en)} ${ampm(en)}`
    : `${hm(s)} ${ampm(s)} – ${hm(en)} ${ampm(en)}`;
}

function thru(e) {
  const last = addDays(
    new Date(`${e.end}T00:00:00`),
    -1
  );

  return dayKey(last) > e.start
    ? ` · thru ${DOW[last.getDay()].slice(0, 3)}`
    : '';
}

function onDay(e, key) {
  if (e.allDay) {
    return e.start <= key && key < e.end;
  }

  const s = new Date(e.start);
  const en = new Date(e.end);
  const k0 = new Date(`${key}T00:00:00`);
  const k1 = addDays(k0, 1);

  return s < k1 && en > k0;
}

const colorVars = (p) =>
  `--c:${p.color};--c-rgb:${p.rgb};--c-ink:${p.ink}`;

function person(id) {
  return S.people.find((p) => p.id === id)
    || S.people.find((p) => p.id === S.family)
    || S.people[0];
}

// ============================================================
// CLOCK
// ============================================================

function renderClock() {
  const now = new Date();

  const countdowns = (S.countdowns || []).map((c) => {
    const target = new Date(`${c.date}T00:00:00`);
    const today = new Date(`${dayKey(now)}T00:00:00`);
    const days = Math.round((target - today) / 86400000);

    const when = days === 0
      ? 'is today!'
      : days === 1
        ? 'tomorrow'
        : `in ${days} days`;

    return `<span class="countdown">
      ${esc(c.emoji)} ${esc(c.label)} ${when}
    </span>`;
  });

  const birthdays = (S.birthdays || [])
    .filter((b) => b.in > 0)
    .slice(0, 3)
    .map((b) =>
      `<span class="countdown">🎂 ${esc(b.name)}
      ${b.in === 1 ? 'tomorrow' : `in ${b.in} days`}</span>`
    );

  const details = countdowns.concat(birthdays).join(' · ');

  return `
    <div class="clock top">
      <div class="clock-time num">
        ${clk(now)}<sup>${ampm(now)}</sup>
      </div>

      <div>
        <div class="clock-date">
          <b>${DOW[now.getDay()]}</b>
          <span class="serif">
            ${MON[now.getMonth()]} ${now.getDate()}
          </span>
        </div>
        ${details}
      </div>
    </div>
  `;
}

// ============================================================
// WEATHER
// ============================================================

function renderWeather() {
  const w = S.weather;

  if (!w) {
    return `
      <div class="wx top">
        <div class="wx-advice">
          Weather is taking a nap.
        </div>
      </div>
    `;
  }

  return `
    <div class="wx top">
      <div class="wx-now">
        ${ICONS[w.now.icon] || ''}
        <span class="wx-temp num">${w.now.t}°</span>
      </div>

      <div class="wx-meta">
        <b>${esc(w.now.text)}</b>
        <span>
          H ${w.hi}° · L ${w.lo}° · feels ${w.now.feels}°
        </span>
      </div>

      <div class="wx-advice">${esc(w.advice)}</div>

      <div class="wx-hours">
        ${(w.hours || []).map((h) => `
          <div class="wx-hour">
            <span class="lbl">${esc(h.label)}</span>
            ${ICONS[h.icon] || ''}
            <span class="num">${h.t}°</span>
            <span class="pop">
              ${h.pop >= 30 ? `${h.pop}%` : ''}
            </span>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

// ============================================================
// POKEMON GO
// Replaces Joke of the Day
// ============================================================

function renderPokemon() {
  const pokemon = S.pokemon || {};

  const mad = Number.isSafeInteger(Number(pokemon.mad))
    ? Math.max(0, Number(pokemon.mad))
    : 0;

  const kev = Number.isSafeInteger(Number(pokemon.kev))
    ? Math.max(0, Number(pokemon.kev))
    : 0;

  const fmt = (n) => n.toLocaleString('en-US');

  return `
    <div class="pokemon-card">
      <div class="label pokemon-heading">Pokémon GO</div>

      <div class="pokemon-player pokemon-mad">
        <div class="pokemon-name">Mad Pokémon Caught</div>
        <div class="pokemon-number num">${fmt(mad)}</div>
      </div>

      <div class="pokemon-player pokemon-kev">
        <div class="pokemon-name">Kev Pokémon Caught</div>
        <div class="pokemon-number num">${fmt(kev)}</div>
      </div>
    </div>
  `;
}

// ============================================================
// NEXT EVENT
// ============================================================

function renderNext() {
  const now = new Date();

  const timed = (S.events || [])
    .filter((e) => !e.allDay)
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  const current = timed.find((e) =>
    new Date(e.start) <= now &&
    new Date(e.end) > now &&
    dayKey(new Date(e.start)) === dayKey(now)
  );

  const next = timed.find((e) =>
    new Date(e.start) > now &&
    dayKey(new Date(e.start)) === dayKey(now)
  );

  if (!next) {
    const tomorrow = timed.find((e) =>
      dayKey(new Date(e.start)) === dayKey(addDays(now, 1))
    );

    return `
      <div class="next next--calm">
        <div>
          <div class="label">
            ${current ? 'Now · Mad & Kev' : 'The rest of today'}
          </div>

          <div class="next-title">
            ${current ? esc(current.title) : 'Nothing else scheduled.'}
          </div>

          <div class="next-sub">
            ${tomorrow
              ? `Tomorrow starts with ${esc(tomorrow.title)}
                 at ${hm(new Date(tomorrow.start))}
                 ${ampm(new Date(tomorrow.start))}`
              : 'Enjoy the quiet.'}
          </div>
        </div>
      </div>
    `;
  }

  const p = person(next.lane);
  const mins = Math.round((new Date(next.start) - now) / MIN);

  const count = mins < 90
    ? `<b class="num">${mins}</b><span>min</span>`
    : `<b class="num">${hm(new Date(next.start))}</b>
       <span>${ampm(new Date(next.start))}</span>`;

  return `
    <button class="next"
      style="${colorVars(p)}"
      data-ev="${esc(next.id)}">

      <div style="min-width:0;text-align:left">
        <div class="label">Next up · Mad & Kev</div>
        <div class="next-title">${esc(next.title)}</div>
        <div class="next-sub">
          ${timeRange(next)}
          ${next.loc ? ` · ${esc(next.loc)}` : ''}
        </div>
      </div>

      <div class="next-count">${count}</div>
    </button>
  `;
}

// ============================================================
// REMINDERS
// ============================================================

function isTodayDispatch(d) {
  if (!d) return false;

  const t = new Date(d.created_at);
  const now = new Date();

  return dayKey(t) === dayKey(now) && t.getHours() >= 4;
}

const md = (text) =>
  esc(text).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

function renderDispatch() {
  const d = S.notes?.digest;

  if (!d) return renderNext();

  const lines = String(d.body || '')
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);

  const paragraphs = [];
  const todos = [];

  for (const line of lines) {
    if (/^#/.test(line) || /:$/.test(line)) continue;

    const bullet = line.match(/^[-*•]\s+(?:\[[ x]\]\s*)?(.*)/i);

    if (bullet) todos.push(bullet[1]);
    else paragraphs.push(line);
  }

  return `
    <div class="dispatch">
      <div class="d-head">
        <div class="d-title">${md(d.title || 'Today')}</div>
      </div>

      <div class="d-body">
        ${paragraphs.length ? `
          <div class="d-text">
            ${paragraphs.map((p) => `<p>${md(p)}</p>`).join('')}
          </div>
        ` : ''}

        ${todos.length ? `
          <ul class="d-todos">
            ${todos.slice(0, 6)
              .map((t) => `<li>${md(t)}</li>`)
              .join('')}
          </ul>
        ` : ''}
      </div>
    </div>
  `;
}

function renderNextRow() {
  const reminders = S.notes?.reminders || [];

  const lead = isTodayDispatch(S.notes?.digest)
    ? renderDispatch()
    : renderNext();

  if (!reminders.length) return lead;

  const r = reminders[remIdx % reminders.length];

  return `
    <div class="next-row">
      ${lead}

      <div class="remind ${r.urgent ? 'urgent' : ''}">
        <div class="remind-head">
          <span>🔔 ${r.urgent ? 'Important' : 'Reminder'}</span>

          ${reminders.length > 1
            ? `<button class="remind-more" data-rem-next>
                 ${(remIdx % reminders.length) + 1}
                 of ${reminders.length} ›
               </button>`
            : ''}
        </div>

        <div class="remind-title">
          ${esc(r.title || r.body)}
        </div>

        ${r.title && r.body
          ? `<div class="remind-body">${esc(r.body)}</div>`
          : ''}

        <button class="remind-x"
          data-rem-dismiss="${r.id}"
          aria-label="Dismiss">✕</button>
      </div>
    </div>
  `;
}

// ============================================================
// SHARED MAD & KEV CALENDAR
// ============================================================

function todayColumn(p, events, now) {
  const remaining = events.filter((e) =>
    e.allDay || new Date(e.end) > now
  );

  const rows = [];

  for (const e of remaining.filter((e) => e.allDay)) {
    rows.push(`
      <button class="c-row c-all"
        style="${colorVars(p)}"
        data-ev="${esc(e.id)}">
        ${esc(e.title)}${thru(e)}
      </button>
    `);
  }

  const timed = remaining
    .filter((e) => !e.allDay)
    .sort((a, b) => new Date(a.start) - new Date(b.start));

  const limit = Math.max(1, 5 - Math.min(2, rows.length));

  for (const e of timed.slice(0, limit)) {
    const start = new Date(e.start);
    const live = start <= now;

    rows.push(`
      <button
        class="c-row ${live ? 'c-now' : ''}"
        style="${colorVars(p)}"
        data-ev="${esc(e.id)}">

        <span class="c-time">
          ${live ? 'Now' : `${hm(start)} ${ampm(start)}`}
        </span>

        <span class="c-title">${esc(e.title)}</span>
      </button>
    `);
  }

  if (timed.length > limit) {
    rows.push(`
      <button class="c-more" data-go="week">
        +${timed.length - limit} more
      </button>
    `);
  }

  const empty = events.length
    ? 'Done for the day.'
    : 'Free day.';

  return `
    <div class="c-col" style="${colorVars(p)}">
      <div class="c-head">
        <div class="avatar">${esc(p.name[0])}</div>
        <div class="c-name">${esc(p.name)}</div>
      </div>

      ${rows.join('') || `<div class="c-empty">${empty}</div>`}
    </div>
  `;
}

function renderLanes() {
  const now = new Date();
  const key = dayKey(now);

  // The family lane is our one shared calendar.
  const shared = S.people.find((p) => p.id === S.family)
    || S.people[0];

  const today = (S.events || []).filter((e) => onDay(e, key));

  return `
    <div class="glance" style="--cols:1">
      <div class="g-head">
        <div class="label">Today</div>
        <button class="g-week" data-go="week">
          See the week ›
        </button>
      </div>

      <div class="c-cols">
        ${todayColumn(shared, today, now)}
      </div>
    </div>
  `;
}

// ============================================================
// SHOPPING AND TO-DO LISTS
// ============================================================

function renderList(list, title) {
  const items = (S.items || []).filter((i) => i.list === list);

  const open = items.filter((i) => !i.done).length;
  const done = items.length - open;

  return `
    <div class="card card--${list}">
      <div class="card-head">
        <div class="label">
          ${title}
          <span class="count">${open || ''}</span>
        </div>

        <div class="card-acts">
          ${done ? `
            <button class="clear-btn" data-clear="${list}">
              Clear ${done} ✓
            </button>
          ` : ''}

          <button class="add-btn"
            data-add="${list}"
            aria-label="Add">
            ${ICONS.plus}
          </button>
        </div>
      </div>

      <div class="items ${list === 'shopping' ? 'items--two' : ''}">
        ${items.map((i) => `
          <button class="item ${i.done ? 'done' : ''}"
            data-item="${i.id}">
            <span class="check">${ICONS.check}</span>
            <span class="item-t">${esc(i.text)}</span>
          </button>
        `).join('') || `
          <div class="empty">
            ${list === 'shopping'
              ? 'Nothing to buy.'
              : 'All done. Nice.'}
          </div>
        `}
      </div>
    </div>
  `;
}

// ============================================================
// TODAY SCREEN
// ============================================================

function renderToday() {
  $('#view-today').innerHTML = `
    <div class="today">
      ${renderClock()}
      ${renderWeather()}
      ${renderPokemon()}

      <div class="main">
        ${renderNextRow()}
        ${renderLanes()}
      </div>

      <div class="side">
        ${renderList('shopping', 'Shopping')}
        ${renderList('todo', 'To-do')}
      </div>
    </div>
  `;
}

// ============================================================
// WEEK VIEW
// ============================================================

function evHtml(e, now) {
  const p = person(e.lane);

  if (e.allDay) {
    return `
      <button class="ev ev--all"
        style="${colorVars(p)}"
        data-ev="${esc(e.id)}">
        <div class="ev-title">
          ${esc(e.title)}${thru(e)}
        </div>
      </button>
    `;
  }

  const start = new Date(e.start);
  const end = new Date(e.end);

  const cls = [
    'ev',
    e.kind === 'work' && 'ev--work',
    end <= now && 'ev--past',
    start <= now && end > now && 'ev--now'
  ].filter(Boolean).join(' ');

  return `
    <button class="${cls}"
      style="${colorVars(p)}"
      data-ev="${esc(e.id)}">
      <div class="ev-time num">${timeRange(e)}</div>
      <div class="ev-title">${esc(e.title)}</div>
    </button>
  `;
}

function renderWeek() {
  const now = new Date();

  const days = Array.from(
    { length: 7 },
    (_, i) => addDays(now, i)
  );

  $('#view-week').innerHTML = `
    <div class="week">
      ${days.map((d, i) => {
        const key = dayKey(d);

        const wx = S.weather?.days?.find(
          (x) => x.date === key
        );

        const events = (S.events || [])
          .filter((e) => onDay(e, key))
          .sort((a, b) =>
            (Number(b.allDay) - Number(a.allDay)) ||
            (a.start < b.start ? -1 : 1)
          );

        return `
          <div class="day ${i === 0 ? 'is-today' : ''}">
            <div class="day-head">
              <div>
                <b>${i === 0 ? 'Today' : DOW[d.getDay()].slice(0, 3)}</b>
                <span class="serif">${d.getDate()}</span>
              </div>

              ${wx ? `
                <div class="day-wx">
                  ${ICONS[wx.icon] || ''}
                  <b class="num">${wx.hi}°</b>
                  <span class="num">${wx.lo}°</span>
                </div>
              ` : ''}
            </div>

            <div class="day-list">
              ${events.slice(0, 11)
                .map((e) => evHtml(e, i === 0 ? now : new Date(0)))
                .join('') || `
                  <div class="lane-empty">Open day.</div>
                `}

              ${events.length > 11 ? `
                <div class="lane-more">
                  +${events.length - 11} more
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

// ============================================================
// PHOTOS
// ============================================================

const isPortrait = (p) => p.h > p.w * 1.05;

const pick = (list) =>
  list[Math.floor(Math.random() * list.length)];

const loadImg = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

function dealFirst(photos) {
  if (!deck.length) {
    if (shown.size >= photos.length * 0.9) shown.clear();

    deck = photos
      .filter((p) => !shown.has(p.url))
      .flatMap((p) => isPortrait(p) ? [p] : [p, p]);

    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }

  let photo;

  do {
    photo = deck.pop();
  } while (photo && shown.has(photo.url) && deck.length);

  return photo || pick(photos);
}

function partnerFor(first, photos) {
  const candidates = photos.filter(
    (p) => isPortrait(p) &&
      p !== first &&
      !shown.has(p.url)
  );

  if (!candidates.length) return null;

  if (!first.taken) return pick(candidates);

  return candidates.reduce((best, p) => {
    const a = Math.abs((p.taken || 0) - first.taken);
    const b = Math.abs((best.taken || 0) - first.taken);
    return a < b ? p : best;
  });
}

async function showNextPhoto() {
  const el = $('#view-photos');
  const photos = S?.photos || [];

  if (!photos.length) {
    el.innerHTML = `
      <div class="photo-empty">
        Add photos to your shared Google Photos album
        and they'll show up here.
      </div>
    `;
    return;
  }

  const first = dealFirst(photos);
  photoIdx = photos.indexOf(first);

  const partner = isPortrait(first)
    ? partnerFor(first, photos)
    : null;

  const shots = partner
    ? [first, partner]
    : [first];

  shots.forEach((p) => shown.add(p.url));

  const size = shots.length === 2
    ? '=w960-h1080'
    : '=w1920-h1080';

  try {
    await Promise.all(
      shots.map((p) => loadImg(p.url + size))
    );
  } catch {
    return;
  }

  const div = document.createElement('div');

  div.className = `photo ${
    shots.length === 2
      ? 'pair'
      : !isPortrait(first)
        ? 'fill'
        : ''
  }`;

  div.innerHTML = shots.length === 2
    ? shots.map((p) =>
        `<img src="${p.url}${size}" alt="">`
      ).join('')
    : `
      <div class="bg"
        style="background-image:url('${first.url}${size}')">
      </div>
      <img src="${first.url}${size}" alt="">
    `;

  el.querySelector('.photo-empty')?.remove();
  el.prepend(div);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => div.classList.add('is-on'))
  );

  const old = [...el.querySelectorAll('.photo')].slice(1);

  setTimeout(() => {
    old.forEach((o) => o.remove());
  }, 1800);

  renderPhotoHud(first);
}

function renderPhotoHud(p) {
  const el = $('#view-photos');

  el.querySelector('.photo-hud')?.remove();

  const now = new Date();

  const next = (S.events || []).find((e) =>
    !e.allDay &&
    new Date(e.start) > now &&
    dayKey(new Date(e.start)) === dayKey(now)
  );

  let when = '';

  if (p?.taken) {
    const t = new Date(p.taken);
    when = `${MON[t.getMonth()]} ${t.getFullYear()}`;
  }

  const hud = document.createElement('div');

  hud.className = 'photo-hud';

  hud.innerHTML = `
    <div>
      <div class="t num">${clk(now)}</div>
      <div class="serif">
        ${next
          ? `Next: ${esc(next.title)} at ${hm(new Date(next.start))}`
          : `${DOW[now.getDay()]}, ${MON[now.getMonth()]} ${now.getDate()}`}
      </div>
    </div>

    <div class="r">
      ${S.weather ? `
        <b class="num">${S.weather.now.t}°</b>
        ${esc(S.weather.now.text)}
      ` : ''}

      ${when ? `
        <div style="opacity:.75;font-size:22px;margin-top:8px">
          ${when}
        </div>
      ` : ''}
    </div>
  `;

  el.append(hud);
}

// ============================================================
// NIGHT MODE
// ============================================================

function isNight() {
  const now = new Date();
  const h = now.getHours() + now.getMinutes() / 60;

  return h >= NIGHT.from || h < NIGHT.to;
}

function renderNight() {
  const el = $('#night');

  const active = isNight() && Date.now() > nightPeek;

  el.classList.toggle('is-on', active);

  if (!active) return;

  const now = new Date();

  const tomorrow = dayKey(
    now.getHours() < 12 ? now : addDays(now, 1)
  );

  const first = (S?.events || []).find((e) =>
    !e.allDay &&
    dayKey(new Date(e.start)) === tomorrow &&
    new Date(e.start) > now
  );

  el.innerHTML = `
    <div class="t num">${clk(now)}</div>

    <div class="serif">
      ${first
        ? `First up: ${esc(first.title)}
           at ${hm(new Date(first.start))}
           ${ampm(new Date(first.start))}`
        : `Goodnight, ${esc(S?.household || 'everyone')}.`}
    </div>
  `;
}

// ============================================================
// NAVIGATION
// ============================================================

function go(v) {
  view = v;

  document.querySelectorAll('.view').forEach((el) => {
    el.classList.toggle('is-on', el.id === `view-${v}`);
  });

  document.querySelectorAll('.rail-btn[data-go]').forEach((b) => {
    b.classList.toggle('is-on', b.dataset.go === v);
  });

  clearInterval(photoTimer);

  if (v === 'photos') {
    showNextPhoto();
    photoTimer = setInterval(showNextPhoto, 15000);
  }

  render();
}

function render() {
  if (!S) return;

  if (view === 'today') renderToday();
  if (view === 'week') renderWeek();

  if (view === 'photos' && (S.photos || []).length) {
    renderPhotoHud(S.photos[photoIdx]);
  }

  renderNight();
}

function toast(message) {
  const el = $('#toast');

  el.textContent = message;
  el.classList.add('is-on');

  clearTimeout(toast.timer);

  toast.timer = setTimeout(() => {
    el.classList.remove('is-on');
  }, 2600);
}

// ============================================================
// EDITING SHEETS
// ============================================================

function closeSheet() {
  $('#sheet').classList.remove('is-on');
  $('#sheet').innerHTML = '';
}

function openAdd(list) {
  const sheet = $('#sheet');

  const usuals = list === 'shopping'
    ? S.usuals || []
    : S.chores || [];

  sheet.innerHTML = `
    <div class="sheet-card">
      <h2>
        ${list === 'shopping'
          ? 'Add to shopping'
          : 'Add a to-do'}
      </h2>

      <form class="sheet-row">
        <input id="addText"
          autocomplete="off"
          placeholder="Enter an item">

        <button class="btn">Add</button>

        <button type="button"
          class="btn btn--ghost"
          data-close>Done</button>
      </form>

      <div class="label" style="margin-bottom:12px">
        Quick add
      </div>

      <div class="chips">
        ${usuals.map((u) => `
          <button class="chip" data-chip="${esc(u)}">
            ${esc(u)}
          </button>
        `).join('')}
      </div>
    </div>
  `;

  sheet.classList.add('is-on');

  const add = async (text) => {
    const result = await api('items', {
      method: 'POST',
      body: { list, text }
    });

    S.items = result.items;
    render();
  };

  sheet.querySelector('form').onsubmit = async (ev) => {
    ev.preventDefault();

    const input = $('#addText');
    const text = input.value.trim();

    if (!text) return;

    try {
      await add(text);
      toast(`Added ${text}`);
      input.value = '';
    } catch {
      toast('Could not add item');
    }
  };

  sheet.querySelectorAll('[data-chip]').forEach((b) => {
    b.onclick = async () => {
      try {
        await add(b.dataset.chip);
        b.classList.add('added');
      } catch {
        toast('Could not add item');
      }
    };
  });

  sheet.querySelector('[data-close]').onclick = closeSheet;

  sheet.onclick = (ev) => {
    if (ev.target === sheet) closeSheet();
  };
}

function openEvent(id) {
  const e = (S.events || []).find((x) => x.id === id);
  if (!e) return;

  const p = person(e.lane);
  const start = new Date(e.start);

  const when = e.allDay
    ? `All day${thru(e)}`
    : `${DOW[start.getDay()]} · ${timeRange(e)}`;

  const sheet = $('#sheet');

  sheet.innerHTML = `
    <div class="sheet-card sheet-ev"
      style="${colorVars(p)};border-top:10px solid var(--c)">

      <div class="label">${esc(p.name)}</div>
      <h2>${esc(e.title)}</h2>

      <div class="meta">
        ${when}
        ${e.loc ? `<br>${esc(e.loc)}` : ''}
      </div>

      <div class="label" style="margin:26px 0 12px">
        Show in
      </div>

      <div class="chips lane-pick">
        ${S.people.map((x) => `
          <button class="chip ${x.id === e.lane ? 'on' : ''}"
            style="${colorVars(x)}"
            data-lane="${x.id}">
            ${esc(x.name)}
          </button>
        `).join('')}

        <button class="chip chip--auto" data-lane="auto">
          Auto
        </button>
      </div>
    </div>
  `;

  sheet.classList.add('is-on');

  sheet.onclick = async (ev) => {
    const b = ev.target.closest('[data-lane]');

    if (!b) {
      if (ev.target === sheet) closeSheet();
      return;
    }

    try {
      S = await api('lane', {
        method: 'POST',
        body: {
          uid: e.uid,
          lane: b.dataset.lane,
          title: e.title
        }
      });

      toast('Calendar updated');
    } catch {
      toast('Could not save that');
    }

    closeSheet();
    render();
  };
}

// ============================================================
// USER INTERACTIONS
// ============================================================

document.addEventListener('pointerdown', () => {
  lastTouch = Date.now();

  if (S && Date.now() - lastState > 3 * MIN) {
    loadState();
  }

  if ($('#night').classList.contains('is-on')) {
    nightPeek = Date.now() + 2 * MIN;
    renderNight();
  }
}, true);

document.addEventListener('click', async (ev) => {
  const t = ev.target.closest('button');
  if (!t) return;

  if (t.dataset.go) {
    go(t.dataset.go);
    return;
  }

  if (t.dataset.remNext !== undefined) {
    remIdx++;
    renderToday();
    return;
  }

  if (t.dataset.remDismiss) {
    const id = Number(t.dataset.remDismiss);

    S.notes.reminders = S.notes.reminders.filter(
      (r) => Number(r.id) !== id
    );

    renderToday();

    try {
      S.notes = (
        await api('notes/dismiss', {
          method: 'POST',
          body: { id }
        })
      ).notes;
    } catch {
      toast('Could not dismiss reminder');
    }

    return;
  }

  if (t.dataset.add) {
    openAdd(t.dataset.add);
    return;
  }

  if (t.dataset.ev) {
    openEvent(t.dataset.ev);
    return;
  }

  if (t.dataset.item) {
    const item = S.items.find(
      (i) => i.id === t.dataset.item
    );

    if (!item) return;

    item.done = !item.done;
    t.classList.toggle('done', item.done);

    try {
      S.items = (
        await api('items/toggle', {
          method: 'POST',
          body: { id: item.id }
        })
      ).items;
    } catch {
      toast('Could not save item');
    }

    if (view === 'today') renderToday();
    return;
  }

  if (t.dataset.clear) {
    const list = t.dataset.clear;

    try {
      S.items = (
        await api('items/clear', {
          method: 'POST',
          body: { list }
        })
      ).items;

      toast('Completed items cleared');
      renderToday();
    } catch {
      toast('Could not clear items');
    }

    return;
  }

  if (t.id === 'sync') {
    t.classList.add('spin');

    try {
      S = await api('refresh', {
        method: 'POST'
      });

      render();
      toast('Up to date');
    } catch {
      toast('Could not refresh');
    }

    t.classList.remove('spin');
  }
});

$('#view-photos').addEventListener('click', () => go('today'));

// ============================================================
// DATA LOADING
// ============================================================

async function loadState() {
  lastState = Date.now();

  try {
    const next = await api('state');

    if (
      S &&
      S.version !== next.version &&
      next.version !== 'dev'
    ) {
      location.replace(
        `/?v=${encodeURIComponent(next.version.slice(-8))}`
      );
      return;
    }

    S = next;

    if (S.household) {
      document.title = `Superscreen · ${S.household}`;
    }

    const tag = $('#build');

    if (tag) {
      tag.textContent = String(S.version).slice(-5);
    }

    render();
  } catch (err) {
    console.error(err);

    if (err.status === 401) {
      $('#setup').hidden = false;
    }
  }
}

async function checkVersion() {
  try {
    const { version } = await api('version');

    if (
      S &&
      version !== S.version &&
      version !== 'dev'
    ) {
      location.replace(
        `/?v=${encodeURIComponent(version.slice(-8))}`
      );
    }
  } catch {
    // Retry on the next check.
  }
}

async function loadItems() {
  if (!S || $('#sheet').classList.contains('is-on')) {
    return;
  }

  try {
    const { items } = await api('items');

    if (JSON.stringify(items) !== JSON.stringify(S.items)) {
      S.items = items;

      if (view === 'today') {
        renderToday();
      }
    }
  } catch {
    // Keep the existing list until the next refresh.
  }
}

// ============================================================
// PERIODIC REFRESH
// ============================================================

function tick() {
  const idle = Date.now() - lastTouch;

  if (
    view === 'today' &&
    idle > IDLE_TO_PHOTOS &&
    (S?.photos || []).length &&
    !isNight()
  ) {
    go('photos');
  } else if (
    view === 'week' &&
    idle > IDLE_TO_TODAY
  ) {
    go('today');
  } else if (
    $('#sheet').classList.contains('is-on') &&
    idle > IDLE_TO_TODAY
  ) {
    closeSheet();
  } else {
    render();
  }
}

// ============================================================
// START DASHBOARD
// ============================================================

if (!token()) {
  $('#setup').hidden = false;
} else {
  await loadState();

  window.FRAME_READY = true;

  // Full refresh: 15 minutes during the day,
  // hourly during night mode.
  setInterval(() => {
    const interval = (isNight() ? 60 : 15) * MIN;

    if (Date.now() - lastState > interval) {
      loadState();
    }
  }, MIN);

  // Todoist-backed lists refresh separately.
  setInterval(() => {
    if (!isNight() && S?.listsLive) {
      loadItems();
    }
  }, 30000);

  // Check for new Vercel deployments.
  setInterval(checkVersion, 2 * MIN);

  // Update clock, display and idle behavior.
  setInterval(tick, 20000);
}
