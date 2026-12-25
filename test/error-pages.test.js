import { assert } from 'chai';
import fs from 'fs';
import mocha from 'mocha';
import { errorPageHandler } from '../server/error-pages.js';

function run (err, req = {}, resExtra = {}) {
  const calls = [];
  const res = {
    headersSent: false,
    ...resExtra,
    status (code) { calls.push(['status', code]); return this; },
    sendFile (file, opts) { calls.push(['sendFile', file, opts]); return this; },
    sendStatus (code) { calls.push(['sendStatus', code]); return this; },
    end () { calls.push(['end']); }
  };
  const request = { method: 'GET', path: '/missing', accepts: () => req.acceptHtml !== false, ...req };
  errorPageHandler(err, request, res, () => {});
  return calls;
}

mocha.describe('error pages', () => {
  let originalError;
  mocha.beforeEach(() => { originalError = console.error; console.error = () => {}; });
  mocha.afterEach(() => { console.error = originalError; });

  mocha.it('serves the paper 404 page for missing page requests', () => {
    assert.deepEqual(run({ status: 404 }), [
      ['status', 404],
      ['sendFile', '404.html', { root: './client' }]
    ]);
  });

  mocha.it('serves the paper error page for failed page requests', () => {
    assert.deepEqual(run(new Error('boom')), [
      ['status', 500],
      ['sendFile', 'error.html', { root: './client' }]
    ]);
    assert.deepEqual(run({ statusCode: 503 }), [
      ['status', 503],
      ['sendFile', 'error.html', { root: './client' }]
    ]);
  });

  mocha.it('keeps bare statuses for API, asset, POST and non-HTML requests', () => {
    assert.deepEqual(run({ status: 404 }, { path: '/api/missing' }), [['sendStatus', 404]]);
    assert.deepEqual(run({ status: 404 }, { path: '/missing.js' }), [['sendStatus', 404]]);
    assert.deepEqual(run({ status: 404 }, { method: 'POST' }), [['sendStatus', 404]]);
    assert.deepEqual(run(new Error('boom'), { acceptHtml: false }), [['sendStatus', 500]]);
  });

  mocha.it('does not write after headers are sent', () => {
    assert.deepEqual(run(new Error('late'), {}, { headersSent: true }), [['end']]);
  });

  mocha.it('ships both plain-paper error pages with a main landmark and heading', () => {
    for (const file of ['404.html', 'error.html']) {
      const html = fs.readFileSync(new URL(`../client/${file}`, import.meta.url), 'utf8');
      assert.include(html, '<main');
      assert.include(html, 'auth-title');
      assert.include(html, 'id="main-content"');
    }
  });
});
