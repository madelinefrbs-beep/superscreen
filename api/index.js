// ============================================================
// PEPPER AND BIT'S HOUSE
// Superscreen API
// Calendar, lists, reminders, birthdays and Pokemon GO
// ============================================================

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


// ============================================================
// AUTHENTICATION
// ============================================================

function inboxAuthorized(request, url) {
  const given = Buffer.from(
    (request.headers.get('authorization') || '')
      .replace(/^Bearer\s+/i, '') ||
    url.searchParams.get('k') ||
    ''
  );

  const expected = Buffer.from(
    process.env.INBOX_TOKEN || ''
  );

  return (
    expected.length > 0 &&
    given.length === expected.length &&
    timingSafeEqual(given, expected)
  );
}

function authorized(request) {
  const header =
    request.headers.get('authorization') || '';

  const given = Buffer.from(
    header.replace(/^Bearer\s+/i, '')
  );

  return [
    process.env.FRAME_TOKEN,
    process.env.CRON_SECRET
  ]
    .filter(Boolean)
    .some((secret) => {
      const expected = Buffer.from(secret);

      return (
        given.length === expected.length &&
        timingSafeEqual(given, expected)
      );
    });
}


// ============================================================
// SAFE DATA LOADING
// ============================================================

const settle = async (promise, fallback = null) => {
  try {
    return await promise;
  } catch (err) {
    console.error(err.message);
    return fallback;
  }
};


// ============================================================
// DASHBOARD STATE
// ============================================================

async function state() {
  const today = todayInTz();

  const birthdays = await settle(
    upcomingBirthdays(today),
    []
  );

  const [
    cal,
    weather,
    joke,
    items,
    photos,
    lanes,
    notes,
    pokemon
  ] = await Promise.all([

    settle(
      cached(
        'calendars',
        10 * MIN,
        loadCalendars
      ),
      {
        byCal: {},
        errors: ['calendar unavailable']
      }
    ),

    settle(
      cached(
        'weather',
        15 * MIN,
        loadWeather
      )
    ),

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

    settle(
      sql`SELECT uid, lane FROM frame_lanes`,
      []
    ),

    settle(
      activeNotes(),
      {
        digest: null,
        reminders: []
      }
    ),

    // Pokemon GO catch totals
    settle(
      getPokemonTotals(),
      {
        mad: 0,
        kev: 0
      }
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
        lanes.map((r) => [r.uid, r.lane])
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
      (c) => c.date >= today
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

    // Pokemon totals sent to the dashboard
    pokemon
  };
}


// ============================================================
// API ROUTES
// ============================================================

export default {
  async fetch(request) {

    const url = new URL(request.url);

    const path =
      url.searchParams.get('path') || '';

    if (path === 'version') {
      return json({
        version
