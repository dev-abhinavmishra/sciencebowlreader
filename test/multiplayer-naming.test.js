import './support/use-fake-database.js';

import { assert } from 'chai';
import express from 'express';
import mocha from 'mocha';

const { after, before, describe, it } = mocha;

// Imported after use-fake-database.js so rooms do not connect to MongoDB.
const { PERMANENT_ROOMS, LEGACY_PERMANENT_ROOM_RENAMES } = await import('../server/multiplayer/constants.js');
const { migrateLegacyPermanentRooms, tossupRooms } = await import('../server/multiplayer/TossupRoom.js');
const { default: multiplayerRouter } = await import('../routes/multiplayer.js');

const SUBJECT_ROOMS = ['Biology', 'Chemistry', 'Physics', 'Earth-and-Space', 'Energy', 'Mathematics'];

describe('Science Bowl permanent room names', () => {
  it('uses High School, Middle School, College and the six subject rooms', () => {
    assert.deepEqual(
      PERMANENT_ROOMS.map(room => room.name),
      ['High-School', 'Middle-School', 'College', ...SUBJECT_ROOMS]
    );
    assert.deepEqual(LEGACY_PERMANENT_ROOM_RENAMES, {
      Novice: 'Middle-School',
      Intermediate: 'High-School',
      Advanced: 'College'
    });
    for (const legacy of ['Novice', 'Intermediate', 'Advanced']) {
      assert.notInclude(PERMANENT_ROOMS.map(room => room.name), legacy);
    }
    const college = PERMANENT_ROOMS.find(room => room.name === 'College');
    assert.isTrue(college.requiresCollege);
    assert.deepEqual(PERMANENT_ROOMS.find(room => room.name === 'High-School').difficulties, [4, 5, 6]);
    assert.deepEqual(PERMANENT_ROOMS.find(room => room.name === 'Middle-School').difficulties, [1, 2, 3]);
    assert.deepEqual(college.difficulties, [7, 8, 9, 10]);
  });

  it('creates the new permanent rooms and no legacy names when the data has no college packets', async () => {
    await new Promise(resolve => setImmediate(resolve));
    const permanent = Object.values(tossupRooms).filter(room => room.isPermanent).map(room => room.name);
    assert.sameMembers(permanent, ['High-School', 'Middle-School', ...SUBJECT_ROOMS]);
    for (const legacy of ['Novice', 'Intermediate', 'Advanced', 'College']) {
      assert.notProperty(tossupRooms, legacy);
    }
    for (const name of ['High-School', 'Middle-School', ...SUBJECT_ROOMS]) {
      assert.isTrue(tossupRooms[name].isPermanent, name);
    }
  });

  it('renames legacy permanent rooms already held in memory and drops duplicates', () => {
    const oldMiddle = tossupRooms['Middle-School'];
    const oldHigh = tossupRooms['High-School'];
    const legacyMiddle = { name: 'Novice', isPermanent: true };
    const legacyHigh = { name: 'Intermediate', isPermanent: true };
    const legacyCollege = { name: 'Advanced', isPermanent: true };
    tossupRooms.Novice = legacyMiddle;
    tossupRooms.Intermediate = legacyHigh;
    tossupRooms.Advanced = legacyCollege;

    try {
      migrateLegacyPermanentRooms();
      assert.strictEqual(tossupRooms['Middle-School'], oldMiddle);
      assert.strictEqual(tossupRooms['High-School'], oldHigh);
      assert.strictEqual(tossupRooms.College, legacyCollege);
      assert.equal(tossupRooms.College.name, 'College');
      for (const legacy of ['Novice', 'Intermediate', 'Advanced']) {
        assert.notProperty(tossupRooms, legacy);
      }
    } finally {
      delete tossupRooms.College;
    }
  });
});

describe('legacy multiplayer URL redirects', () => {
  let server;
  let base;

  before(async () => {
    const app = express();
    app.use('/multiplayer', multiplayerRouter);
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => {
    server.closeAllConnections?.();
    server.close();
  });

  async function location (path) {
    const res = await fetch(`${base}${path}`, { redirect: 'manual' });
    return { status: res.status, location: res.headers.get('location') };
  }

  it('sends Novice, Intermediate and Advanced links to the renamed rooms', async () => {
    assert.deepEqual(await location('/multiplayer/Novice?join=true'), {
      status: 302,
      location: '/multiplayer/Middle-School?join=true'
    });
    assert.deepEqual(await location('/multiplayer/intermediate'), {
      status: 302,
      location: '/multiplayer/High-School'
    });
  });

  it('sends Advanced and College to the room list when no college packets exist', async () => {
    assert.deepEqual(await location('/multiplayer/Advanced'), {
      status: 302,
      location: '/multiplayer'
    });
    assert.deepEqual(await location('/multiplayer/College?x=1'), {
      status: 302,
      location: '/multiplayer?x=1'
    });
  });
});
