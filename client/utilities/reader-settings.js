// Single source of truth for the singleplayer reader's gameplay settings.
//
// These were previously readable in three places that didn't agree: the reader
// sidebar (the only one that actually worked), the /settings page (which didn't
// list them at all), and the home card (hard-coded HTML that showed fixed
// values regardless of your real preferences).
//
// The storage keys and object shape are deliberately unchanged, so
// singleplayer/tossups.js keeps working against the same data.
import { DEFAULT_TIMINGS } from './science-bowl-rules.js';

const SETTINGS_KEY = 'singleplayer-tossup-settings';
const QUERY_KEY = 'singleplayer-tossup-query';

const SETTINGS_DEFAULTS = {
  tossupTimer: true,
  readingSpeed: 50,
  rebuzz: false,
  selectBySetName: false,
  showHistory: true,
  typeToAnswer: true,
  readBoni: true,
  boniOnDrop: false,
  hideOptions: false,
  voiceMode: false,
  readAnswerAloud: true,
  voiceURI: '',
  voiceRate: 1,
  voicePitch: 1,
  voiceInput: false,
  // Science Bowl timings, in seconds. Defaults are the official rulebook times.
  lockoutSeconds: DEFAULT_TIMINGS.lockoutSeconds,
  answerSeconds: DEFAULT_TIMINGS.answerSeconds,
  bonusSeconds: DEFAULT_TIMINGS.bonusSeconds
};

// One description of every toggle, so the home card and the settings page
// render the same list in the same order instead of drifting apart.
// `store` says which localStorage object the flag lives in — "Standard format
// only" is a query filter, not a setting, which is easy to get wrong.
const READER_TOGGLES = [
  { key: 'tossupTimer', store: 'settings', label: 'Science Bowl timers', hint: 'Show the 5-second lockout, 2-second answer window and 20-second bonus clock.' },
  { key: 'standardOnly', store: 'query', label: 'Standard format only', hint: 'Skip questions that do not follow the standard toss-up / bonus format.' },
  { key: 'showHistory', store: 'settings', label: 'Show question history' },
  { key: 'typeToAnswer', store: 'settings', label: 'Type to answer', hint: 'Type your answer after buzzing instead of self-grading.' },
  { key: 'rebuzz', store: 'settings', label: 'Allow rebuzzes (practice)', hint: 'Buzz again on the same toss-up after a wrong answer. A real match gives the toss-up to the other team.' },
  { key: 'readBoni', store: 'settings', label: 'Read bonuses after toss-ups', hint: 'Follow each correct toss-up with its bonus question.' },
  { key: 'boniOnDrop', store: 'settings', label: 'Read bonuses on misses (practice)', hint: 'Read the bonus even when the toss-up is missed. In a match only a correct toss-up earns the bonus.' },
  { key: 'voiceMode', store: 'settings', label: 'Read questions aloud', hint: 'Use your browser\'s speech to read questions like a moderator.' },
  { key: 'readAnswerAloud', store: 'settings', label: 'Read answers aloud', hint: 'Speak the answer after it is revealed.' },
  { key: 'voiceInput', store: 'settings', label: 'Answer by voice', hint: 'Use speech recognition to fill in an answer. Typing still works.' }
];

function readJson (key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}

function writeJson (key, value) {
  // Storage can be blocked or full (private browsing, tight quotas). The
  // in-page change still goes through; only saving for next visit is lost.
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch { /* keep the app usable without storage */ }
}

function getSettings () {
  return readJson(SETTINGS_KEY, SETTINGS_DEFAULTS);
}

function getQuery () {
  return readJson(QUERY_KEY, {});
}

/** Current boolean value of a toggle, whichever store it lives in. */
function getToggle (toggle) {
  const source = toggle.store === 'query' ? getQuery() : getSettings();
  return Boolean(source[toggle.key]);
}

function setSetting (key, value) {
  const current = getSettings();
  current[key] = value;
  writeJson(SETTINGS_KEY, current);
  // localStorage's own "storage" event only fires in *other* tabs, so notify
  // this one explicitly. Both the home card and the settings page listen.
  if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
    window.dispatchEvent(new CustomEvent('reader-settings-change', {
      detail: { key, value }
    }));
  }
}

function setToggle (toggle, value) {
  if (toggle.store === 'query') {
    const current = getQuery();
    current[toggle.key] = Boolean(value);
    writeJson(QUERY_KEY, current);
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent('reader-settings-change', {
        detail: { key: toggle.key, value: Boolean(value) }
      }));
    }
  } else {
    setSetting(toggle.key, Boolean(value));
  }
}

/** Fires for changes made in this tab and in other tabs alike. */
function onSettingsChange (handler) {
  window.addEventListener('reader-settings-change', handler);
  window.addEventListener('storage', (e) => {
    if (e.key === SETTINGS_KEY || e.key === QUERY_KEY) handler(e);
  });
}

export {
  READER_TOGGLES,
  SETTINGS_DEFAULTS,
  SETTINGS_KEY,
  QUERY_KEY,
  getSettings,
  getQuery,
  getToggle,
  setToggle,
  setSetting,
  onSettingsChange
};
