const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const config = require('../config');
const { HttpError, asyncHandler, sendError } = require('../lib/http');
const { issueToken, clearToken } = require('../middleware/auth');

const router = express.Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ROUNDS = config.isTest ? 4 : 12;

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  skip: () => config.isTest,
  handler: (req, res) => sendError(res, 429, 'Too many attempts. Please wait a few minutes and try again.'),
});

router.post('/register', limiter, asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  const fields = {};
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 60) fields.name = 'Name must be 2 to 60 characters.';
  if (typeof email !== 'string' || email.length > 254 || !EMAIL.test(email.trim())) fields.email = 'Enter a valid email address.';
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) fields.password = 'Password must be 8 to 72 characters.';
  else if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) fields.password = 'Password needs at least one letter and one number.';
  if (Object.keys(fields).length) throw new HttpError(422, 'Please fix the highlighted fields.', fields);

  const normalised = email.trim().toLowerCase();
  if (await User.exists({ email: normalised })) {
    throw new HttpError(409, 'An account with this email already exists.', { email: 'This email is already registered.' });
  }
  // role is never taken from the request: new accounts are always "user"
  const user = await User.create({ name: name.trim(), email: normalised, passwordHash: await bcrypt.hash(password, ROUNDS) });
  issueToken(res, user);
  res.status(201).json({ ok: true, user });
}));

router.post('/login', limiter, asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
    throw new HttpError(422, 'Enter your email and password.', {
      ...(typeof email !== 'string' || !email.trim() ? { email: 'Email is required.' } : {}),
      ...(typeof password !== 'string' || !password ? { password: 'Password is required.' } : {}),
    });
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const ok = user ? await bcrypt.compare(password, user.passwordHash) : false;
  if (!ok) throw new HttpError(401, 'Email or password is incorrect.'); // same message either way
  issueToken(res, user);
  res.json({ ok: true, user });
}));

router.post('/logout', (req, res) => {
  clearToken(res);
  res.json({ ok: true });
});

router.get('/me', (req, res) => res.json({ ok: true, user: req.user || null }));

module.exports = router;
