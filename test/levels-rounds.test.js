// Science Bowl level and round naming: canonical levels, data-driven round
// labels, and round filters built from those labels.

import {
  levelLabel,
  levelValue,
  levelValueForDifficulty,
  levelValueFromName,
  levelValueForSet,
  expandLevelDifficulties,
  sortLevelValues
} from '../client/utilities/levels.js';
import {
  canonicalRound,
  sanitizeRounds,
  packetMatchesRounds,
  roundOf,
  roundLabel
} from '../client/utilities/rounds.js';
import {
  parseDifficultyValue,
  parseTournament,
  isStandardSetName,
  levelWord
} from '../client/utilities/set-series.js';

import { assert } from 'chai';
import mocha from 'mocha';

mocha.describe('Science Bowl levels', () => {
  mocha.it('labels canonical levels and maps legacy difficulty words', () => {
    assert.equal(levelLabel(5), 'High School');
    assert.equal(levelLabel(1), 'Middle School');
    assert.equal(levelLabel(10), 'College');
    assert.equal(levelValue('High School'), 5);
    assert.equal(levelValue('Middle School'), 1);
    assert.equal(levelValue('College'), 10);
    // Legacy stored words map onto Science Bowl levels.
    assert.equal(levelValue('Novice'), 1);
    assert.equal(levelValue('Intermediate'), 5);
    assert.equal(levelValue('Advanced'), 10);
    assert.equal(levelValueForDifficulty(5), 5);
    assert.equal(levelValueForDifficulty(1), 1);
    assert.equal(levelValueForDifficulty(9), 10);
  });

  mocha.it('parses standard set names with one- or two-word levels', () => {
    assert.isTrue(isStandardSetName('Yale High School 2023'));
    assert.equal(parseDifficultyValue('Yale High School 2023'), 5);
    assert.equal(parseTournament('Yale High School 2023'), 'Yale');
    assert.equal(levelWord('Yale High School 2023'), 'High School');

    assert.isTrue(isStandardSetName('Harvard Middle School 2024'));
    assert.equal(parseDifficultyValue('Harvard Middle School 2024'), 1);
    assert.equal(parseTournament('Harvard Middle School 2024'), 'Harvard');

    assert.isTrue(isStandardSetName('Princeton College 2025'));
    assert.equal(parseDifficultyValue('Princeton College 2025'), 10);
    assert.equal(parseTournament('Princeton College 2025'), 'Princeton');

    assert.isTrue(isStandardSetName('Old Intermediate 2015'));
    assert.equal(parseDifficultyValue('Old Intermediate 2015'), 5);
  });

  mocha.it('does not read College from a high-school name or an unknown school name', () => {
    assert.equal(levelValueFromName('College Station High School 2025'), 5);
    assert.equal(levelValueForSet('College Station High School 2025', { difficulty: 5 }), 5);
    assert.isNull(levelValueFromName('College Park Academy 2026'));
    assert.equal(levelValueForSet('College Park Academy 2026', { difficulty: 5 }), 5);
    assert.equal(levelValueForSet('College Park Academy 2026', { difficulty: 9 }), 10);
    assert.equal(levelValueFromName('Princeton College 2025'), 10);
  });

  mocha.it('uses explicit set metadata and expands canonical levels into difficulty ranges', () => {
    assert.equal(levelValueForSet('My Quiz 2026', { level: 10 }), 10);
    assert.equal(levelValueForSet('My Quiz 2026', { difficulty: 1 }), 1);
    assert.deepEqual(expandLevelDifficulties([5]), [4, 5, 6]);
    assert.deepEqual(expandLevelDifficulties([1]), [1, 2, 3]);
    assert.deepEqual(expandLevelDifficulties([10]), [7, 8, 9, 10]);
    assert.deepEqual(sortLevelValues([10, 1, 5]), [5, 1, 10]);
  });
});

mocha.describe('Science Bowl rounds', () => {
  mocha.it('normalizes numbered rounds, packets, and named elimination rounds', () => {
    assert.equal(roundLabel({ name: 'ROUND ONE' }), 'Round 1');
    assert.equal(roundLabel({ name: 'PRELIMINARY ROUND IV' }), 'Round 4');
    assert.equal(roundLabel({ name: 'High School Sample Set 2 · Round 17' }), 'Round 17');
    assert.equal(roundLabel({ name: 'Packet 3' }), 'Packet 3');
    assert.equal(roundLabel({ name: 'Packet 2' }), 'Packet 2');
    assert.equal(roundLabel({ name: 'ROUND 2 EXTRAS' }), 'Round 2 Extras');
    assert.equal(roundLabel({ name: 'SEMIFINAL ROUND' }), 'Semifinals');
    assert.equal(roundLabel({ name: 'FINALS' }), 'Finals');
    assert.equal(roundLabel({ name: 'Tiebreakers' }), 'Tiebreakers');
    assert.equal(roundLabel({ name: 'Packet A' }), 'Packet A');
    assert.equal(roundLabel({ name: 'Playoff Round' }), 'Playoff Round');
    assert.equal(roundLabel({ number: 5 }), 'Packet 5');
  });

  mocha.it('does not offer non-filterable packet names as round options', () => {
    for (const name of ['Playoff Round', 'Packet A']) {
      assert.isNull(canonicalRound(roundLabel({ name })));
      assert.deepEqual(sanitizeRounds([roundLabel({ name })]), []);
    }
  });

  mocha.it('accepts any data round label instead of a fixed list', () => {
    assert.equal(canonicalRound('Round 12'), 'Round 12');
    assert.equal(canonicalRound('round twelve'), 'Round 12');
    assert.equal(canonicalRound('PACKET 4'), 'Packet 4');
    assert.equal(canonicalRound('Semifinals'), 'Semifinals');
    assert.isNull(canonicalRound('Round of 32'));
    assert.deepEqual(sanitizeRounds(['Round 12', 'Packet 2', 'Round Twelve', 'bogus']), ['Round 12', 'Packet 2']);
  });

  mocha.it('filters packet names by round label', () => {
    assert.isTrue(packetMatchesRounds('High School Sample Set 1 · Round 12', ['Round 12']));
    assert.isFalse(packetMatchesRounds('High School Sample Set 1 · Round 12', ['Round 2']));
    assert.isTrue(packetMatchesRounds('Packet 3', ['Packet 3']));
    assert.isFalse(packetMatchesRounds('Packet 3', ['Round 3']));
    assert.isTrue(packetMatchesRounds('Packet 2 Extras', ['Round 2 Extras']) === false);
    assert.isTrue(packetMatchesRounds('Round 2 Extras', ['Round 2 Extras']));
    assert.isTrue(packetMatchesRounds('Round 2 Extras', ['Round 2']));
    assert.isTrue(packetMatchesRounds('SEMIFINAL ROUND', ['Semifinals']));
    assert.equal(roundOf('Packet 3'), 'Packet 3');
    assert.equal(roundOf('FINALS'), 'Finals');
  });
});
