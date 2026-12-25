// Username and password accounts. An account works as soon as it is created.
// Email is optional and is not checked; if given, it is another way to log in.

import { users } from '../database/account-info/collections.js';
import { BANNED_MESSAGE, isLockedOut } from '../lib/player-bans.js';
import { validateUsername } from './authentication.js';
import { emailKey, normalizeEmail } from './email-address.js';

import crypto from 'crypto';
import { promisify } from 'util';

const scrypt = promisify(crypto.scrypt);

const MIN_PASSWORD = 8;
const MAX_PASSWORD = 128;
const CASE_INSENSITIVE = { locale: 'en', strength: 2 };

users.createIndex({ emailKey: 1 }, { unique: true, sparse: true }).catch(() => {});

export class AccountError extends Error {
  constructor (message, code) {
    super(message);
    this.code = code;
  }
}

/** Throws for a banned account. Call only after the password was checked. */
function assertNotBanned (user) {
  if (isLockedOut(user)) throw new AccountError(BANNED_MESSAGE, 'banned');
}

function isEmail (email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

async function hashPassword (password) {
  const salt = crypto.randomBytes(16);
  const hash = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

async function passwordMatches (password, stored) {
  const [scheme, salt, hash] = String(stored ?? '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const expected = Buffer.from(hash, 'base64');
  const actual = await scrypt(password, Buffer.from(salt, 'base64'), expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function checkPassword (password) {
  if (typeof password !== 'string' || password.length < MIN_PASSWORD) {
    throw new AccountError(`Use a password of at least ${MIN_PASSWORD} characters.`, 'weak-password');
  }
  if (password.length > MAX_PASSWORD) {
    throw new AccountError(`Use a password of at most ${MAX_PASSWORD} characters.`, 'weak-password');
  }
}

/** The account using this address, if any. */
export async function findUserByEmail (email) {
  const key = emailKey(email);
  if (!key) return null;
  return await users.findOne(
    { $or: [{ emailKey: key }, { email: normalizeEmail(email) }] },
    { collation: CASE_INSENSITIVE }
  );
}

/**
 * Creates an account that can log in right away. Email is optional.
 * @returns {Promise<object>} the new user.
 */
export async function createEmailAccount ({ username, email, password }) {
  username = String(username ?? '').trim();
  email = normalizeEmail(email);
  if (!validateUsername(username)) {
    throw new AccountError('Usernames are 3–24 characters, without @ or offensive words.', 'bad-username');
  }
  if (email && !isEmail(email)) {
    throw new AccountError('Enter a valid email address, or leave it empty.', 'bad-email');
  }
  checkPassword(password);

  if (email && await findUserByEmail(email)) {
    throw new AccountError('An account already uses this email.', 'email-taken');
  }
  if (await users.findOne({ username }, { collation: CASE_INSENSITIVE })) {
    throw new AccountError('That username is taken.', 'username-taken');
  }

  const user = {
    username,
    usernameSet: true,
    // No email is sent, so an address given here is not verified. Teams by
    // school and Sign in with Apple only trust verified addresses.
    ...(email ? { email, emailKey: emailKey(email), verifiedEmail: false } : {}),
    name: username,
    password: await hashPassword(password),
    admin: false,
    createdAt: new Date()
  };
  try {
    const result = await users.insertOne(user);
    return { ...user, _id: result.insertedId };
  } catch (err) {
    if (err?.code === 11000) throw new AccountError('That username or email is already in use.', 'taken');
    throw err;
  }
}

/** @returns the user for a correct username-or-email and password. */
export async function logInWithPassword (identifier, password) {
  identifier = String(identifier ?? '').trim();
  if (!identifier || typeof password !== 'string') {
    throw new AccountError('Enter your username and password.', 'missing');
  }
  const user = identifier.includes('@')
    ? await findUserByEmail(identifier)
    : await users.findOne({ username: identifier }, { collation: CASE_INSENSITIVE });
  if (!user?.password || !(await passwordMatches(password, user.password))) {
    throw new AccountError('That username and password don\'t match.', 'bad-credentials');
  }
  assertNotBanned(user);
  return user;
}
