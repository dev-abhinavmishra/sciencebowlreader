import './support/use-fake-database.js';
import { accountInfo } from './support/fake-database.js';

import { assert } from 'chai';
import cookieSession from 'cookie-session';
import express from 'express';
import mocha from 'mocha';

// Imported after use-fake-database.js so they get the in-memory database.
const { AccountError, createEmailAccount, logInWithPassword } = await import('../server/accounts.js');
const { default: emailRouter } = await import('../routes/auth/email.js');
const users = accountInfo.collection('users');

const { after, before, beforeEach, describe, it } = mocha;

async function failure (promise) {
  try {
    await promise;
  } catch (err) {
    return err;
  }
  throw new Error('expected this to fail');
}

describe('username and password accounts', () => {
  beforeEach(async () => {
    await users.deleteMany({});
  });

  it('creates an account without an email and logs in with username and password', async () => {
    const created = await createEmailAccount({ username: 'alice', password: 'correct horse battery' });
    assert.equal(created.username, 'alice');
    assert.isUndefined(created.email);
    assert.isUndefined(created.verifiedEmail);
    const user = await logInWithPassword('alice', 'correct horse battery');
    assert.equal(user.username, 'alice');
    const wrong = await failure(logInWithPassword('alice', 'wrong password'));
    assert.instanceOf(wrong, AccountError);
    assert.equal(wrong.code, 'bad-credentials');
  });

  it('accepts an optional email and lets the person log in with it', async () => {
    const created = await createEmailAccount({ username: 'bob', email: 'Bob@Example.com', password: 'password123' });
    assert.equal(created.email, 'bob@example.com');
    assert.equal(created.verifiedEmail, false);
    assert.equal((await logInWithPassword('bob@example.com', 'password123')).username, 'bob');
  });

  it('rejects a duplicate username and a duplicate email', async () => {
    await createEmailAccount({ username: 'carol', email: 'carol@example.com', password: 'password123' });
    assert.equal((await failure(createEmailAccount({ username: 'carol', password: 'password123' }))).code, 'username-taken');
    assert.equal((await failure(createEmailAccount({ username: 'carol2', email: 'carol@example.com', password: 'password123' }))).code, 'email-taken');
  });

  it('checks the username, email and password rules', async () => {
    assert.equal((await failure(createEmailAccount({ username: 'ab', password: 'password123' }))).code, 'bad-username');
    assert.equal((await failure(createEmailAccount({ username: 'dave', email: 'not-an-email', password: 'password123' }))).code, 'bad-email');
    assert.equal((await failure(createEmailAccount({ username: 'dave', password: 'short' }))).code, 'weak-password');
    const user = await createEmailAccount({ username: 'dave', email: '', password: 'password123' });
    assert.isUndefined(user.email);
  });
});

describe('signup and login routes', () => {
  let server;
  let base;

  before(async () => {
    const app = express();
    app.use(express.json());
    app.use(cookieSession({ name: 'session', keys: ['test-key-1', 'test-key-2'] }));
    app.use('/auth/email', emailRouter);
    server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  });

  after(() => server.close());

  beforeEach(async () => {
    await users.deleteMany({});
  });

  function post (path, body) {
    return fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  it('signs a new account in at once, with no email step', async () => {
    const res = await post('/auth/email/signup', { username: 'erin', password: 'password123', redirect: '/stats/tossups' });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, redirect: '/stats/tossups' });
    assert.match(res.headers.get('set-cookie'), /session=/);
  });

  it('logs in, and gives a plain error for a wrong password', async () => {
    await createEmailAccount({ username: 'frank', password: 'password123' });

    const good = await post('/auth/email/login', { identifier: 'frank', password: 'password123' });
    assert.equal(good.status, 200);
    assert.deepEqual(await good.json(), { ok: true, redirect: '/' });
    assert.match(good.headers.get('set-cookie'), /session=/);

    const bad = await post('/auth/email/login', { identifier: 'frank', password: 'wrong password' });
    assert.equal(bad.status, 400);
    assert.deepEqual(await bad.json(), { error: 'That username and password don\'t match.', code: 'bad-credentials' });
  });
});
