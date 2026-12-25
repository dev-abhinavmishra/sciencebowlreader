// Built-in DOE National Science Bowl sample packets: counts, labels, parsed
// questions, bonus pairing and the filters used by the reader and search.

import {
  getBuiltInSetList,
  getBuiltInSetInfo,
  getBuiltInPackets,
  getBuiltInNumPackets,
  getBuiltInPacket,
  getBuiltInBonusForTossup,
  getBuiltInRandomTossups,
  getBuiltInRandomBonuses,
  getBuiltInQueryMatches,
  getBuiltInSet,
  isBuiltInSet,
  mergeRandomQuestionSample
} from '../server/nsb-packets.js';
import { roundLabel } from '../client/utilities/rounds.js';
import {
  isOfficialSampleSetName,
  isStandardSetName,
  parseDifficultyValue,
  parseTournament,
  parseYear
} from '../client/utilities/set-series.js';

import { assert } from 'chai';
import mocha from 'mocha';

mocha.describe('DOE National Science Bowl sample packets', () => {
  const setNames = getBuiltInSetList();
  const highSchoolSets = setNames.filter(name => name.includes('High School'));
  const middleSchoolSets = setNames.filter(name => name.includes('Middle School'));
  const allPackets = setNames.flatMap(name => getBuiltInPackets(name).map(packet => ({ setName: name, ...packet })));

  mocha.it('ships High School sets 1-17 and Middle School sets 1-16', () => {
    assert.lengthOf(setNames, 33);
    assert.lengthOf(highSchoolSets, 17);
    assert.lengthOf(middleSchoolSets, 16);
    for (let set = 1; set <= 17; set++) {
      assert.include(setNames, `DOE National Science Bowl High School Sample Set ${set}`);
    }
    for (let set = 1; set <= 16; set++) {
      assert.include(setNames, `DOE National Science Bowl Middle School Sample Set ${set}`);
    }
    assert.isTrue(isBuiltInSet('DOE National Science Bowl High School Sample Set 1'));
    assert.isFalse(isBuiltInSet('Not a real set'));
  });

  mocha.it('labels each packet with division, set number and round', () => {
    assert.lengthOf(allPackets, 503);
    const hsPackets = allPackets.filter(p => p.setName.includes('High School'));
    const msPackets = allPackets.filter(p => p.setName.includes('Middle School'));
    assert.lengthOf(hsPackets, 257);
    assert.lengthOf(msPackets, 246);

    const packet = getBuiltInPacket({
      setName: 'DOE National Science Bowl High School Sample Set 1',
      packetNumber: 1
    }).tossups[0].packet;
    assert.equal(packet.name, 'High School Sample Set 1 · Round 1');
    assert.equal(packet.number, 1);
    assert.equal(roundLabel(packet), 'Round 1');

    const round17 = getBuiltInPacket({
      setName: 'DOE National Science Bowl High School Sample Set 1',
      packetNumber: 17
    }).tossups[0].packet;
    assert.equal(round17.name, 'High School Sample Set 1 · Round 17');
    assert.equal(roundLabel(round17), 'Round 17');

    assert.equal(getBuiltInNumPackets('DOE National Science Bowl High School Sample Set 1'), 17);
    assert.equal(getBuiltInNumPackets('DOE National Science Bowl Middle School Sample Set 16'), 9);
  });

  mocha.it('holds every parsed toss-up and bonus', () => {
    let tossups = 0;
    let bonuses = 0;
    for (const name of setNames) {
      for (const packet of getBuiltInPackets(name)) {
        const result = getBuiltInPacket({ setName: name, packetNumber: packet.number });
        tossups += result.tossups.length;
        bonuses += result.bonuses.length;
      }
    }
    assert.equal(tossups, 11759);
    assert.equal(bonuses, 11759);
  });

  mocha.it('parses a multiple-choice toss-up and keeps its bonus', () => {
    const setName = 'DOE National Science Bowl High School Sample Set 1';
    const { tossups, bonuses } = getBuiltInPacket({ setName, packetNumber: 1 });
    const tossup = tossups.find(q => q.number === 2);
    assert.equal(tossup.questionType, 'multiple-choice');
    assert.equal(tossup.category, 'Physical Science');
    assert.equal(tossup.subcategory, 'Chemistry');
    assert.equal(tossup.answer, 'W) BASIC');
    assert.deepEqual(tossup.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z']);
    assert.equal(tossup.choices[0].text, 'basic');
    assert.equal(tossup.question, 'An aqueous solution in which the concentration of OH – ions is greater than that of H + ions is: W) basic X) acidic Y) neutral Z) in equilibrium');

    const bonus = getBuiltInBonusForTossup({ setName, packetNumber: 1, tossupNumber: 2 });
    assert.equal(bonus.number, 2);
    assert.equal(bonus.tossupNumber, 2);
    assert.deepEqual(bonus.values, [10]);
    assert.equal(bonus.answers[0], '144');
    assert.include(bonus.parts[0], 'cuprous oxide');
    assert.isTrue(bonuses.some(b => b._id === bonus._id));
  });

  mocha.it('keeps every parsed question usable and pairs bonuses to toss-ups', () => {
    for (const name of setNames) {
      for (const packet of getBuiltInPackets(name)) {
        const { tossups, bonuses } = getBuiltInPacket({ setName: name, packetNumber: packet.number });
        for (let i = 1; i < tossups.length; i++) {
          assert.isAbove(tossups[i].number, tossups[i - 1].number, `${name} R${packet.number} toss-up numbers`);
        }
        for (const tossup of tossups) {
          assert.isAbove(tossup.question.length, 0);
          assert.isAbove(tossup.answer.length, 0, `${name} R${packet.number} T${tossup.number} has no answer`);
          assert.isAbove(tossup.answer_sanitized.length, 0, `${name} R${packet.number} T${tossup.number} has no sanitized answer`);
          assert.include(['short-answer', 'multiple-choice', 'computation'], tossup.questionType);
          assert.equal(tossup.builtIn, true);
          assert.equal(tossup.set.standard, false);
          if (tossup.questionType === 'multiple-choice') {
            assert.deepEqual(tossup.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z'], `${name} R${packet.number} T${tossup.number} choices`);
            assert.isTrue(tossup.choices.every(choice => choice.text.length > 0));
          }
        }
        for (let i = 1; i < bonuses.length; i++) {
          assert.isAbove(bonuses[i].number, bonuses[i - 1].number, `${name} R${packet.number} bonus numbers`);
        }
        for (const bonus of bonuses) {
          assert.lengthOf(bonus.parts, 1);
          assert.lengthOf(bonus.answers, 1);
          assert.isAbove(bonus.answers[0].length, 0, `${name} R${packet.number} B${bonus.number} has no answer`);
          assert.isAbove(bonus.answers_sanitized[0].length, 0, `${name} R${packet.number} B${bonus.number} has no sanitized answer`);
          assert.deepEqual(bonus.values, [10]);
          assert.isTrue(tossups.some(tossup => tossup.number === bonus.tossupNumber));
          if (bonus.questionType === 'multiple-choice') {
            assert.deepEqual(bonus.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z'], `${name} R${packet.number} B${bonus.number} choices`);
            assert.isTrue(bonus.choices.every(choice => choice.text.length > 0));
          }
        }
      }
    }
  });

  mocha.it('reports the built-in metadata used by the set picker', () => {
    const name = 'DOE National Science Bowl Middle School Sample Set 16';
    assert.isTrue(isOfficialSampleSetName(name));
    assert.isFalse(isStandardSetName(name));
    assert.equal(parseTournament(name), 'DOE National Science Bowl Middle School Sample Packets');
    assert.equal(parseYear(name), 2022);
    assert.equal(parseDifficultyValue(name), 5);
    assert.equal(getBuiltInSetInfo(name).setNumber, 16);
    assert.equal(getBuiltInSetInfo(name).division, 'Middle School');
  });

  mocha.it('filters random questions and search matches like the database', () => {
    const random = getBuiltInRandomTossups({ difficulties: [4, 5], number: 20, minYear: 2010, maxYear: null });
    assert.lengthOf(random, 20);
    assert.isTrue(random.every(q => q.difficulty === 5));
    assert.lengthOf(getBuiltInRandomTossups({ difficulties: [4, 5], number: 5, standardOnly: true }), 0);
    assert.lengthOf(getBuiltInRandomTossups({ difficulties: [1], number: 5 }), 0);
    // Built-ins have no alternate subcategory, so an alternate filter keeps them.
    assert.lengthOf(getBuiltInRandomTossups({ alternateSubcategories: ['Some alternate'], number: 5 }), 5);

    const biology = getBuiltInRandomBonuses({ categories: ['Life Science'], number: 10 });
    assert.lengthOf(biology, 10);
    assert.isTrue(biology.every(q => q.category === 'Life Science'));

    const matches = getBuiltInQueryMatches('tossup', { words: ['photosynthesis'], searchType: 'all' });
    assert.isAbove(matches.length, 0);
    assert.isTrue(matches.every(q => /photosynthesis/i.test(q.question_sanitized) || /photosynthesis/i.test(q.answer_sanitized)));
    assert.lengthOf(getBuiltInQueryMatches('tossup', { words: [''], searchType: 'all', standardOnly: true }), 0);
    const setOneTossups = getBuiltInPackets('DOE National Science Bowl High School Sample Set 1')
      .reduce((sum, packet) => sum + getBuiltInPacket({
        setName: 'DOE National Science Bowl High School Sample Set 1',
        packetNumber: packet.number
      }).tossups.length, 0);
    assert.lengthOf(getBuiltInQueryMatches('tossup', { words: [''], searchType: 'all', setName: 'DOE National Science Bowl High School Sample Set 1' }), setOneTossups);
    assert.lengthOf(getBuiltInQueryMatches('bonus', { words: [''], searchType: 'all' }), 11759);

    const roundOne = getBuiltInRandomTossups({ rounds: ['Round 1'], number: 5 });
    assert.lengthOf(roundOne, 5);
    assert.isTrue(roundOne.every(q => / · Round 1$/.test(q.packet.name)));
  });

  mocha.it('filters questions in a set for multiplayer rooms', () => {
    const setName = 'DOE National Science Bowl High School Sample Set 1';
    const all = getBuiltInSet({
      setName,
      packetNumbers: [1, 2],
      categories: [],
      subcategories: [],
      rounds: [],
      questionType: 'tossup',
      reverse: false
    });
    assert.isAbove(all.length, 0);
    assert.isTrue(all.every(q => [1, 2].includes(q.packet.number)));
    assert.isTrue(all.every(q => q.set.name === setName));

    const reversed = getBuiltInSet({
      setName,
      packetNumbers: [1, 2],
      categories: ['Life Science'],
      subcategories: ['Biology'],
      rounds: [],
      questionType: 'tossup',
      reverse: true
    });
    assert.isTrue(reversed.every(q => q.category === 'Life Science' && q.subcategory === 'Biology'));
    if (reversed.length > 1) assert.isTrue(reversed[0].packet.number >= reversed.at(-1).packet.number);

    const bonuses = getBuiltInSet({
      setName,
      packetNumbers: [1],
      categories: [],
      subcategories: [],
      rounds: ['Round 2'],
      questionType: 'bonus'
    });
    assert.lengthOf(bonuses, 0);
  });

  mocha.it('repairs source choice-label typos and skips unparseable blocks', () => {
    const hs7r6 = getBuiltInPacket({ setName: 'DOE National Science Bowl High School Sample Set 7', packetNumber: 6 });
    const projectile = hs7r6.tossups.find(q => q.number === 14);
    assert.deepEqual(projectile.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z']);
    assert.equal(projectile.choices[3].text, 'Hyperbolic');

    // Recovered from rendered page images: HS Set 4 Round 13 and Round 2.
    const hs4r13 = getBuiltInPacket({ setName: 'DOE National Science Bowl High School Sample Set 4', packetNumber: 13 });
    assert.deepEqual(hs4r13.tossups.map(q => q.number), Array.from({ length: 25 }, (_, i) => i + 1));
    assert.deepEqual(hs4r13.bonuses.map(q => q.number), Array.from({ length: 25 }, (_, i) => i + 1));
    const radicals = hs4r13.tossups.find(q => q.number === 13);
    assert.deepEqual(radicals.choices.map(choice => choice.letter), ['W', 'X', 'Y', 'Z']);
    assert.equal(radicals.choices[0].text, '√31/3 (read as: the square root of 31 over 3)');
    assert.equal(radicals.answer, 'W) √31/3');
    assert.equal(hs4r13.tossups.find(q => q.number === 22).answer, 'π/6');
    assert.equal(hs4r13.bonuses.find(q => q.number === 22).answers[0], '90°');
    const hs4r2 = getBuiltInPacket({ setName: 'DOE National Science Bowl High School Sample Set 4', packetNumber: 2 });
    assert.deepEqual(hs4r2.tossups.map(q => q.number), Array.from({ length: 25 }, (_, i) => i + 1));
    assert.equal(hs4r2.tossups[1].answer, '1/4');
    assert.equal(hs4r2.bonuses.find(q => q.number === 2).answers[0], '400');

    // Still unreadable in the source: MS Set 4 Round 4 T21 has blank X/Y images
    // and a broken answer line, so its toss-up and paired bonus stay out.
    const ms4r4 = getBuiltInPacket({ setName: 'DOE National Science Bowl Middle School Sample Set 4', packetNumber: 4 });
    assert.isUndefined(ms4r4.tossups.find(q => q.number === 21));
    assert.isUndefined(ms4r4.bonuses.find(q => q.number === 21));

    const ms11r14 = getBuiltInPacket({ setName: 'DOE National Science Bowl Middle School Sample Set 11', packetNumber: 14 });
    assert.deepEqual(ms11r14.tossups.map(q => q.number), Array.from({ length: 23 }, (_, i) => i + 1));
    assert.deepEqual(ms11r14.bonuses.map(q => q.number), Array.from({ length: 23 }, (_, i) => i + 1));
  });

  mocha.it('merges random samples without over-weighting built-ins', () => {
    const database = Array.from({ length: 10 }, (_, i) => ({ _id: `db-${i}` }));
    const builtIn = [{ _id: 'built-in-1' }, { _id: 'built-in-2' }];
    const originalRandom = Math.random;
    try {
      Math.random = () => 0.5;
      const databaseHeavy = mergeRandomQuestionSample(database, 9998, builtIn, 5);
      assert.lengthOf(databaseHeavy, 5);
      assert.isFalse(databaseHeavy.some(q => q._id.startsWith('built-in')));

      Math.random = () => 0;
      const builtInHeavy = mergeRandomQuestionSample(database, 9998, builtIn, 5);
      assert.lengthOf(builtInHeavy, 5);
      assert.equal(builtInHeavy.filter(q => q._id.startsWith('built-in')).length, 2);
      assert.equal(builtInHeavy.filter(q => q._id.startsWith('db-')).length, 3);
    } finally {
      Math.random = originalRandom;
    }
  });
});
