import { checkToken } from '../../server/authentication.js';
import isAdmin from '../../database/account-info/is-admin.js';
import getUser from '../../database/account-info/get-user.js';

import { Router } from 'express';

const router = Router();

router.get('/', async (req, res) => {
  // Local-dev bypass: gated by LOCAL_DEV_BYPASS_AUTH which only exists in the
  // (gitignored) .env file, so this branch is dead in production.
  if (process.env.LOCAL_DEV_BYPASS_AUTH === 'true') {
    const username = process.env.DEV_USERNAME || 'local@dev';
    const expires = Date.now() + 24 * 60 * 60 * 1000;
    res.json({ username, expires, admin: true, needsUsername: false });
    return;
  }

  // A missing session is the ordinary guest state, not an error. Returning a
  // small 200 payload keeps signed-out pages free of failed-resource noise in
  // the console while caching the guest answer on the client for 30 seconds.
  const { username, token, expires } = req.session || {};
  if (!checkToken(username, token)) {
    delete req.session;
    res.json({ username: null, expires: Date.now() + 30 * 1000 });
    return;
  }

  const admin = await isAdmin(username);
  const user = await getUser(username);
  const needsUsername = user && user.usernameSet !== true;
  res.json({ username, expires, admin, needsUsername });
});

export default router;
