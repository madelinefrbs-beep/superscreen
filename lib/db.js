import { neon } from '@neondatabase/serverless';

// Every table is prefixed frame_ so it is safe to share
// the Neon database with other projects.
export const sql = neon(process.env.DATABASE_URL);

export const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS frame_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    list text NOT NULL CHECK (list IN ('shopping', 'todo')),
    text text NOT NULL,
    done boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    done_at timestamptz
  )`,

  `CREATE TABLE IF NOT EXISTS frame_lanes (
    uid text PRIMARY KEY,
    lane text NOT NULL,
    title text,
    updated timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS frame_notes (
    id bigserial PRIMARY KEY,
    kind text NOT NULL,
    title text,
    body text,
    who text,
    urgent boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    expires_at timestamptz NOT NULL,
    dismissed_at timestamptz
  )`,

  `CREATE TABLE IF NOT EXISTS frame_birthdays (
    id bigserial PRIMARY KEY,
    name text NOT NULL UNIQUE,
    month smallint NOT NULL,
    day smallint NOT NULL,
    year smallint,
    who text NOT NULL DEFAULT 'family',
    note text,
    source text
  )`,

  `CREATE TABLE IF NOT EXISTS frame_cache (
    key text PRIMARY KEY,
    data jsonb NOT NULL,
    updated timestamptz NOT NULL DEFAULT now()
  )`,

  // Pokémon GO catch tracker
  // Stores Mad's and Kev's individual lifetime catch totals.
  `CREATE TABLE IF NOT EXISTS frame_pokemon (
    person text PRIMARY KEY CHECK (person IN ('mad', 'kev')),
    caught bigint NOT NULL DEFAULT 0 CHECK (caught >= 0),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
];

// Create missing tables automatically.
// Existing tables and their data are preserved.
let ready;

export const ensureSchema = () =>
  (ready ||= (async () => {
    for (const q of SCHEMA) {
      await sql.query(q);
    }
  })().catch((e) => {
    ready = null;
    throw e;
  }));


// ============================================================
// CACHE HELPERS
// ============================================================

export async function cacheGet(key) {
  const rows = await sql`
    SELECT data, updated
    FROM frame_cache
    WHERE key = ${key}
  `;

  return rows[0]
    ? {
        data: rows[0].data,
        updated: new Date(rows[0].updated)
      }
    : null;
}

export async function cacheSet(key, data) {
  await sql`
    INSERT INTO frame_cache (key, data, updated)
    VALUES (${key}, ${JSON.stringify(data)}, now())
    ON CONFLICT (key)
    DO UPDATE SET
      data = EXCLUDED.data,
      updated = now()
  `;
}

// Return cached data if it is still fresh.
// Otherwise refresh it, retaining the last good value on error.
export async function cached(key, maxAgeMs, load) {
  const hit = await cacheGet(key);

  if (
    hit &&
    Date.now() - hit.updated.getTime() < maxAgeMs
  ) {
    return hit.data;
  }

  try {
    const data = await load(hit?.data);
    await cacheSet(key, data);
    return data;
  } catch (err) {
    console.error(`refresh ${key} failed:`, err.message);

    if (hit) return hit.data;

    throw err;
  }
}


// ============================================================
// POKÉMON GO CATCH TRACKER
// ============================================================

// Read Mad's and Kev's catch totals.
export async function getPokemonTotals() {
  await ensureSchema();

  const rows = await sql`
    SELECT person, caught
    FROM frame_pokemon
  `;

  const totals = {
    mad: 0,
    kev: 0
  };

  for (const row of rows) {
    if (row.person === 'mad' || row.person === 'kev') {
      totals[row.person] = Number(row.caught);
    }
  }

  return totals;
}

// Save an updated catch total for one person.
export async function savePokemonTotal(person, caught) {
  await ensureSchema();

  if (!['mad', 'kev'].includes(person)) {
    throw new Error('Invalid Pokémon trainer');
  }

  if (
    !Number.isSafeInteger(caught) ||
    caught < 0
  ) {
    throw new Error('Invalid Pokémon catch total');
  }

  await sql`
    INSERT INTO frame_pokemon (
      person,
      caught,
      updated_at
    )
    VALUES (
      ${person},
      ${caught},
      now()
    )
    ON CONFLICT (person)
    DO UPDATE SET
      caught = EXCLUDED.caught,
      updated_at = now()
  `;

  return getPokemonTotals();
}
