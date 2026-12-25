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
  isBuiltInSet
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
    assert.equal(tossups, 11751);
    assert.equal(bonuses, 11741);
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
        for (const tossup of tossups) {
          assert.isAbove(tossup.question.length, 0);
          assert.isAbove(tossup.answer.length, 0);
          assert.include(['short-answer', 'multiple-choice', 'computation'], tossup.questionType);
          assert.equal(tossup.builtIn, true);
          assert.equal(tossup.set.standard, false);
          if (tossup.questionType === 'multiple-choice') assert.isAtLeast(tossup.choices.length, 2);
        }
        for (const bonus of bonuses) {
          assert.lengthOf(bonus.parts, 1);
          assert.lengthOf(bonus.answers, 1);
          assert.deepEqual(bonus.values, [10]);
          assert.isTrue(tossups.some(tossup => tossup.number === bonus.tossupNumber));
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
    assert.lengthOf(getBuiltInQueryMatches('bonus', { words: [''], searchType: 'all' }), 11741);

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
});
