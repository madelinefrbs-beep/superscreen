
// Pepper and Bit's House
// Superscreen API: calendar, lists, Pokemon GO, and more.

import { timingSafeEqual } from 'node:crypto';

import {
  sql,
  cached,
  cacheGet,
  ensureSchema,
  getPokemonTotals,
  savePokemonTotal
} from '../lib/db.js';

import {
  loadCalendars,
  laneEvents,
  todayInTz
} from '../lib/calendar.js';

import { loadWeather } from '../lib/weather.js';
import { jokeOfTheDay } from '../lib/joke.js';
import { loadAlbum } from '../lib/photos.js';

import {
  postNote,
  activeNotes,
  dismissNote
} from '../lib/notes.js';

import {
  upcomingBirthdays,
  saveBirthdays,
  allBirthdays,
  deleteBirthday
} from '../lib/birthdays.js';

import {
  listItems,
  addItem,
  toggleItem,
  deleteItem,
  clearChecked,
  useTodoist
} from '../lib/lists.js';

import {
  PEOPLE,
  FAMILY,
  COUNTDOWNS,
  USUALS,
  CHORES,
  TZ,
  HOME,
  HOUSEHOLD
} from '../lib/config.js';

const MIN = 60000;

const VERSION =
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.VERCEL_DEPLOYMENT_ID ||
  'dev';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store'
    }
  });

// Authentication

function safeCompare(given, expected) {
  const a = Buffer.from(given || '');
  const b = Buffer.from(expected || '');

  return b.length > 0 &&
    a.length === b.length &&
    timingSafeEqual(a, b);
}

function inboxAuthorized(request, url) {
  const header = request.headers.get('authorization') || '';
  const given =
    header.replace(/^Bearer\s+/i, '') ||
    url.searchParams.get('k') ||
    '';

  return safeCompare(given, process.env.INBOX_TOKEN);
}

function authorized(request) {
  const header = request.headers.get('authorization') || '';
  const given = header.replace(/^Bearer\s+/i, '');

  return [
    process.env.FRAME_TOKEN,
    process.env.CRON_SECRET
  ].some(secret => safeCompare(given, secret));
}

// Safely load optional dashboard data.

async function settle(promise, fallback = null) {
  try {
    return await promise;
  } catch (err) {
    console.error(err);
    return fallback;
  }
}

// Dashboard state

async function state() {
  const today = todayInTz();

  const [
    birthdays,
    cal,
    weather,
    joke,
    items,
    photos,
    lanes,
    notes,
    pokemon
  ] = await Promise.all([
    settle(upcomingBirthdays(today), []),

    settle(
      cached('calendars', 10 * MIN, loadCalendars),
      {
        byCal: {},
        configured: 0,
        errors: ['calendar unavailable']
      }
    ),

    settle(cached('weather', 15 * MIN, loadWeather)),

    settle(jokeOfTheDay(today)),

    settle(listItems(), []),

    process.env.ALBUM_URL
      ? settle(
          cached(
            'photos',
            6 * 60 * MIN,
            () => loadAlbum(process.env.ALBUM_URL)
          ),
          []
        )
      : [],

    settle(sql`SELECT uid, lane FROM frame_lanes`, []),

    settle(
      activeNotes(),
      { digest: null, reminders: [] }
    ),

    settle(
      getPokemonTotals(),
      { mad: 0, kev: 0 }
    )
  ]);

  return {
    version: VERSION,
    today,
    tz: TZ,
    place: HOME.name,
    household: HOUSEHOLD,

    people: PEOPLE,
    family: FAMILY,

    events: laneEvents(
      cal.byCal || {},
      Object.fromEntries(
        lanes.map(row => [row.uid, row.lane])
      )
    ),

    calendars: {
      configured: cal.configured || 0,
      errors: cal.errors || []
    },

    weather,
    items,
    usuals: USUALS,
    chores: CHORES,
    listsLive: useTodoist(),

    joke: joke && {
      setup: joke.setup,
      punchline: joke.punchline,
      emoji: joke.emoji
    },

    countdowns: COUNTDOWNS.filter(
      c => c.date >= today
    ),

    photos,
    notes,

    birthdays: birthdays.map(
      ({ name, date, in: n, turns }) => ({
        name,
        date,
        in: n,
        turns
      })
    ),

    pokemon
  };
}

// API

export default {
  async fetch(request) {
    const url = new URL(request.url);
    const path = url.searchParams.get('path') || '';

    // Version endpoint
    if (path === 'version') {
      return json({ version: VERSION });
    }

    // AI inbox
    if (path === 'inbox' && request.method === 'POST') {
      if (!inboxAuthorized(request, url)) {
        return json({ error: 'unauthorized' }, 401);
      }

      try {
        await ensureSchema();

        const ct = request.headers.get('content-type') || '';

        const body = ct.includes('json')
          ? await request.json()
          : Object.fromEntries(await request.formData());

        const id = await postNote(body);

        if (!ct.includes('json')) {
          return new Response(
            '<!doctype html><meta name="viewport" content="width=device-width"><body style="font:20px system-ui;padding:40px">Posted to the screen.</body>',
            {
              headers: {
                'Content-Type': 'text/html'
              }
            }
          );
        }

        return json({ ok: true, id });
      } catch (err) {
        return json({ error: err.message }, 400);
      }
    }

    // All other endpoints require authentication.
    if (!authorized(request)) {
      return json({ error: 'unauthorized' }, 401);
    }

    try {
      if (!(path.startsWith('items') && useTodoist())) {
        await ensureSchema();
      }

      // Main dashboard
      if (path === 'state' && request.method === 'GET') {
        return json(await state());
      }

      // Pokemon GO: read totals
      if (path === 'pokemon' && request.method === 'GET') {
        return json({
          pokemon: await getPokemonTotals()
        });
      }

      // Pokemon GO: save totals
      if (path === 'pokemon' && request.method === 'POST') {
        const body = await request.json();

        const person = String(
          body.person || ''
        ).toLowerCase();

        const caught = Number(body.caught);

        if (
          !['mad', 'kev'].includes(person) ||
          body.caught === null ||
          body.caught === undefined ||
          body.caught === '' ||
          !Number.isSafeInteger(caught) ||
          caught < 0
        ) {
          return json({
            error: 'Invalid Pokemon catch total'
          }, 400);
        }

        const pokemon = await savePokemonTotal(
          person,
          caught
        );

        return json({ ok: true, pokemon });
      }

      // Shopping and to-do lists
      if (path === 'items' && request.method === 'GET') {
        return json({ items: await listItems() });
      }

      if (path === 'items' && request.method === 'POST') {
        const { list, text } = await request.json();

        const clean = String(text || '')
          .trim()
          .slice(0, 120);

        if (
          !['shopping', 'todo'].includes(list) ||
          !clean
        ) {
          return json({ error: 'bad item' }, 400);
        }

        await addItem(list, clean);

        return json({ items: await listItems() });
      }

      if (
        path === 'items/toggle' &&
        request.method === 'POST'
      ) {
        const { id } = await request.json();

        await toggleItem(String(id));

        return json({ items: await listItems() });
      }

      if (
        path === 'items/clear' &&
        request.method === 'POST'
      ) {
        const { list } = await request.json();

        if (!['shopping', 'todo'].includes(list)) {
          return json({ error: 'bad list' }, 400);
        }

        await clearChecked(list);

        return json({ items: await listItems() });
      }

      if (
        path === 'items/delete' &&
        request.method === 'POST'
      ) {
        const { id } = await request.json();

        await deleteItem(String(id));

        return json({ items: await listItems() });
      }

      // Reminders
      if (
        path === 'notes/dismiss' &&
        request.method === 'POST'
      ) {
        const { id } = await request.json();

        await dismissNote(id);

        return json({ notes: await activeNotes() });
      }

      // Calendar lanes
      if (path === 'lane' && request.method === 'POST') {
        const { uid, lane, title } = await request.json();

        if (!uid) {
          return json({ error: 'missing uid' }, 400);
        }

        if (lane === 'auto') {
          await sql`
            DELETE FROM frame_lanes
            WHERE uid = ${uid}
          `;
        } else if (PEOPLE.some(p => p.id === lane)) {
          await sql`
            INSERT INTO frame_lanes (uid, lane, title)
            VALUES (
              ${uid},
              ${lane},
              ${String(title || '').slice(0, 200)}
            )
            ON CONFLICT (uid)
            DO UPDATE SET
              lane = EXCLUDED.lane,
              updated = now()
          `;
        } else {
          return json({ error: 'bad lane' }, 400);
        }

        return json(await state());
      }

      // Birthdays
      if (
        path === 'birthdays' &&
        request.method === 'GET'
      ) {
        return json({
          birthdays: await allBirthdays()
        });
      }

      if (
        path === 'birthdays' &&
        request.method === 'POST'
      ) {
        const body = await request.json();

        if (body.delete) {
          await deleteBirthday(String(body.delete));
        }

        if (Array.isArray(body.birthdays)) {
          await saveBirthdays(body.birthdays);
        }

        return json({
          birthdays: await allBirthdays()
        });
      }

      // Refresh dashboard
      if (
        path === 'refresh' &&
        request.method === 'POST'
      ) {
        await sql`
          DELETE FROM frame_cache
          WHERE key IN ('calendars', 'weather', 'photos')
        `;

        return json(await state());
      }

      // Calendar diagnostics
      if (path === 'debug') {
        const cal = await cacheGet('calendars');

        return json({
          calendars: cal && {
            updated: cal.updated,
            errors: cal.data.errors,
            counts: Object.fromEntries(
              Object.entries(cal.data.byCal || {})
                .map(([key, value]) => [
                  key,
                  value.length
                ])
            )
          }
        });
      }

      return json({ error: 'not found' }, 404);

    } catch (err) {
      console.error(err);

      return json({
        error: err.message
      }, 500);
    }
  }
};
