import singleplayerRouter from '../routes/singleplayer/index.js';

import { assert } from 'chai';
import express from 'express';
import mocha from 'mocha';

async function get (path) {
  const app = express();
  app.use('/singleplayer', singleplayerRouter);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const res = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { redirect: 'manual' });
    return { status: res.status, location: res.headers.get('location') };
  } finally {
    server.close();
  }
}

mocha.describe('singleplayer question bank URL', () => {
  mocha.it('sends /singleplayer/bank to the question bank at /db', async () => {
    const res = await get('/singleplayer/bank');
    assert.equal(res.status, 302);
    assert.equal(res.location, '/db');
  });

  mocha.it('keeps query parameters from the old bank URL', async () => {
    const res = await get('/singleplayer/bank?queryString=mitochondria');
    assert.equal(res.status, 302);
    assert.equal(res.location, '/db?queryString=mitochondria');
  });
});
