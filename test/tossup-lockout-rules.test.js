// Solo toss-up lockout timing rules.
// The lockout may only start once the toss-up's whole read (question text
// and every answer option) is done, and may only expire (record the
// miss) in that same state. A leftover lockout or a stale reader
// completion must not record a miss with no answer.

import { assert } from 'chai';
import mocha from 'mocha';
import {
  allChoicesRevealed,
  lockoutStartAllowed,
  lockoutExpireAllowed,
  isCurrentTossupReader
} from '../client/singleplayer/lockout-rules.js';

const CHOICES = ['Option A', 'Option B', 'Option C'];
const ALL_CHOICES_REVEALED = { visibleCount: CHOICES.length };

function startState (overrides = {}) {
  return Object.assign({
    enabled: true,
    barPhase: 'reading',
    currentlyBuzzing: false,
    paused: false,
    tossupRevealed: false,
    lockoutStarted: false,
    questionFullyRead: false,
    choices: CHOICES,
    choiceList: { visibleCount: 0 }
  }, overrides);
}

function expireState (overrides = {}) {
  return Object.assign({
    questionFullyRead: false,
    barPhase: 'reading',
    tossupRevealed: false,
    choices: CHOICES,
    choiceList: { visibleCount: 0 }
  }, overrides);
}

mocha.describe('tossup lockout rules', () => {
  mocha.describe('all choices revealed check', () => {
    mocha.it('is false while some answer options are not revealed', () => {
      const choices = ['Option A', 'Option B', 'Option C'];
      const choiceList = { visibleCount: 1 };
      assert.isFalse(allChoicesRevealed({ choices, choiceList }));
      assert.isFalse(allChoicesRevealed({ choices, choiceList: null }));
    });

    mocha.it('is true once every answer option is revealed', () => {
      assert.isTrue(allChoicesRevealed({ choices: CHOICES, choiceList: ALL_CHOICES_REVEALED }));
    });

    mocha.it('is true when the toss-up has no choices', () => {
      assert.isTrue(allChoicesRevealed({ choices: [], choiceList: null }));
    });
  });

  mocha.describe('lockout may not start while the toss-up is still being read', () => {
    mocha.it('does not start the lockout while the question is still being read', () => {
      const state = startState({ questionFullyRead: false });
      assert.isFalse(lockoutStartAllowed(state));
    });
  });

  mocha.describe('lockout may not start before every answer option is revealed', () => {
    mocha.it('does not start the lockout before the options are all revealed', () => {
      const state = startState({
        questionFullyRead: true,
        choiceList: { visibleCount: CHOICES.length - 1 }
      });
      assert.isFalse(lockoutStartAllowed(state));
    });
  });

  mocha.describe('leftover lockout from the previous question', () => {
    mocha.it('records nothing and reveals nothing while the next read is in progress', () => {
      // A leftover lockout from the previous question expires while the
      // next toss-up is still being read: no miss, no reveal.
      const state = expireState({ questionFullyRead: false });
      assert.isFalse(lockoutExpireAllowed(state));
      // Also while the options are still being revealed for the read.
      const state2 = expireState({ questionFullyRead: true, choiceList: { visibleCount: 0 } });
      assert.isFalse(lockoutExpireAllowed(state2));
    });
  });

  mocha.describe('stale reader completion', () => {
    mocha.it('ignores a completion from an earlier question', () => {
      const staleReader = { id: 'stale' };
      const currentReader = { id: 'current' };
      assert.isFalse(isCurrentTossupReader(staleReader, currentReader));
      assert.isFalse(isCurrentTossupReader(currentReader, staleReader));
      assert.isTrue(isCurrentTossupReader(currentReader, currentReader));
      // Since the stale completion is ignored, the current question's
      // read is not fully read, so the lockout may not start.
      assert.isFalse(lockoutStartAllowed(startState()));
    });
  });

  mocha.describe('real timeout after the read and the options', () => {
    mocha.it('allows the lockout to start and expire exactly once, recording one miss', () => {
      const state = startState({
        questionFullyRead: true,
        choiceList: ALL_CHOICES_REVEALED
      });
      assert.isTrue(lockoutStartAllowed(state));
      assert.isTrue(lockoutExpireAllowed(state));
      // It fires only once: after the miss the next question is not read.
      const nextQuestion = expireState();
      assert.isFalse(lockoutExpireAllowed(nextQuestion));
    });
  });
});
