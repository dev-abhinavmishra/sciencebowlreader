import { COOKIE_MAX_AGE } from '../../constants.js';
import { AccountError, createEmailAccount, logInWithPassword } from '../../server/accounts.js';
import { reactivateAccount } from '../../database/account-info/account-deletion.js';
import { generateToken } from '../../server/authentication.js';
import { emailKey } from '../../server/email-address.js';
import { safeRedirect } from '../../server/validate.js';

import { Router } from 'express';
import rateLimit from 'express-rate-limit';

// Username and password sign-up and sign-in. Email is optional.
const router = Router();

const HOUR = 60 * 60 * 1000;

function limiter (windowMs, max, options = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many attempts. Try again later.' },
    ...options
  });
}

// Starting a session cancels a pending account deletion.
async function startSession (req, user) {
  await reactivateAccount(user);
  req.session.username = user.username;
  req.session.token = generateToken(user.username);
  req.session.expires = Date.now() + COOKIE_MAX_AGE;
}

function fail (res, err) {
  if (err instanceof AccountError) {
    return res.status(400).json({ error: err.message, code: err.code });
  }
  console.error('password auth:', err);
  res.status(500).json({ error: 'Something went wrong. Try again in a moment.' });
}

// Five new accounts per hour per IP, and a looser cap on attempts that fail
// (taken usernames and the like). A new account is signed in right away.
router.post('/signup', limiter(HOUR, 30), limiter(HOUR, 5, { skipFailedRequests: true }), async (req, res) => {
  const { username, email, password, website } = req.body ?? {};
  // Honeypot: the "website" field is hidden from people, so only bots fill it.
  if (website) return res.json({ ok: true });
  try {
    const user = await createEmailAccount({ username, email, password });
    await startSession(req, user);
    console.log(`/auth/email: SIGNUP: ${user.username}`);
    res.json({ ok: true, redirect: safeRedirect(req.body?.redirect) });
  } catch (err) {
    fail(res, err);
  }
});

// The per-IP cap doesn't stop guesses spread over many IPs, so failed
// sign-ins are also capped per account (every spelling of an email address
// counts as one account). Successful sign-ins don't count.
function accountKey (req) {
  const id = String(req.body?.identifier ?? '').trim().toLowerCase();
  return 'account:' + ((id.includes('@') && emailKey(id)) || id);
}

router.post('/login', limiter(15 * 60 * 1000, 20), limiter(15 * 60 * 1000, 10, {
  keyGenerator: accountKey,
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed sign-ins for this account. Try again in 15 minutes.' }
}), async (req, res) => {
  try {
    const user = await logInWithPassword(req.body?.identifier, req.body?.password);
    await startSession(req, user);
    console.log(`/auth/email: LOGIN: ${user.username}`);
    res.json({ ok: true, redirect: safeRedirect(req.body?.redirect) });
  } catch (err) {
    fail(res, err);
  }
});

export default router;
