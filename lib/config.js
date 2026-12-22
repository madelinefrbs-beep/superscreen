// ============================================================
// PEPPER AND BIT'S HOUSE
// Superscreen Configuration
// ============================================================

// Household
export const HOUSEHOLD = "Pepper and Bit's House";

// Minneapolis weather
export const TZ = 'America/Chicago';

export const HOME = {
  name: 'Minneapolis',
  lat: 44.9778,
  lon: -93.2650
};

export const UNITS = 'fahrenheit';

// One shared calendar column
export const PEOPLE = [
  {
    id: 'family',
    name: 'Mad & Kev',
    color: '#2D5BFF',
    rgb: '45 91 255',
    ink: '#FFFFFF'
  }
];

export const FAMILY = 'family';
export const KID = PEOPLE.find((p) => p.kid) || null;

// Shared Google Calendar
// Private calendar URL stays in Vercel.
export const CALENDARS = [
  {
    id: 'family-calendar',
    person: 'family',
    kind: 'personal',
    env: 'CAL_FAMILY'
  }
];

// Kid rules retained for compatibility
export const KID_RULES = [
  ...(KID ? [new RegExp(`\\b${KID.name}\\b`, 'i')] : []),
  /\b(pre-?school|pre-?k|kindergarten|daycare|day care|no school|school resumes|minimum day|pajama day|field trip|assembly|parent[- ]teacher|teacher conference)\b/i,
  /\b(school|class|camp)- \b|\b(drop[- ]?off|pick[- ]?up) (at |from )?(school|camp|class)\b/i,
  /\b(play ?date|swim (lesson|class)|soccer|gymnastics|tumbling|music class|dance class|story ?time|kids? class)\b/i,
  /\b(pediatrician|pediatric|well[- ]child|kid'?s dentist)\b/i,
  /\b(b-?day|birthday) party\b/i
];

export const isKidEvent = (text) =>
  !!KID && KID_RULES.some((re) => re.test(text));

// No countdowns
export const COUNTDOWNS = [];

// Shopping list suggestions
export const USUALS = [
  'Milk',
  'Eggs',
  'Bananas',
  'Bread',
  'Berries',
  'Yogurt',
  'Cheese',
  'Apples',
  'Coffee',
  'Paper towels'
];

// Chores
export const CHORES = [
  'Laundry',
  'Dishes',
  'Take out trash',
  'Water plants',
  'Pay bills'
];

// Joke configuration retained for compatibility
export const JOKE_AUDIENCE = 'a family';
