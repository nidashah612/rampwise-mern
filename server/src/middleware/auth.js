const jwt = require('jsonwebtoken');
const User = require('../models/User');
const config = require('../config');
const { asyncHandler, sendError } = require('../lib/http');

const cookieOptions = () => ({ httpOnly: true, sameSite: 'strict', secure: config.isProd, path: '/' });

function issueToken(res, user) {
  const token = jwt.sign({ sub: String(user._id), role: user.role }, config.jwtSecret, { expiresIn: `${config.tokenHours}h` });
  res.cookie('token', token, { ...cookieOptions(), maxAge: config.tokenHours * 3600 * 1000 });
}

function clearToken(res) {
  res.clearCookie('token', cookieOptions());
}

// Reads the JWT from the HttpOnly cookie. The role is re-read from the database,
// so a changed role takes effect immediately.
const loadUser = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.token;
  if (token) {
    try {
      const payload = jwt.verify(token, config.jwtSecret);
      req.user = await User.findById(payload.sub);
    } catch {
      clearToken(res);
    }
  }
  next();
});

function requireAuth(req, res, next) {
  if (!req.user) return sendError(res, 401, 'Please log in to do this.');
  next();
}

const requireRole = (role) => (req, res, next) => {
  if (!req.user) return sendError(res, 401, 'Please log in to do this.');
  if (req.user.role !== role) return sendError(res, 403, 'Only an administrator can do this.');
  next();
};

// CSRF defence: state-changing requests must carry a custom header. Browsers
// cannot add it cross-site without a CORS preflight, which this API never allows.
function requireAppHeader(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  if (req.get('X-Requested-With') !== 'RampWise') return sendError(res, 403, 'Request rejected: missing security header.');
  next();
}

const canModifyRoute = (user, route) => !!user && (user.role === 'admin' || (route.owner && String(route.owner) === String(user._id)));

const methodNotAllowed = (req, res) => sendError(res, 405, `${req.method} is not allowed on this endpoint.`);

module.exports = { issueToken, clearToken, loadUser, requireAuth, requireRole, requireAppHeader, canModifyRoute, methodNotAllowed };
