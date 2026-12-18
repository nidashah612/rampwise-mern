const express = require('express');
const Route = require('../models/Route');
const Building = require('../models/Building');
const Report = require('../models/Report');
const { HttpError, asyncHandler } = require('../lib/http');
const { isId, searchInput, routeInput, reasonInput } = require('../lib/validate');
const { rawMinutes, effectiveSteps, SLOPE_RANK } = require('../lib/travel');
const { serializeRoute } = require('../lib/serialize');
const { requireAuth, canModifyRoute, methodNotAllowed } = require('../middleware/auth');

const router = express.Router();
const POP = { path: 'from to', select: 'name' };

router.param('id', (req, res, next, id) => (isId(id) ? next() : next(new HttpError(400, 'Invalid route id.'))));

async function findRoute(id) {
  const route = await Route.findById(id).populate(POP);
  if (!route) throw new HttpError(404, 'Route not found.');
  return route;
}

async function assertBuildingsExist(from, to) {
  const n = await Building.countDocuments({ _id: { $in: [from, to] } });
  if (n !== 2) throw new HttpError(422, 'Please fix the highlighted fields.', { from: 'Choose buildings from the list.' });
}

function ownerOrAdmin(req, route) {
  if (!canModifyRoute(req.user, route)) {
    throw new HttpError(403, route.owner ? 'You can only change routes you created.' : 'Sample routes can only be changed by an administrator.');
  }
}

// GET  /api/routes?from=&to=&pace=&stepFree=&covered=&avoidSteep=&maxDistance=&sort=
// POST /api/routes
router.route('/')
  .get(asyncHandler(async (req, res) => {
    const { from, to, sort, ...needs } = searchInput(req.query);
    const and = [{ $or: [{ from, to }, { from: to, to: from }] }];
    if (needs.stepFree) and.push({ $or: [{ steps: 0 }, { hasLift: true }] });
    if (needs.covered) and.push({ covered: true });
    if (needs.avoidSteep) and.push({ slope: { $ne: 'steep' } });
    if (needs.maxDistance) and.push({ distanceM: { $lte: needs.maxDistance } });

    const routes = await Route.find({ $and: and }).populate(POP);
    const cmp = sort === 'accessible'
      ? (a, b) => effectiveSteps(a) - effectiveSteps(b) || SLOPE_RANK[a.slope] - SLOPE_RANK[b.slope] || a.distanceM - b.distanceM
      : (a, b) => rawMinutes(a, needs.pace) - rawMinutes(b, needs.pace);
    routes.sort((a, b) => (a.status === 'closed') - (b.status === 'closed') || cmp(a, b));
    res.json({ ok: true, count: routes.length, routes: routes.map((r) => serializeRoute(r, req.user, needs.pace)) });
  }))
  .post(requireAuth, asyncHandler(async (req, res) => {
    const data = routeInput(req.body);
    await assertBuildingsExist(data.from, data.to);
    const route = await Route.create({ ...data, owner: req.user._id });
    await route.populate(POP);
    res.status(201).location(`/api/routes/${route._id}`).json({ ok: true, route: serializeRoute(route, req.user) });
  }))
  .all(methodNotAllowed);

// GET /api/routes/mine  (routes created by the logged-in user)
router.get('/mine', requireAuth, asyncHandler(async (req, res) => {
  const routes = await Route.find({ owner: req.user._id }).sort({ createdAt: -1 }).populate(POP);
  res.json({ ok: true, count: routes.length, routes: routes.map((r) => serializeRoute(r, req.user)) });
}));

// GET / PUT / DELETE /api/routes/:id
router.route('/:id')
  .get(asyncHandler(async (req, res) => {
    res.json({ ok: true, route: serializeRoute(await findRoute(req.params.id), req.user) });
  }))
  .put(requireAuth, asyncHandler(async (req, res) => {
    const route = await findRoute(req.params.id);
    ownerOrAdmin(req, route);
    const data = routeInput(req.body);
    await assertBuildingsExist(data.from, data.to);
    route.set(data);
    await route.save();
    await route.populate(POP);
    res.json({ ok: true, route: serializeRoute(route, req.user) });
  }))
  .delete(requireAuth, asyncHandler(async (req, res) => {
    const route = await findRoute(req.params.id);
    ownerOrAdmin(req, route);
    await Report.deleteMany({ route: route._id }); // same effect as ON DELETE CASCADE in A2
    await route.deleteOne();
    res.json({ ok: true, message: 'Route deleted.' });
  }))
  .all(methodNotAllowed);

// POST   /api/routes/:id/closure   report a route closed (any logged-in user)
// DELETE /api/routes/:id/closure   reopen (reporter, route owner or admin)
router.route('/:id/closure')
  .post(requireAuth, asyncHandler(async (req, res) => {
    await findRoute(req.params.id);
    const reason = reasonInput(req.body);
    // Conditional update is atomic, so two people cannot close the same route at once.
    const updated = await Route.findOneAndUpdate(
      { _id: req.params.id, status: 'open' },
      { $set: { status: 'closed', closure: { reason, closedBy: req.user._id, closedAt: new Date() } } },
      { new: true },
    ).populate(POP);
    if (!updated) throw new HttpError(409, 'This route is already reported as closed.');
    try {
      await Report.create({ route: updated._id, action: 'close', reason, user: req.user._id });
    } catch (err) {
      await Route.updateOne({ _id: updated._id }, { $set: { status: 'open', closure: null } }); // undo
      throw err;
    }
    res.status(201).json({ ok: true, route: serializeRoute(updated, req.user) });
  }))
  .delete(requireAuth, asyncHandler(async (req, res) => {
    const route = await findRoute(req.params.id);
    if (route.status !== 'closed') throw new HttpError(409, 'This route is already open.');
    if (!serializeRoute(route, req.user).canReopen) {
      throw new HttpError(403, 'Only the person who reported it, the route owner or an administrator can reopen this route.');
    }
    const updated = await Route.findOneAndUpdate(
      { _id: route._id, status: 'closed' },
      { $set: { status: 'open', closure: null } },
      { new: true },
    ).populate(POP);
    if (!updated) throw new HttpError(409, 'This route is already open.');
    await Report.create({ route: route._id, action: 'reopen', user: req.user._id });
    res.json({ ok: true, route: serializeRoute(updated, req.user) });
  }))
  .all(methodNotAllowed);

module.exports = router;
