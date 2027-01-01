// Pure decision rules for the solo toss-up lockout.
// The lockout is the miss timer that may only start once the current
// toss-up's whole read (question text and every answer option) is done,
// and may only expire (record the miss) in the same state.
// These rules are extracted from tossups.js so they can be unit tested
// without the DOM.

// True once every answer option of the current toss-up has been revealed.
export function allChoicesRevealed ({ choices, choiceList }) {
  const list = Array.isArray(choices) ? choices : [];
  if (list.length === 0) return true;
  if (!choiceList) return false;
  return choiceList.visibleCount >= list.length;
}

// May the lockout for the current toss-up start? It needs the timer
// setting, the reading phase, no buzz/pause/reveal/lockout already, a
// fully read question and every answer option revealed.
export function lockoutStartAllowed (state) {
  if (!state.enabled) return false;
  if (state.barPhase !== 'reading') return false;
  if (state.currentlyBuzzing || state.paused || state.tossupRevealed || state.lockoutStarted) return false;
  if (!state.questionFullyRead) return false;
  if (!allChoicesRevealed({ choices: state.choices, choiceList: state.choiceList })) return false;
  return true;
}

// May a running lockout expire (which records the miss)? It may only do
// so once the whole read (question and answer options) is done and the
// question is still in the reading phase.
export function lockoutExpireAllowed (state) {
  if (!state.questionFullyRead) return false;
  if (!allChoicesRevealed({ choices: state.choices, choiceList: state.choiceList })) return false;
  if (state.barPhase !== 'reading' || state.tossupRevealed) return false;
  return true;
}

// A reader completion callback only applies to the current reader.
export function isCurrentTossupReader (reader, currentReader) {
  return reader === currentReader;
}
