// Science Bowl rules, categories and question-type helpers.
//
// Rules follow the 2027 Official National Science Bowl Rules for in-person
// competition (U.S. Department of Energy), rules 3-1, 3-8, 5-2 to 5-5, 6-1 to
// 6-3:
//   - Toss-up: worth 4 points. Teams have 5 seconds to buzz after the question
//     is read. The recognised player must answer after a natural pause of up
//     to 2 seconds.
//   - Bonus: worth 10 points. The team has 20 seconds to confer and begin the
//     answer; the timekeeper calls "5 SECONDS" after 15 seconds and "TIME" at
//     20. A wrong bonus answer scores 0 and never passes to the other team.
//   - A wrong answer on a toss-up that was completely read scores 0. The other
//     team gets a fresh 5 seconds to buzz.
//   - An interrupted toss-up answers wrong (or a blurt / audible communication
//     on an interrupted question): the opposing team gets 4 points.
//   - A correct interrupted toss-up still scores 4 and earns the bonus.
//   - The "double interrupt": both teams interrupt and miss on the re-read;
//     each penalty goes to the other team (handled by applying scoreTossup
//     once for each team's attempt).
//
// The timing values are defaults only. Practice settings can change them.

export const TIMING = Object.freeze({
  LOCKOUT_SECONDS: 5,
  ANSWER_SECONDS: 2,
  BONUS_SECONDS: 20,
  BONUS_WARNING_SECONDS: 5
});

export const SCORING = Object.freeze({
  TOSS_UP: 4,
  BONUS: 10,
  INTERRUPT_PENALTY: 4
});

export const TIMING_LIMITS = Object.freeze({
  lockoutSeconds: { min: 1, max: 30, step: 1 },
  answerSeconds: { min: 1, max: 30, step: 1 },
  bonusSeconds: { min: 5, max: 120, step: 1 }
});

export const DEFAULT_TIMINGS = Object.freeze({
  lockoutSeconds: TIMING.LOCKOUT_SECONDS,
  answerSeconds: TIMING.ANSWER_SECONDS,
  bonusSeconds: TIMING.BONUS_SECONDS
});

function clampNumber (value, min, max, fallback) {
  if (value === null || value === undefined || value === '') return fallback;
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

/**
 * Practice timings from saved settings, clamped to sensible limits and
 * falling back to the official rulebook seconds.
 * @param {object} [settings]
 * @returns {{lockoutSeconds: number, answerSeconds: number, bonusSeconds: number}}
 */
export function resolveTimings (settings = {}) {
  return {
    lockoutSeconds: clampNumber(
      settings.lockoutSeconds,
      TIMING_LIMITS.lockoutSeconds.min,
      TIMING_LIMITS.lockoutSeconds.max,
      DEFAULT_TIMINGS.lockoutSeconds
    ),
    answerSeconds: clampNumber(
      settings.answerSeconds,
      TIMING_LIMITS.answerSeconds.min,
      TIMING_LIMITS.answerSeconds.max,
      DEFAULT_TIMINGS.answerSeconds
    ),
    bonusSeconds: clampNumber(
      settings.bonusSeconds,
      TIMING_LIMITS.bonusSeconds.min,
      TIMING_LIMITS.bonusSeconds.max,
      DEFAULT_TIMINGS.bonusSeconds
    )
  };
}

/** True once the "5 SECONDS" warning is due in a bonus countdown. */
export function isBonusWarningDue (remainingSeconds, bonusSeconds = TIMING.BONUS_SECONDS) {
  return Number(remainingSeconds) <= TIMING.BONUS_WARNING_SECONDS &&
    Number(remainingSeconds) > 0 &&
    Number(bonusSeconds) > TIMING.BONUS_WARNING_SECONDS;
}

/**
 * Score one toss-up attempt for the team that buzzed.
 *
 * @param {object} attempt
 * @param {boolean} attempt.correct       the team's answer was accepted
 * @param {boolean} [attempt.interrupted] the buzz came before the question was fully read
 * @param {boolean} [attempt.blurt]       answered before being recognised
 * @param {boolean} [attempt.communication] audible verbal communication on the toss-up
 * @returns {{team: number, opponent: number, eligibleForBonus: boolean, penalty: boolean, outcome: string}}
 */
export function scoreTossup ({ correct = false, interrupted = false, blurt = false, communication = false } = {}) {
  if (correct) {
    return {
      team: SCORING.TOSS_UP,
      opponent: 0,
      eligibleForBonus: true,
      penalty: false,
      outcome: interrupted ? 'interrupted-correct' : 'correct'
    };
  }

  // A blurt or audible communication loses the toss-up for that team. On a
  // question that was interrupted it is also a 4-point penalty for the other
  // team (rule 6-2); once the question is fully read it scores nothing.
  if (blurt || communication) {
    const penalty = interrupted;
    return {
      team: 0,
      opponent: penalty ? SCORING.INTERRUPT_PENALTY : 0,
      eligibleForBonus: false,
      penalty,
      outcome: penalty ? 'interrupted-blurt' : 'blurt'
    };
  }

  if (interrupted) {
    return {
      team: 0,
      opponent: SCORING.INTERRUPT_PENALTY,
      eligibleForBonus: false,
      penalty: true,
      outcome: 'interrupted-incorrect'
    };
  }

  return {
    team: 0,
    opponent: 0,
    eligibleForBonus: false,
    penalty: false,
    outcome: 'incorrect'
  };
}

/**
 * Score a bonus answer. A bonus is worth 10 points, has no penalty, and is
 * never passed to the other team.
 * @param {{correct?: boolean}} [answer]
 */
export function scoreBonus ({ correct = false } = {}) {
  return {
    team: correct ? SCORING.BONUS : 0,
    opponent: 0,
    eligibleForBonus: false,
    penalty: false,
    passesToOtherTeam: false,
    outcome: correct ? 'bonus-correct' : 'bonus-incorrect'
  };
}

// ── Categories ───────────────────────────────────────────────────────────────

// The DOE National Science Bowl subject areas, plus a general mixed set for
// questions that span areas or do not name one.
export const SCIENCE_BOWL_CATEGORIES = Object.freeze([
  'Life Science',
  'Physical Science',
  'Earth and Space Science',
  'Energy',
  'Mathematics',
  'Mixed'
]);

export const MIXED_CATEGORY = 'Mixed';

export const CATEGORY_INFO = Object.freeze({
  'Life Science': {
    short: 'Life',
    blurb: 'Biology, genetics, ecology, anatomy and physiology.',
    tone: 'life'
  },
  'Physical Science': {
    short: 'Physical',
    blurb: 'Chemistry and physics: reactions, matter, forces and waves.',
    tone: 'physical'
  },
  'Earth and Space Science': {
    short: 'Earth & Space',
    blurb: 'Geology, weather, oceans, astronomy and planetary science.',
    tone: 'earth'
  },
  Energy: {
    short: 'Energy',
    blurb: 'Energy sources, transfer, electricity and conservation.',
    tone: 'energy'
  },
  Mathematics: {
    short: 'Math',
    blurb: 'Arithmetic, algebra, geometry, number theory and computation.',
    tone: 'math'
  },
  Mixed: {
    short: 'Mixed',
    blurb: 'A general mix from every subject area.',
    tone: 'mixed'
  }
});

// Raw labels used by packets, DOE score sheets and older question banks.
const CATEGORY_ALIASES = {
  'life science': 'Life Science',
  'life sciences': 'Life Science',
  biology: 'Life Science',
  'biology / life science': 'Life Science',
  'general biology': 'Life Science',
  botany: 'Life Science',
  zoology: 'Life Science',
  genetics: 'Life Science',
  anatomy: 'Life Science',
  physiology: 'Life Science',
  ecology: 'Life Science',
  microbiology: 'Life Science',
  biochemistry: 'Life Science',
  'cell biology': 'Life Science',
  'molecular biology': 'Life Science',

  'physical science': 'Physical Science',
  'physical sciences': 'Physical Science',
  chemistry: 'Physical Science',
  physics: 'Physical Science',
  'chemistry / physics': 'Physical Science',
  'chemistry and physics': 'Physical Science',
  'organic chemistry': 'Physical Science',
  'general chemistry': 'Physical Science',
  'general physics': 'Physical Science',
  mechanics: 'Physical Science',
  thermodynamics: 'Physical Science',
  electromagnetism: 'Physical Science',
  optics: 'Physical Science',
  'quantum physics': 'Physical Science',

  'earth and space science': 'Earth and Space Science',
  'earth & space science': 'Earth and Space Science',
  'earth and space': 'Earth and Space Science',
  'earth science': 'Earth and Space Science',
  'earth sciences': 'Earth and Space Science',
  astronomy: 'Earth and Space Science',
  astrophysics: 'Earth and Space Science',
  geology: 'Earth and Space Science',
  meteorology: 'Earth and Space Science',
  oceanography: 'Earth and Space Science',
  'planetary science': 'Earth and Space Science',
  'environmental science': 'Earth and Space Science',

  energy: 'Energy',
  'energy science': 'Energy',
  'energy and environment': 'Energy',
  'renewable energy': 'Energy',
  'energy sources': 'Energy',

  mathematics: 'Mathematics',
  math: 'Mathematics',
  maths: 'Mathematics',
  'mathematics / computation': 'Mathematics',
  computation: 'Mathematics',
  'computation and mathematics': 'Mathematics',
  algebra: 'Mathematics',
  geometry: 'Mathematics',
  'number theory': 'Mathematics',
  calculus: 'Mathematics',
  'computer science': 'Mathematics',
  statistics: 'Mathematics',

  mixed: 'Mixed',
  general: 'Mixed',
  'general science': 'Mixed',
  'general knowledge': 'Mixed',
  'all science': 'Mixed',
  interdisciplinary: 'Mixed'
};

/**
 * Map a raw subject label to a Science Bowl category.
 * @param {string} label
 * @returns {string|null}
 */
export function categoryForLabel (label) {
  if (typeof label !== 'string') return null;
  const key = label.trim().toLowerCase().replace(/\s+/g, ' ');
  return CATEGORY_ALIASES[key] || null;
}

/**
 * Normalize any stored category name to a Science Bowl category. Unknown
 * names become the mixed set.
 * @param {string} category
 * @returns {string}
 */
export function normalizeCategory (category) {
  return categoryForLabel(category) || MIXED_CATEGORY;
}

// Old question-bank category names from the Certamen-era site. Kept so old
// plays and saved filters still land in a real Science Bowl area.
const LEGACY_CATEGORIES = {
  'Roman History': 'Mixed',
  Mythology: 'Mixed',
  'Latin Literature': 'Mixed',
  Language: 'Mixed',
  Culture: 'Mixed',
  History: 'Mixed',
  Literature: 'Mixed',
  Science: 'Mixed',
  Biology: 'Life Science',
  Chemistry: 'Physical Science',
  Physics: 'Physical Science',
  'Earth Science': 'Earth and Space Science',
  Astronomy: 'Earth and Space Science',
  Math: 'Mathematics',
  Engineering: 'Physical Science',
  Energy: 'Energy'
};

export function mapLegacyCategory (category) {
  if (SCIENCE_BOWL_CATEGORIES.includes(category)) return category;
  return LEGACY_CATEGORIES[category] || CATEGORY_ALIASES[String(category || '').trim().toLowerCase()] || MIXED_CATEGORY;
}

// ── Question types ───────────────────────────────────────────────────────────

export const QUESTION_TYPES = Object.freeze({
  MULTIPLE_CHOICE: 'multiple-choice',
  SHORT_ANSWER: 'short-answer',
  COMPUTATION: 'computation'
});

export const QUESTION_TYPE_LABELS = Object.freeze({
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  computation: 'Computation'
});

const CHOICE_LETTERS = ['W', 'X', 'Y', 'Z'];

function decodeBasicEntities (text) {
  return String(text ?? '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'");
}

/**
 * Pull the W/X/Y/Z choices out of a multiple-choice question. Works on HTML
 * and plain text. Returns [] when the question has no such choices.
 * @param {string} questionText
 * @returns {{letter: string, text: string}[]}
 */
export function parseMultipleChoice (questionText) {
  const text = decodeBasicEntities(String(questionText ?? '').replace(/<\/?[A-Za-z][^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return [];

  const positions = [];
  for (const letter of CHOICE_LETTERS) {
    const re = new RegExp(`\\(\\s*${letter}\\s*\\)|\\(\\s*${letter}\\.\\s*\\)|(?<![A-Za-z0-9])${letter}\\)\\s`);
    const m = re.exec(text);
    if (m) positions.push({ letter, index: m.index, end: m.index + m[0].length });
  }
  if (positions.length < 2) return [];
  positions.sort((a, b) => a.index - b.index);

  const choices = [];
  for (let i = 0; i < positions.length; i++) {
    const start = positions[i].end;
    const stop = i + 1 < positions.length ? positions[i + 1].index : text.length;
    const choice = text.slice(start, stop).replace(/^[\s.:-]+/, '').replace(/[\s,;]+$/, '').trim();
    if (choice) choices.push({ letter: positions[i].letter, text: choice });
  }
  // A set that does not start at W is not the NSB multiple-choice format.
  if (choices.length < 2 || choices[0].letter !== 'W') return [];
  // Some source PDFs print the choice letters out of order; always show W/X/Y/Z.
  return choices.sort((a, b) => CHOICE_LETTERS.indexOf(a.letter) - CHOICE_LETTERS.indexOf(b.letter));
}

/**
 * Classify a question as multiple choice, computation or short answer.
 * @param {string} questionText
 * @param {string} [category]
 * @returns {'multiple-choice'|'computation'|'short-answer'}
 */
export function detectQuestionType (questionText, category) {
  if (parseMultipleChoice(questionText).length >= 2 || /\bmultiple[\s-]?choice\b/i.test(String(questionText ?? ''))) {
    return QUESTION_TYPES.MULTIPLE_CHOICE;
  }
  const normalizedCategory = normalizeCategory(category);
  if (normalizedCategory === 'Mathematics') return QUESTION_TYPES.COMPUTATION;
  const text = decodeBasicEntities(String(questionText ?? '').replace(/<\/?[A-Za-z][^>]*>/g, ' '));
  if (/\b(?:compute|calculate|evaluate|simplify|solve for|what is the value of|approximate value)\b/i.test(text) ||
      /\bto the nearest (?:tenth|hundredth|thousandth|integer|whole number)\b/i.test(text) ||
      /(?:^|[\s(])(?:\d+\s*[+\-*/^×÷=]\s*\d+|[-−]\s*\d+(?:\.\d+)?)\s*(?:[=.]|$)/.test(text)) {
    return QUESTION_TYPES.COMPUTATION;
  }
  return QUESTION_TYPES.SHORT_ANSWER;
}

/**
 * True when a math or science question builds on an earlier question in the
 * same set ("using the value from the previous question", "from part A"), so
 * the reader should keep the previous answer in view and offer the next
 * question in the set.
 */
export function continuesFromEarlier (questionText) {
  const text = decodeBasicEntities(String(questionText ?? '').replace(/<\/?[A-Za-z][^>]*>/g, ' '));
  return /\b(?:previous|preceding|prior|last)\s+(?:question|problem|part|item|value|result|answer)\b|\b(?:your )?answer (?:to|from) (?:the )?(?:previous|last|earlier)\b|\busing (?:the|your) (?:value|answer|result) (?:from|you (?:just )?(?:found|got|calculated|computed))\b|\bfrom (?:part|question)\s+[A-Za-z0-9]+\b|\bthe (?:value|answer) (?:above|you just found|found (?:above|earlier))\b/i.test(text);
}

/** "W" / "(W)" / "Choice W" / "W." -> "W"; otherwise null. */
export function choiceLetter (value) {
  const m = String(value ?? '').trim().match(/^\(?\s*(?:choice\s+)?([WXYZ])(?:\s*[).:])?\s*$/i);
  return m ? m[1].toUpperCase() : null;
}

export { CHOICE_LETTERS };
