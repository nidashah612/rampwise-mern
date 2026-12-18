// Summary view: accessibility overview of the whole campus network.
const express = require('express');
const Route = require('../models/Route');
const Building = require('../models/Building');
const Report = require('../models/Report');
const { asyncHandler } = require('../lib/http');
const { serializeRoute } = require('../lib/serialize');

const router = express.Router();
const flag = (expr) => ({ $sum: { $cond: [expr, 1, 0] } });
const STEP_FREE = { $or: [{ $eq: ['$steps', 0] }, { $eq: ['$hasLift', true] }] };

router.get('/', asyncHandler(async (req, res) => {
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [totalsRows, perBuilding, buildings, closed, reportsThisWeek] = await Promise.all([
    Route.aggregate([{
      $group: {
        _id: null,
        total: { $sum: 1 },
        closed: flag({ $eq: ['$status', 'closed'] }),
        stepFree: flag(STEP_FREE),
        covered: flag({ $eq: ['$covered', true] }),
        steep: flag({ $eq: ['$slope', 'steep'] }),
      },
    }]),
    Route.aggregate([
      { $match: { status: 'open' } },
      { $project: { ends: ['$from', '$to'], stepFree: STEP_FREE } },
      { $unwind: '$ends' },
      { $group: { _id: '$ends', open: { $sum: 1 }, stepFree: flag('$stepFree') } },
    ]),
    Building.find().sort({ name: 1 }),
    Route.find({ status: 'closed' }).sort({ 'closure.closedAt': -1 }).populate('from to', 'name'),
    Report.countDocuments({ action: 'close', createdAt: { $gte: weekAgo } }),
  ]);

  const counts = new Map(perBuilding.map((r) => [String(r._id), r]));
  const totals = totalsRows[0] || { total: 0, closed: 0, stepFree: 0, covered: 0, steep: 0 };
  delete totals._id;

  res.json({
    ok: true,
    totals: { ...totals, open: totals.total - totals.closed, reportsThisWeek },
    buildings: buildings.map((b) => {
      const c = counts.get(String(b._id)) || { open: 0, stepFree: 0 };
      return { id: String(b._id), name: b.name, openConnections: c.open, stepFreeConnections: c.stepFree };
    }),
    closedRoutes: closed.map((r) => serializeRoute(r, req.user)),
  });
}));

module.exports = router;
