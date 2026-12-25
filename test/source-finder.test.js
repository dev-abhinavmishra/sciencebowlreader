import './support/use-fake-database.js';

import { assert } from 'chai';
import cookieSession from 'cookie-session';
import express from 'express';
import { createServer } from 'http';
import mocha from 'mocha';

const { after, afterEach, before, describe, it } = mocha;

const { generateToken } = await import('../server/authentication.js');
const { default: sourcesRouter, isSourceFinderConfigured } = await import('../routes/api/sources.js');

const ORIGINAL_ENV = {
  NODE_ENV: process.env.NODE_ENV,
  SOURCES_API_URL: process.env.SOURCES_API_URL,
  SOURCES_SECRET: process.env.SOURCES_SECRET
};

function restoreEnv () {
  for (const [key, value] of Object.entries(ORIGINAL_ENV)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
}

function listen (server) {
  return new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
}

describe('Source Finder configuration', () => {
  let appServer;
  let upstreamServer;
  let base;
  let upstreamBase;
  let received;

  before(async () => {
    upstreamServer = createServer((req, res) => {
      let raw = '';
      req.on('data', chunk => { raw += chunk; });
      req.on('end', () => {
        received = {
          url: req.url,
          secret: req.headers['x-sources-secret'],
          body: JSON.parse(raw)
        };
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({
          answer: 'Two plus two is four [1].',
          citations: [{ n: 1, cite: 'Test Book', page_ref: 'p. 12', quote: 'Two plus two equals four.' }]
        }));
      });
    });
    upstreamBase = await listen(upstreamServer);

    const app = express();
    app.use(express.json());
    app.use(cookieSession({ name: 'session', keys: ['test-key-1', 'test-key-2'] }));
    app.use((req, _res, next) => {
      req.session.username = 'alice';
      req.session.token = generateToken('alice');
      next();
    });
    app.use('/api/sources', sourcesRouter);
    appServer = createServer(app);
    base = await listen(appServer);
  });

  afterEach(() => {
    restoreEnv();
    received = undefined;
  });

  after(() => {
    appServer.closeAllConnections?.();
    appServer.close();
    upstreamServer.closeAllConnections?.();
    upstreamServer.close();
  });

  it('reports not set up on a production deployment without SOURCES_API_URL', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.SOURCES_API_URL;
    delete process.env.SOURCES_SECRET;

    assert.isFalse(isSourceFinderConfigured());
    const statusRes = await fetch(`${base}/api/sources/status`);
    assert.equal(statusRes.status, 200);
    assert.deepEqual(await statusRes.json(), { configured: false });

    const askRes = await fetch(`${base}/api/sources/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What is two plus two?' })
    });
    assert.equal(askRes.status, 503);
    const body = await askRes.json();
    assert.equal(body.code, 'not-configured');
    assert.include(body.error, 'not set up on this deployment');
    assert.isUndefined(received);
  });

  it('reports not set up in production when SOURCES_SECRET is missing', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SOURCES_API_URL = upstreamBase;
    delete process.env.SOURCES_SECRET;

    assert.isFalse(isSourceFinderConfigured());
    const statusRes = await fetch(`${base}/api/sources/status`);
    assert.deepEqual(await statusRes.json(), { configured: false });
    const askRes = await fetch(`${base}/api/sources/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'What is two plus two?' })
    });
    assert.equal(askRes.status, 503);
    assert.isUndefined(received);
  });

  it('keeps the local dev default configured', async () => {
    process.env.NODE_ENV = 'development';
    delete process.env.SOURCES_API_URL;
    delete process.env.SOURCES_SECRET;

    assert.isTrue(isSourceFinderConfigured());
    const statusRes = await fetch(`${base}/api/sources/status`);
    assert.equal(statusRes.status, 200);
    assert.deepEqual(await statusRes.json(), { configured: true });
  });

  it('forwards signed-in questions to the configured source service with the shared secret', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SOURCES_API_URL = `${upstreamBase}/`;
    process.env.SOURCES_SECRET = 'test-source-secret';

    const statusRes = await fetch(`${base}/api/sources/status`);
    assert.deepEqual(await statusRes.json(), { configured: true });

    const askRes = await fetch(`${base}/api/sources/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'What is two plus two?',
        history: [['What is one plus one?', 'Two [1].']]
      })
    });
    assert.equal(askRes.status, 200);
    const data = await askRes.json();
    assert.equal(data.answer, 'Two plus two is four [1].');
    assert.deepEqual(data.citations, [{ n: 1, cite: 'Test Book', page_ref: 'p. 12', quote: 'Two plus two equals four.' }]);
    assert.equal(received.url, '/ask');
    assert.equal(received.secret, 'test-source-secret');
    assert.deepEqual(received.body, {
      message: 'What is two plus two?',
      history: [['What is one plus one?', 'Two [1].']]
    });
  });
});
