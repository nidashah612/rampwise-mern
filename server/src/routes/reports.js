// Admin-only audit log of closures and reopenings.
const express = require('express');
const Report = require('../models/Report');
const { HttpError, asyncHandler } = require('../lib/http');
const { serializeReport } = require('../lib/serialize');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireRole('admin'), asyncHandler(async (req, res) => {
  const { action } = req.query;
  if (action !== undefined && action !== '' && !['close', 'reopen'].includes(action)) {
    throw new HttpError(422, 'Please fix the highlighted fields.', { action: 'Action must be close or reopen.' });
  }
  const reports = await Report.find(action ? { action } : {})
    .sort({ createdAt: -1 })
    .limit(100)
    .populate({ path: 'route', select: 'from to', populate: { path: 'from to', select: 'name' } })
    .populate('user', 'name email');
  res.json({ ok: true, count: reports.length, reports: reports.map(serializeReport) });
}));

module.exports = router;
