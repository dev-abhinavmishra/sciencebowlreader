// Set names follow the convention "<Tournament> <Difficulty> <Year>", e.g.
// "Harvard Advanced 2015". The home page groups sets into tournament series
// and links to /db?series=<name>; the database page expands that back into the
// individual set names. Both sides — and the unified set picker — share this
// single parser so they can never drift apart.

const DIFF_LABEL = { 1: 'Novice', 5: 'Intermediate', 10: 'Advanced' };

// Built-in packets from the DOE National Science Bowl sample PDFs. They are
// labelled with their division, set number, and round in packet names.
const OFFICIAL_SAMPLE_SET = /^DOE National Science Bowl (High School|Middle School) Sample Set (\d+)$/;
const OFFICIAL_SAMPLE_YEAR = 2022;

function parseOfficialSampleSet (setName) {
  const match = OFFICIAL_SAMPLE_SET.exec(String(setName ?? '').trim());
  return match ? { division: match[1], setNumber: parseInt(match[2], 10) } : null;
}

function isOfficialSampleSetName (setName) {
  return parseOfficialSampleSet(setName) !== null;
}

function parseTournament (setName) {
  const official = parseOfficialSampleSet(setName);
  if (official) return `DOE National Science Bowl ${official.division} Sample Packets`;
  const parts = String(setName ?? '').trim().split(/\s+/);
  if (parts.length < 3) return String(setName ?? '').trim();
  return parts.slice(0, -2).join(' ');
}

function parseYear (setName) {
  if (isOfficialSampleSetName(setName)) return OFFICIAL_SAMPLE_YEAR;
  const parts = String(setName ?? '').trim().split(/\s+/);
  if (parts.length < 2) return null;
  const raw = parts[parts.length - 1];
  if (!/^\d{4}$/.test(raw)) return null;
  const y = parseInt(raw, 10);
  return Number.isFinite(y) ? y : null;
}

function parseDifficultyValue (setName) {
  if (isOfficialSampleSetName(setName)) return 5;
  const parts = String(setName ?? '').trim().split(/\s+/);
  if (parts.length < 2) return null;
  const d = parts[parts.length - 2].toLowerCase();
  if (d === 'novice') return 1;
  if (d === 'intermediate') return 5;
  if (d === 'advanced' || d === 'elite') return 10;
  return null;
}

/**
 * Reduce difficulties on the 1-10 scale to the three levels questions actually
 * have (1, 5, 10), in order. Multiplayer rooms describe levels as ranges, such
 * as [4, 5] for Intermediate.
 */
function toLevels (difficulties) {
  const levels = (difficulties || []).map(d => d <= 3 ? 1 : d <= 6 ? 5 : 10);
  return [1, 5, 10].filter(level => levels.includes(level));
}

/** Whether a set name follows "<Tournament> <Difficulty> <YYYY>". */
function isStandardSetName (setName) {
  return !isOfficialSampleSetName(setName) && parseYear(setName) !== null && parseDifficultyValue(setName) !== null;
}

/** Extract the difficulty display word for standard set names, else full name. */
function levelWord (setName) {
  const parts = String(setName ?? '').trim().split(/\s+/);
  return parts.length >= 3 && isStandardSetName(setName) ? parts[parts.length - 2] : String(setName ?? '').trim();
}

/** How long after it's added a set is promoted as new. */
const NEW_SET_DAYS = 90;

/** @param {string} addedAt - ISO date a set was added, from /api/set-list */
function isRecentlyAdded (addedAt, now = Date.now()) {
  return now - Date.parse(addedAt ?? '') < NEW_SET_DAYS * 24 * 60 * 60 * 1000;
}

/** Every set name belonging to a tournament series. */
function setsInSeries (setList, series) {
  return (setList || []).filter(name => parseTournament(name) === series);
}

export {
  isRecentlyAdded,
  isOfficialSampleSetName,
  parseOfficialSampleSet,
  DIFF_LABEL,
  parseTournament,
  parseYear,
  parseDifficultyValue,
  isStandardSetName,
  levelWord,
  setsInSeries,
  toLevels
};
