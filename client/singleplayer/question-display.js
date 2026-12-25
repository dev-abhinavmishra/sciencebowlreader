// Presentation helpers for the reader. Multiple-choice questions keep their
// full text in the database (for search, the bank and answer checking); the
// reader shows only the stem and puts the choices in a separate pickable list.

import { splitMultipleChoice } from '../utilities/science-bowl-rules.js';

/**
 * Work out what the reader should display for one question.
 * @param {string} question   raw question (may contain HTML)
 * @param {string} [sanitized] plain-text version used for reading aloud
 * @returns {{stem: string, stemText: string, choices: {letter: string, text: string}[]}}
 */
export function presentQuestion (question, sanitized) {
  const raw = String(question ?? '');
  const plain = String(sanitized ?? '');
  const rawParts = splitMultipleChoice(raw);
  if (rawParts.choices.length === 0) {
    return { stem: raw, stemText: plain || raw, choices: [] };
  }
  const plainParts = splitMultipleChoice(plain || raw);
  return {
    stem: rawParts.stem || raw,
    stemText: plainParts.choices.length > 0 ? plainParts.stem : rawParts.stem,
    choices: rawParts.choices
  };
}

/**
 * Number of words from the full question that belong to its displayed stem.
 * The reader still paces itself through the whole question (choices included)
 * so lockout timing is unchanged, but only these leading words are typed out.
 * Falls back to the whole text if the stem is not a word prefix of the full
 * question, so no content is ever lost.
 * @param {string} fullText
 * @param {string} stemText
 * @returns {number}
 */
export function stemWordCount (fullText, stemText) {
  const words = String(fullText ?? '').split(' ').filter(Boolean);
  const stemWords = String(stemText ?? '').split(' ').filter(Boolean);
  let count = 0;
  while (count < stemWords.length && words[count] === stemWords[count]) count++;
  return count === stemWords.length ? count : words.length;
}

/**
 * Fill a container with pickable choice buttons. Hides the container when
 * there are no choices.
 * @param {HTMLElement|null} container
 * @param {{letter: string, text: string}[]} choices
 * @param {{enabled?: boolean, onPick?: (letter: string, choice: object) => void}} [options]
 */
export function renderChoiceButtons (container, choices, { enabled = true, onPick } = {}) {
  if (!container) return;
  container.replaceChildren();
  const list = Array.isArray(choices) ? choices : [];
  container.hidden = list.length === 0;
  for (const choice of list) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'buzz-choice mc-choice';
    btn.dataset.letter = choice.letter;
    btn.disabled = !enabled;
    btn.setAttribute('aria-label', `Choice ${choice.letter}: ${choice.text}`);
    const letter = document.createElement('b');
    letter.textContent = choice.letter;
    const text = document.createElement('span');
    text.textContent = choice.text;
    btn.append(letter, text);
    btn.addEventListener('click', () => {
      if (!btn.disabled) onPick?.(choice.letter, choice);
    });
    container.appendChild(btn);
  }
}

/** Enable or disable every choice button in a list without rebuilding it. */
export function setChoiceButtonsEnabled (container, enabled) {
  if (!container) return;
  for (const btn of container.querySelectorAll('.mc-choice')) btn.disabled = !enabled;
}

/**
 * Own the state of one choice list: which choices are showing and whether
 * they can be picked right now. The reader uses one for toss-ups and one for
 * bonuses, so the answer buttons and their state have a single owner.
 * @param {HTMLElement|null} container
 * @param {{onPick?: (letter: string, choice: object) => void}} [options]
 */
export function createChoiceList (container, { onPick } = {}) {
  let choices = [];
  let enabled = false;

  function render () {
    renderChoiceButtons(container, choices, {
      enabled: enabled && choices.length > 0,
      onPick: (letter, choice) => {
        if (enabled) onPick?.(letter, choice);
      }
    });
  }

  return {
    set (nextChoices, nextEnabled = enabled) {
      choices = Array.isArray(nextChoices) ? nextChoices : [];
      enabled = Boolean(nextEnabled);
      render();
    },
    setEnabled (value) {
      enabled = Boolean(value);
      setChoiceButtonsEnabled(container, enabled && choices.length > 0);
    },
    clear () {
      choices = [];
      enabled = false;
      render();
    },
    get choices () {
      return choices.slice();
    }
  };
}
