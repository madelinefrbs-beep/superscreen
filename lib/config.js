// ─────────────────────────────────────────────────────────────────────────────
// Your household. This is the one file you should need to edit.
// Secrets (calendar feed URLs, the photo album link, API keys) never go here:
// they live in environment variables (see .env.example).
// ─────────────────────────────────────────────────────────────────────────────

// Shown on the night clock ("Goodnight, …") and in the browser tab.
export const HOUSEHOLD = "Pepper and Bit's House";

// Your time zone and home location (for the weather). Find lat/lon by right-clicking a spot in Google Maps.
export const TZ = 'America/Chicago';
export const HOME = { name: 'Minneapolis', lat: 44.9778, lon: -93.2650 };
export const UNITS = 'fahrenheit'; // or 'celsius'

// One entry per person, plus a shared "family" lane. Each person gets a column on the Today screen.
// `rgb` is the same colour as `color`, written as three numbers (used for translucent tints).
// `ink` is the text colour that reads well on top of `color`.
// Set `kid: true` on a child who has no calendar of their own (see KID_RULES below).
export const PEOPLE = [
  { id: 'madeline', name: 'Madeline', color: '#2D5BFF', rgb: '45 91 255', ink: '#FFFFFF' },
  { id: 'kevin', name: 'Kevin', color: '#E4007C', rgb: '228 0 124', ink: '#FFFFFF' },
  { id: 'family', name: 'Family', color: '#111111', rgb: '17 17 17', ink: '#FFFFFF' },
];
export const FAMILY = 'family'; // the id of the shared lane above
export const KID = PEOPLE.find((p) => p.kid) || null;

// Personal Google Calendars for Madeline and Kevin.
// Calendar URLs are stored securely in Vercel environment variables.

// Shared Google Calendar for Madeline and Kevin.
// The private calendar URL is stored in Vercel.

export const PEOPLE = [
  {
    id: 'family',
    name: 'Mad & Kev',
    color: '#2D5BFF',
    rgb: '45 91 255',
    ink: '#FFFFFF'
  },
];

export const FAMILY = 'family';
export const KID = PEOPLE.find((p) => p.kid) || null;

// Kids rarely have their own calendar. A personal event moves to the kid's column when its title,
// location or notes match any of these. Add your kid's school, teams and classes.
export const KID_RULES = [
  ...(KID ? [new RegExp(`\\b${KID.name}\\b`, 'i')] : []),
  /\b(pre-?school|pre-?k|kindergarten|daycare|day care|no school|school resumes|minimum day|pajama day|field trip|assembly|parent[- ]teacher|teacher conference)\b/i,
  /\b(school|class|camp)[- ](drop[- ]?off|pick[- ]?up)\b|\b(drop[- ]?off|pick[- ]?up) (at |from )?(school|camp|class)\b/i,
  /\b(play ?date|swim (lesson|class)|soccer|gymnastics|tumbling|music class|dance class|story ?time|kids? class)\b/i,
  /\b(pediatrician|pediatric|well[- ]child|kid'?s dentist)\b/i,
  /\b(b-?day|birthday) party\b/i, // kids' parties (grown-ups' are just "birthday")
];
export const isKidEvent = (text) => !!KID && KID_RULES.some((re) => re.test(text));

// Shown under the date as "✈️ Beach trip in 12 days". Past ones drop off automatically.
export const COUNTDOWNS = [
  { label: 'Beach trip', date: '2027-07-04', emoji: '✈️' },
];

// One-tap chips when adding to the lists.
export const USUALS = ['Milk', 'Eggs', 'Bananas', 'Bread', 'Berries', 'Yogurt', 'Cheese', 'Apples', 'Coffee', 'Paper towels'];
export const CHORES = ['Laundry', 'Dishes', 'Take out trash', 'Water plants', 'Pay bills'];

// The joke of the day: who it's for, so Claude pitches it right (only used when ANTHROPIC_API_KEY is set).
export const JOKE_AUDIENCE = KID ? `${KID.name}, who is 5` : 'a family with young kids';

