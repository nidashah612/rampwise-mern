const path = require('path');
const fs = require('fs');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { sendError } = require('./lib/http');
const { loadUser, requireAppHeader } = require('./middleware/auth');
const errorHandler = require('./middleware/error');

function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // correct client IP for rate limiting behind a host's proxy
  app.use(helmet()); // security headers incl. Content-Security-Policy
  app.use(express.json({ limit: '20kb' }));
  app.use(cookieParser());

  app.get('/api/health', (req, res) => res.json({ ok: true }));
  app.use('/api', requireAppHeader, loadUser);
  app.use('/api/auth', require('./routes/auth'));
  app.use('/api/buildings', require('./routes/buildings'));
  app.use('/api/routes', require('./routes/routes'));
  app.use('/api/trips', require('./routes/trips'));
  app.use('/api/stats', require('./routes/stats'));
  app.use('/api/reports', require('./routes/reports'));
  app.use('/api', (req, res) => sendError(res, 404, 'API endpoint not found.'));

  // In production the API also serves the built React app (same origin, so the
  // SameSite=Strict cookie works without CORS).
  const dist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (config.isProd && fs.existsSync(dist)) {
    app.use(express.static(dist));
    app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
