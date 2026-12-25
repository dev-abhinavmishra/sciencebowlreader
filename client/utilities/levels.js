// Science Bowl levels are school divisions, not difficulty tiers.
// Canonical values keep the old 1/5/10 slots so saved filters and API
// parameters keep working: Middle School = 1, High School = 5, College = 10.
// "College" is only shown when the data contains college packets.

const LEVELS = [
  { value: 5, key: 'high-school', label: 'High School', short: 'HS', difficulties: [4, 5, 6] },
  { value: 1, key: 'middle-school', label: 'Middle School', short: 'MS', difficulties: [1, 2, 3] },
  { value: 10, key: 'college', label: 'College', short: 'College', difficulties: [7, 8, 9, 10] }
];

const LEVEL_ORDER = { 5: 0, 1: 1, 10: 2 };

// Old level names and stored difficulty words still map onto the new levels.
const LEGACY_LEVELS = {
  novice: 'middle-school',
  intermediate: 'high-school',
  advanced: 'college',
  elite: 'college'
};

function normalizeText (value) {
  return String(value ?? '').trim().toLowerCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ');
}

function findLevel (value) {
  if (typeof value === 'number' || (typeof value === 'string' && /^\d+$/.test(value.trim()))) {
    const n = Number(value);
    if (!Number.isFinite(n)) return null;
    return n <= 3 ? LEVELS[1] : n <= 6 ? LEVELS[0] : LEVELS[2];
  }
  const text = normalizeText(value);
  if (!text) return null;
  const key = LEGACY_LEVELS[text] || text;
  return LEVELS.find(level => level.key === key || level.label.toLowerCase() === text || level.short.toLowerCase() === text) || null;
}

/** Canonical level value (5, 1 or 10) for a difficulty number or level word. */
function levelValue (value) {
  return findLevel(value)?.value ?? null;
}

function levelKey (value) {
  return findLevel(value)?.key ?? null;
}

function levelLabel (value) {
  if (value == null || value === '') return '';
  const level = findLevel(value);
  if (level) return level.label;
  return typeof value === 'string' ? value : '';
}

function levelShort (value) {
  return findLevel(value)?.short ?? '';
}

/** Map a stored difficulty onto the canonical level slot. */
function levelValueForDifficulty (difficulty) {
  return levelValue(difficulty);
}

/**
 * Read a level from a set name: an official NSB division, a set-name level
 * phrase such as "Yale High School 2026", or a legacy level word.
 */
function levelValueFromName (setName) {
  const name = String(setName ?? '').trim();
  if (!name) return null;
  const official = /^DOE National Science Bowl (High School|Middle School|College) Sample Set \d+/.exec(name);
  if (official) return levelValue(official[1]);
  if (/\bhigh\s+school\b/i.test(name)) return 5;
  if (/\bmiddle\s+school\b/i.test(name)) return 1;

  const words = name.split(/\s+/);
  const withoutYear = /^\d{4}$/.test(words[words.length - 1] ?? '') ? words.slice(0, -1) : words;
  const last = withoutYear[withoutYear.length - 1]?.toLowerCase() ?? '';
  if (Object.prototype.hasOwnProperty.call(LEGACY_LEVELS, last)) {
    return levelValue(last);
  }
  // Read "College" only in the level slot, so "College Park Academy" or
  // "College Station High School" cannot create a College level by itself.
  if (last === 'college') return 10;
  return null;
}

/** Level value for a set, preferring explicit metadata, then the name, then stored difficulty. */
function levelValueForSet (setName, meta = {}) {
  if (meta?.level != null) {
    const explicit = levelValue(meta.level);
    if (explicit) return explicit;
  }
  if (meta?.division) {
    const fromDivision = levelValue(meta.division);
    if (fromDivision) return fromDivision;
  }
  const fromName = levelValueFromName(setName);
  if (fromName) return fromName;
  if (meta?.difficulty != null) {
    const fromDifficulty = levelValueForDifficulty(meta.difficulty);
    if (fromDifficulty) return fromDifficulty;
  }
  return null;
}

/** Expand canonical level picks into stored difficulty values (1..10). */
function expandLevelDifficulties (levels) {
  if (!Array.isArray(levels)) return levels;
  const out = [];
  for (const value of levels) {
    const level = findLevel(value);
    if (!level) continue;
    for (const d of level.difficulties) {
      if (!out.includes(d)) out.push(d);
    }
  }
  return out.length ? out : undefined;
}

/**
 * Expand canonical level picks (1, 5, 10) into their stored difficulty
 * buckets, while leaving any other exact difficulty value untouched.
 */
function expandDifficultyFilter (difficulties) {
  if (!Array.isArray(difficulties)) return difficulties;
  const out = [];
  for (const raw of difficulties) {
    const d = Number(raw);
    const bucket = d === 1 ? [1, 2, 3] : d === 5 ? [4, 5, 6] : d === 10 ? [7, 8, 9, 10] : [d];
    for (const value of bucket) {
      if (Number.isFinite(value) && !out.includes(value)) out.push(value);
    }
  }
  return out.length ? out : undefined;
}

function sortLevelValues (values) {
  return [...new Set(values)].sort((a, b) => (LEVEL_ORDER[a] ?? 9) - (LEVEL_ORDER[b] ?? 9));
}

export {
  LEVELS,
  LEVEL_ORDER,
  levelValue,
  levelKey,
  levelLabel,
  levelShort,
  levelValueForDifficulty,
  levelValueFromName,
  levelValueForSet,
  expandLevelDifficulties,
  expandDifficultyFilter,
  sortLevelValues
};
