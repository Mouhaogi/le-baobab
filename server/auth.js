import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { Session, User } from './database.js';
import { fail } from './rules.js';

const deriveKey = promisify(scrypt);
const lifetime = 24 * 60 * 60 * 1000;
const cookie = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };
const digest = token => createHash('sha256').update(token).digest('hex');

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await deriveKey(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  return salt + '.' + key.toString('hex');
}

function profile({ id, name, email, role }) {
  return { id, name, email, role };
}

async function signIn(req, res, user, status) {
  const token = randomBytes(32).toString('hex');
  if (req.session) await req.session.destroy();
  await Session.create({
    userId: user.id,
    tokenHash: digest(token),
    expiresAt: new Date(Date.now() + lifetime)
  });
  res.cookie('baobab', token, { ...cookie, maxAge: lifetime });
  res.status(status).json(profile(user));
}

export async function identify(req, res, next) {
  const token = req.headers.cookie?.match(/(?:^|;\s*)baobab=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (token) {
    const session = await Session.findByPk(digest(token), {
      include: { model: User, attributes: ['id', 'name', 'email', 'role'] }
    });
    if (session && session.expiresAt > new Date()) {
      req.session = session;
      req.user = profile(session.User);
    }
  }
  next();
}

export function requireUser(req, res, next) {
  if (!req.user) fail(401, 'Please sign in to continue.');
  next();
}

export function requireAdmin(req, res, next) {
  if (req.user.role !== 'admin') fail(403, 'Only an administrator can do this.');
  next();
}

const limit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true,
  message: { error: 'Too many attempts. Please try again in 15 minutes.' }
});
export const auth = Router();
auth.get('/me', (req, res) => res.json(req.user || null));

function credentials(body) {
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    fail(400, 'Enter a valid email address.');
  }
  const password = body.password;
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) {
    fail(400, 'Use a password of 8 to 128 characters.');
  }
  return { email, password };
}

auth.post('/register', limit, async (req, res) => {
  const { email, password } = credentials(req.body);
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (name.length < 2 || name.length > 80) fail(400, 'Enter your full name (2–80 characters).');
  // Only accept these fields. A public registration always creates a customer.
  const user = await User.create({ name, email, passwordHash: await hashPassword(password) });
  await signIn(req, res, user, 201);
});

auth.post('/login', limit, async (req, res) => {
  const { email, password } = credentials(req.body);
  const user = await User.findOne({ where: { email } });
  const salt = user?.passwordHash.split('.')[0];
  const candidate = await hashPassword(password, salt);
  if (!user || !timingSafeEqual(Buffer.from(candidate), Buffer.from(user.passwordHash))) {
    fail(401, 'Incorrect email or password.');
  }
  await signIn(req, res, user, 200);
});

auth.post('/logout', async (req, res) => {
  if (req.session) await req.session.destroy();
  res.clearCookie('baobab', cookie);
  res.json({ signedOut: true });
});
