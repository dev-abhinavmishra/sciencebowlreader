// Science Bowl rules, scoring, timers, subject areas, question types,
// multiple-choice parsing, numeric/formula answer checking and NSB packet
// parsing.

import {
  TIMING,
  SCORING,
  TIMING_LIMITS,
  DEFAULT_TIMINGS,
  resolveTimings,
  isBonusWarningDue,
  scoreTossup,
  scoreBonus,
  scoreboardTotals,
  awardScore,
  awardDelta,
  SCIENCE_BOWL_CATEGORIES,
  CATEGORY_INFO,
  FALLBACK_CATEGORY,
  categoryForLabel,
  normalizeCategory,
  mapLegacyCategory,
  QUESTION_TYPES,
  QUESTION_TYPE_LABELS,
  parseMultipleChoice,
  splitMultipleChoice,
  detectQuestionType,
  continuesFromEarlier,
  choiceLetter
} from '../lib/science-bowl.js';
import checkAnswer, { numericValue, normalizeFormula, wordsToNumber } from '../lib/answer-checker.js';
import { classifyScienceQuestion, scienceSubcategory } from '../server/science-categories.js';
import { namesOf, groupKey } from '../lib/category-names.js';
import { parseQuestionText } from '../server/parser.js';
import { allowGuestRequest, getGuestTossups, isGuestPage } from '../server/guest-access.js';

import { assert } from 'chai';
import mocha from 'mocha';

mocha.describe('Science Bowl rules', () => {
  mocha.describe('timings', () => {
    mocha.it('uses the official U.S. DOE numbers as defaults', () => {
      assert.equal(TIMING.LOCKOUT_SECONDS, 5);
      assert.equal(TIMING.ANSWER_SECONDS, 2);
      assert.equal(TIMING.BONUS_SECONDS, 20);
      assert.equal(TIMING.BONUS_WARNING_SECONDS, 5);
      assert.deepEqual(DEFAULT_TIMINGS, { lockoutSeconds: 5, answerSeconds: 2, bonusSeconds: 20 });
    });

    mocha.it('resolves saved practice timings and falls back to defaults', () => {
      assert.deepEqual(resolveTimings({}), { lockoutSeconds: 5, answerSeconds: 2, bonusSeconds: 20 });
      assert.deepEqual(resolveTimings({ lockoutSeconds: 10, answerSeconds: 3, bonusSeconds: 30 }),
        { lockoutSeconds: 10, answerSeconds: 3, bonusSeconds: 30 });
      assert.deepEqual(resolveTimings({ lockoutSeconds: 'nope', answerSeconds: null, bonusSeconds: undefined }),
        { lockoutSeconds: 5, answerSeconds: 2, bonusSeconds: 20 });
    });

    mocha.it('clamps practice timings to the allowed limits', () => {
      assert.equal(TIMING_LIMITS.lockoutSeconds.min, 1);
      assert.equal(TIMING_LIMITS.bonusSeconds.max, 120);
      assert.deepEqual(resolveTimings({ lockoutSeconds: 0, answerSeconds: 999, bonusSeconds: 1 }),
        { lockoutSeconds: 1, answerSeconds: 30, bonusSeconds: 5 });
      assert.deepEqual(resolveTimings({ lockoutSeconds: 7.6 }), { lockoutSeconds: 8, answerSeconds: 2, bonusSeconds: 20 });
    });

    mocha.it('calls the 5 SECONDS warning after 15 seconds of a 20-second clock', () => {
      assert.isFalse(isBonusWarningDue(20, 20));
      assert.isFalse(isBonusWarningDue(6, 20));
      assert.isTrue(isBonusWarningDue(5, 20));
      assert.isTrue(isBonusWarningDue(1, 20));
      assert.isFalse(isBonusWarningDue(0, 20));
      // A 5-second practice clock is already at its limit; no mid-clock warning.
      assert.isFalse(isBonusWarningDue(5, 5));
      assert.isTrue(isBonusWarningDue(3, 8));
    });
  });

  mocha.describe('scoring', () => {
    mocha.it('gives +4 for a correct toss-up and eligibility for the bonus', () => {
      const res = scoreTossup({ correct: true });
      assert.equal(res.team, 4);
      assert.equal(res.opponent, 0);
      assert.isTrue(res.eligibleForBonus);
      assert.isFalse(res.penalty);
      assert.equal(res.outcome, 'correct');
    });

    mocha.it('gives +4 and the bonus for a correct interrupted toss-up', () => {
      const res = scoreTossup({ correct: true, interrupted: true });
      assert.equal(res.team, 4);
      assert.equal(res.opponent, 0);
      assert.isTrue(res.eligibleForBonus);
      assert.isFalse(res.penalty);
      assert.equal(res.outcome, 'interrupted-correct');
    });

    mocha.it('scores 0 for a wrong answer after the question was fully read', () => {
      const res = scoreTossup({ correct: false, interrupted: false });
      assert.equal(res.team, 0);
      assert.equal(res.opponent, 0);
      assert.isFalse(res.penalty);
      assert.isFalse(res.eligibleForBonus);
      assert.equal(res.outcome, 'incorrect');
    });

    mocha.it('gives +4 to the other team for a wrong interrupt', () => {
      const res = scoreTossup({ correct: false, interrupted: true });
      assert.equal(res.team, 0);
      assert.equal(res.opponent, 4);
      assert.isTrue(res.penalty);
      assert.isFalse(res.eligibleForBonus);
      assert.equal(res.outcome, 'interrupted-incorrect');
    });

    mocha.it('treats a blurt as a loss; only an interrupted blurt is a 4-point penalty', () => {
      const interrupted = scoreTossup({ correct: false, interrupted: true, blurt: true });
      assert.equal(interrupted.team, 0);
      assert.equal(interrupted.opponent, 4);
      assert.isTrue(interrupted.penalty);
      assert.equal(interrupted.outcome, 'interrupted-blurt');

      const full = scoreTossup({ correct: false, interrupted: false, blurt: true });
      assert.equal(full.team, 0);
      assert.equal(full.opponent, 0);
      assert.isFalse(full.penalty);
    });

    mocha.it('treats audible communication on an interrupted toss-up as a penalty', () => {
      const res = scoreTossup({ correct: false, interrupted: true, communication: true });
      assert.equal(res.opponent, 4);
      assert.isTrue(res.penalty);
    });

    mocha.it('does not double-count a blurt combined with an interrupt', () => {
      const res = scoreTossup({ correct: false, interrupted: true, blurt: true, communication: true });
      assert.equal(res.opponent, 4);
    });

    mocha.it('cancels out in a double interrupt', () => {
      // Team A interrupts and misses: +4 to B. Team B interrupts the re-read and
      // misses: +4 to A. Each team ends with 4, a net change of zero.
      const a = scoreTossup({ correct: false, interrupted: true });
      const b = scoreTossup({ correct: false, interrupted: true });
      assert.equal(a.opponent, 4);
      assert.equal(b.opponent, 4);
      const teamA = 0 + b.opponent;
      const teamB = 0 + a.opponent;
      assert.equal(teamA, teamB);
    });

    mocha.it('scores a bonus +10 correct, 0 incorrect, and never passes it', () => {
      const right = scoreBonus({ correct: true });
      assert.equal(right.team, 10);
      assert.equal(right.opponent, 0);
      assert.isFalse(right.penalty);
      assert.isFalse(right.passesToOtherTeam);

      const wrong = scoreBonus({ correct: false });
      assert.equal(wrong.team, 0);
      assert.equal(wrong.opponent, 0);
      assert.isFalse(wrong.penalty);
      assert.isFalse(wrong.passesToOtherTeam);
      assert.equal(wrong.outcome, 'bonus-incorrect');
    });

    mocha.it('exposes the point values as constants', () => {
      assert.deepEqual(SCORING, { TOSS_UP: 4, BONUS: 10, INTERRUPT_PENALTY: 4 });
    });

    mocha.it('builds two-team scoreboard totals from toss-up and bonus buckets', () => {
      assert.deepEqual(scoreboardTotals({ tossupPoints: 8, bonusPoints: 20, opponentTossupPoints: 4 }), {
        team: { tossup: 8, bonus: 20, total: 28 },
        opponent: { tossup: 4, bonus: 0, total: 4 }
      });
      assert.deepEqual(scoreboardTotals({ tossupPoints: -4, bonusPoints: '10', opponentTossupPoints: null }), {
        team: { tossup: 0, bonus: 10, total: 10 },
        opponent: { tossup: 0, bonus: 0, total: 0 }
      });
      assert.deepEqual(scoreboardTotals(), {
        team: { tossup: 0, bonus: 0, total: 0 },
        opponent: { tossup: 0, bonus: 0, total: 0 }
      });
      assert.deepEqual(scoreboardTotals({
        tossupPoints: 4, bonusPoints: 10, opponentTossupPoints: 8, opponentBonusPoints: 10
      }), {
        team: { tossup: 4, bonus: 10, total: 14 },
        opponent: { tossup: 8, bonus: 10, total: 18 }
      });
    });

    mocha.it('adds manual scorekeeper awards to each team bucket', () => {
      let s = awardScore({}, 'team', 'tossup');
      assert.equal(s.tossupPoints, 4);
      s = awardScore(s, 'team', 'bonus');
      assert.equal(s.bonusPoints, 10);
      s = awardScore(s, 'opponent', 'tossup');
      assert.equal(s.opponentTossupPoints, 4);
      s = awardScore(s, 'opponent', 'bonus');
      assert.equal(s.opponentBonusPoints, 10);
      assert.deepEqual(scoreboardTotals(s), {
        team: { tossup: 4, bonus: 10, total: 14 },
        opponent: { tossup: 4, bonus: 10, total: 14 }
      });
      const before = { tossupPoints: 8 };
      assert.strictEqual(awardScore(before, 'team', 'steal'), before);
      assert.strictEqual(awardScore(before, 'referee', 'tossup'), before);
      assert.deepEqual(awardDelta('opponent', 'bonus'), { field: 'opponentBonusPoints', value: 10 });
      assert.deepEqual(awardDelta('team', 'tossup'), { field: 'tossupPoints', value: 4 });
      assert.isNull(awardDelta('team', 'steal'));
      assert.isNull(awardDelta('referee', 'bonus'));
    });
  });

  mocha.describe('subject areas', () => {
    mocha.it('lists the six official subject areas', () => {
      assert.deepEqual([...SCIENCE_BOWL_CATEGORIES], [
        'Biology', 'Chemistry', 'Physics', 'Mathematics', 'Earth and Space Science', 'Energy'
      ]);
      assert.equal(FALLBACK_CATEGORY, 'Physics');
      for (const category of SCIENCE_BOWL_CATEGORIES) {
        assert.isString(CATEGORY_INFO[category].blurb);
      }
    });

    mocha.it('maps packet subject labels to areas', () => {
      assert.equal(categoryForLabel('Biology'), 'Biology');
      assert.equal(categoryForLabel('Chemistry'), 'Chemistry');
      assert.equal(categoryForLabel('Physics'), 'Physics');
      assert.equal(categoryForLabel('Astronomy'), 'Earth and Space Science');
      assert.equal(categoryForLabel('Earth Science'), 'Earth and Space Science');
      assert.equal(categoryForLabel('Energy'), 'Energy');
      assert.equal(categoryForLabel('Computation'), 'Mathematics');
      assert.isNull(categoryForLabel('Physical Science'));
      assert.isNull(categoryForLabel('General Science'));
      assert.isNull(categoryForLabel('Underwater basket weaving'));
    });

    mocha.it('normalizes unknown names to the Physics fallback', () => {
      assert.equal(normalizeCategory('biology'), 'Biology');
      assert.equal(normalizeCategory('Physics'), 'Physics');
      assert.equal(normalizeCategory('astrology'), 'Physics');
    });

    mocha.it('maps legacy category names into Science Bowl areas', () => {
      assert.equal(mapLegacyCategory('Life Science'), 'Biology');
      assert.equal(mapLegacyCategory('Physical Science'), 'Physics');
      assert.equal(mapLegacyCategory('Biology'), 'Biology');
      assert.equal(mapLegacyCategory('Chemistry'), 'Chemistry');
      assert.equal(mapLegacyCategory('Mathematics'), 'Mathematics');
      assert.equal(mapLegacyCategory('Unknown Subject'), 'Physics');
      assert.isTrue(namesOf('Biology').includes('Life Science'));
      assert.isTrue(namesOf('Physics').includes('Physical Science'));
      const { $switch } = groupKey('category');
      assert.deepEqual($switch.branches.find(b => b.case.$eq[1] === 'Life Science'), {
        case: { $eq: ['$category', 'Life Science'] }, then: 'Biology'
      });
    });

    mocha.it('classifies unlabelled questions from their text', () => {
      assert.equal(classifyScienceQuestion('Which organelle produces ATP during cellular respiration?'), 'Biology');
      assert.equal(classifyScienceQuestion('What is the molarity of a solution of sodium hydroxide?'), 'Chemistry');
      assert.equal(classifyScienceQuestion('Which planet has the largest volcano in the solar system?'), 'Earth and Space Science');
      assert.equal(classifyScienceQuestion('What renewable energy source uses photovoltaic cells?'), 'Energy');
      assert.equal(classifyScienceQuestion('What is the derivative of 3x squared plus 2x?'), 'Mathematics');
      assert.equal(classifyScienceQuestion('Which layer of Earth lies between the crust and the outer core?'), 'Earth and Space Science');
      assert.equal(classifyScienceQuestion('A ball accelerates at 4 meters per second squared under a net force.'), 'Physics');
      assert.equal(classifyScienceQuestion(''), 'Physics');
      // A subject hint wins when it is recognised.
      assert.equal(classifyScienceQuestion('What is the answer?', 'Chemistry'), 'Chemistry');
    });

    mocha.it('assigns finer subcategories for display', () => {
      assert.equal(scienceSubcategory('What is the pH of this acid?', 'Chemistry', 'Chemistry'), 'Chemistry');
      assert.equal(scienceSubcategory('What is the force on the mass?', 'Physics', 'Physics'), 'Physics');
      assert.equal(scienceSubcategory('What organelle makes ATP?', 'Biology', 'Biology'), 'Biology');
      assert.equal(scienceSubcategory('What is the sum?', 'Mathematics', 'Computation'), 'Computation');
    });
  });

  mocha.describe('question types and choices', () => {
    mocha.it('parses W/X/Y/Z choices with parens or letters', () => {
      const plain = parseMultipleChoice('Which process moves plates? W) Photosynthesis X) Plate tectonics Y) Osmosis Z) Fermentation');
      assert.deepEqual(plain, [
        { letter: 'W', text: 'Photosynthesis' },
        { letter: 'X', text: 'Plate tectonics' },
        { letter: 'Y', text: 'Osmosis' },
        { letter: 'Z', text: 'Fermentation' }
      ]);
      const wrapped = parseMultipleChoice('Which is a noble gas? (W) Oxygen (X) Nitrogen (Y) Argon (Z) Hydrogen');
      assert.equal(wrapped.length, 4);
      assert.deepEqual(wrapped[2], { letter: 'Y', text: 'Argon' });
      const html = parseMultipleChoice('<p>Pick one:</p><p>(W) Alpha<br>(X) Beta<br>(Y) Gamma<br>(Z) Delta</p>');
      assert.equal(html.length, 4);
      assert.equal(html[3].text, 'Delta');
    });

    mocha.it('keeps less-than and greater-than signs inside choices', () => {
      const parsed = parseMultipleChoice('A process is impossible without energy input under which conditions? W) ∆G < 0; ∆H < 0 X) ∆G > 0; ∆H > 0 Y) ∆G < 0; ∆H > 0 Z) ∆G > 0; ∆H < 0');
      assert.lengthOf(parsed, 4);
      assert.equal(parsed[0].text, '∆G < 0; ∆H < 0');
      assert.equal(parsed[1].text, '∆G > 0; ∆H > 0');
      assert.equal(parsed[2].text, '∆G < 0; ∆H > 0');
      assert.equal(parsed[3].text, '∆G > 0; ∆H < 0');
    });

    mocha.it('keeps leading minus signs and decimal points in choices', () => {
      const parsed = parseMultipleChoice('Pick one: W) .09 X) .7 Y) -5√175 Z) -√(153x)');
      assert.deepEqual(parsed.map(choice => choice.text), ['.09', '.7', '-5√175', '-√(153x)']);
    });

    mocha.it('puts choices whose source letters are out of order back in W/X/Y/Z order', () => {
      const parsed = parseMultipleChoice('Which is correct? W) Alpha Y) Gamma X) Beta Z) Delta');
      assert.deepEqual(parsed, [
        { letter: 'W', text: 'Alpha' },
        { letter: 'X', text: 'Beta' },
        { letter: 'Y', text: 'Gamma' },
        { letter: 'Z', text: 'Delta' }
      ]);
    });

    mocha.it('does not treat random parenthetical letters as choices', () => {
      assert.deepEqual(parseMultipleChoice('What is the answer? (X) maybe'), []);
      assert.deepEqual(parseMultipleChoice('Which element? X) Oxygen Y) Nitrogen'), []);
      assert.deepEqual(parseMultipleChoice(''), []);
    });

    mocha.it('splits a multiple-choice question into a stem and choices', () => {
      const inline = splitMultipleChoice('Which process moves plates? W) Photosynthesis X) Plate tectonics Y) Osmosis Z) Fermentation');
      assert.equal(inline.stem, 'Which process moves plates?');
      assert.deepEqual(inline.choices.map(choice => `${choice.letter}:${choice.text}`), [
        'W:Photosynthesis', 'X:Plate tectonics', 'Y:Osmosis', 'Z:Fermentation'
      ]);

      const lines = splitMultipleChoice('Which process moves plates?\nW) Photosynthesis\nX) Plate tectonics\nY) Osmosis\nZ) Fermentation');
      assert.equal(lines.stem, 'Which process moves plates?');
      assert.lengthOf(lines.choices, 4);

      const wrapped = splitMultipleChoice('Which is a noble gas? (W) Oxygen (X) Nitrogen (Y) Argon (Z) Hydrogen');
      assert.equal(wrapped.stem, 'Which is a noble gas?');
      assert.equal(wrapped.choices[2].text, 'Argon');

      const dotted = splitMultipleChoice('Which is a noble gas? (W.) Oxygen (X.) Nitrogen (Y.) Argon (Z.) Hydrogen');
      assert.equal(dotted.stem, 'Which is a noble gas?');
      assert.equal(dotted.choices[3].text, 'Hydrogen');

      const html = splitMultipleChoice('<p>Pick one:</p><p>(W) Alpha<br>(X) Beta<br>(Y) Gamma<br>(Z) Delta</p>');
      assert.equal(html.stem, '<p>Pick one:</p>');
      assert.deepEqual(html.choices.map(choice => choice.text), ['Alpha', 'Beta', 'Gamma', 'Delta']);

      const outOfOrder = splitMultipleChoice('Which is correct? W) Alpha Y) Gamma X) Beta Z) Delta');
      assert.equal(outOfOrder.stem, 'Which is correct?');
      assert.deepEqual(outOfOrder.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z']);

      assert.deepEqual(splitMultipleChoice('What is the SI unit of power?'), { stem: 'What is the SI unit of power?', choices: [] });
      assert.deepEqual(splitMultipleChoice('Which element? X) Oxygen Y) Nitrogen'), { stem: 'Which element? X) Oxygen Y) Nitrogen', choices: [] });
    });

    mocha.it('normalizes a typed choice letter', () => {
      assert.equal(choiceLetter('W'), 'W');
      assert.equal(choiceLetter('(x)'), 'X');
      assert.equal(choiceLetter('y.'), 'Y');
      assert.equal(choiceLetter('choice Z'), 'Z');
      assert.isNull(choiceLetter('water'));
      assert.isNull(choiceLetter('A'));
      assert.isNull(choiceLetter('XY'));
    });

    mocha.it('detects multiple choice, computation and short answer questions', () => {
      assert.equal(detectQuestionType('Which is a gas? W) A X) B Y) C Z) D'), QUESTION_TYPES.MULTIPLE_CHOICE);
      assert.equal(detectQuestionType('What is 12 times 4?', 'Mathematics'), QUESTION_TYPES.COMPUTATION);
      assert.equal(detectQuestionType('Calculate the mass of 2 moles of water.'), QUESTION_TYPES.COMPUTATION);
      assert.equal(detectQuestionType('What is the capital of France?'), QUESTION_TYPES.SHORT_ANSWER);
      assert.equal(QUESTION_TYPE_LABELS['multiple-choice'], 'Multiple choice');
      assert.equal(QUESTION_TYPE_LABELS.computation, 'Computation');
    });

    mocha.it('recognises a question that continues from an earlier answer in the set', () => {
      assert.isTrue(continuesFromEarlier('Using the value from the previous question, what is the area?'));
      assert.isTrue(continuesFromEarlier('What is the answer from part A squared?'));
      assert.isTrue(continuesFromEarlier('Using your answer to the last question, compute the molarity.'));
      assert.isFalse(continuesFromEarlier('What is the area of a circle with radius 3?'));
    });
  });
});

mocha.describe('Science Bowl answer checking', () => {
  mocha.it('reads number words and numeric values', () => {
    assert.equal(wordsToNumber('twenty five'), 25);
    assert.equal(wordsToNumber('negative five'), -5);
    assert.equal(wordsToNumber('three point one four'), 3.14);
    assert.equal(numericValue('1/2'), 0.5);
    assert.equal(numericValue('2 1/2'), 2.5);
    assert.equal(numericValue('3.0 × 10^8'), 300000000);
    assert.equal(numericValue('9.8 m/s^2'), 9.8);
    assert.isNull(numericValue('tungsten'));
  });

  mocha.it('normalizes chemical formulas', () => {
    assert.equal(normalizeFormula('Ca(OH)2'), 'ca(oh)2');
    assert.equal(normalizeFormula('H₂SO₄'), 'h2so4');
    assert.equal(normalizeFormula('2 H2 + O2 -> 2 H2O'), '2h2+o2=2h2o');
  });

  mocha.it('checks numeric, formula and multiple-choice answers end to end', () => {
    assert.equal(checkAnswer('1/2', '0.5').directive, 'accept');
    assert.equal(checkAnswer('0.5', '50%').directive, 'accept');
    assert.equal(checkAnswer('3.0 × 10^8', '300000000').directive, 'accept');
    assert.equal(checkAnswer('H2SO4', 'H₂SO₄').directive, 'accept');
    assert.equal(checkAnswer('Ca(OH)2', 'ca(oh)2').directive, 'accept');
    const q = 'Which planet is known as the Red Planet? W) Venus X) Mars Y) Jupiter Z) Mercury';
    assert.equal(checkAnswer('X) MARS', 'X', { question: q }).directive, 'accept');
    assert.equal(checkAnswer('X) MARS', 'mars', { question: q }).directive, 'accept');
    assert.equal(checkAnswer('X) MARS', 'W', { question: q }).directive, 'reject');
    assert.equal(checkAnswer('X) MARS', 'venus', { question: q }).directive, 'reject');
  });
});

mocha.describe('National Science Bowl packet parsing', () => {
  const packet = `TOSS-UP
1) Physical Science – Short Answer What metal has the chemical symbol W?
ANSWER: TUNGSTEN

BONUS
1) Physical Science – Multiple Choice Which process moves tectonic plates?
W) Photosynthesis
X) Plate tectonics
Y) Osmosis
Z) Fermentation
ANSWER: X) PLATE TECTONICS
~~~~~~~~~~~~~~~~~~~~~~~~~~~~~
TOSS-UP
2) Mathematics – Computation What is 12 times 4?
ANSWER: 48

BONUS
2) Life Science – Short Answer What organelle makes ATP?
ANSWER: MITOCHONDRIA`;

  const result = parseQuestionText(packet, { name: 'Sample Set', year: 2026, difficulty: 'Intermediate' });

  mocha.it('reads toss-ups and bonuses in the NSB format', () => {
    assert.lengthOf(result.tossups, 2);
    assert.lengthOf(result.bonuses, 2);
  });

  mocha.it('strips the subject and type prefix and sets category and type', () => {
    const [t1, t2] = result.tossups;
    assert.equal(t1.question, 'What metal has the chemical symbol W?');
    assert.equal(t1.answer, 'TUNGSTEN');
    assert.equal(t1.category, 'Chemistry');
    assert.equal(t1.subcategory, 'Chemistry');
    assert.equal(t1.questionType, QUESTION_TYPES.SHORT_ANSWER);
    assert.equal(t2.question, 'What is 12 times 4?');
    assert.equal(t2.category, 'Mathematics');
    assert.equal(t2.questionType, QUESTION_TYPES.COMPUTATION);
  });

  mocha.it('stores a single bonus question worth 10 points with parsed choices', () => {
    const [b1, b2] = result.bonuses;
    assert.deepEqual(b1.parts, ['Which process moves tectonic plates? W) Photosynthesis X) Plate tectonics Y) Osmosis Z) Fermentation']);
    assert.deepEqual(b1.answers, ['X) PLATE TECTONICS']);
    assert.deepEqual(b1.values, [10]);
    assert.equal(b1.category, 'Earth and Space Science');
    assert.equal(b1.questionType, QUESTION_TYPES.MULTIPLE_CHOICE);
    assert.lengthOf(b1.choices, 4);
    assert.equal(b2.category, 'Biology');
    assert.deepEqual(b2.values, [10]);
  });

  mocha.it('checks the parsed multiple-choice bonus answer', () => {
    const [b1] = result.bonuses;
    assert.equal(checkAnswer(b1.answers[0], 'X', { question: b1.parts[0] }).directive, 'accept');
    assert.equal(checkAnswer(b1.answers[0], 'plate tectonics', { question: b1.parts[0] }).directive, 'accept');
    assert.equal(checkAnswer(b1.answers[0], 'Y', { question: b1.parts[0] }).directive, 'reject');
  });
});

mocha.describe('signed-out access', () => {
  mocha.it('lets guests open the FAQ, about and docs pages', () => {
    assert.isTrue(allowGuestRequest({ path: '/about/faq' }));
    assert.isTrue(allowGuestRequest({ path: '/about' }));
    assert.isTrue(allowGuestRequest({ path: '/docs/source-check' }));
    assert.isTrue(isGuestPage('/about/faq/'));
    assert.isFalse(allowGuestRequest({ path: '/db' }));
  });

  mocha.it('serves 10 Science Bowl sample questions from every area', async () => {
    const samples = await getGuestTossups();
    assert.lengthOf(samples, 10);
    const areas = new Set(samples.map(q => q.category));
    for (const category of SCIENCE_BOWL_CATEGORIES) assert.isTrue(areas.has(category), `missing ${category}`);
    assert.isTrue(samples.some(q => q.questionType === 'multiple-choice'));
    assert.isTrue(samples.some(q => q.questionType === 'computation'));
    assert.isTrue(samples.every(q => /^guest-/.test(q._id)));
    assert.isFalse(allowGuestRequest({ path: '/api/bonus-for-tossup', query: {} }));
  });
});
