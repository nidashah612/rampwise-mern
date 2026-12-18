// NEW FEATURE (Assignment 3): multi-stop trip planner.
// Chains open route segments (optionally through a chosen stop) using Dijkstra,
// respecting the user's mobility needs on every segment.
const express = require('express');
const Route = require('../models/Route');
const Building = require('../models/Building');
const { HttpError, asyncHandler } = require('../lib/http');
const { tripInput } = require('../lib/validate');
const { planPath, matchesNeeds, minutesFor, rawMinutes, isStepFree } = require('../lib/travel');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const { from, to, via, ...needs } = tripInput(req.query);
  const stops = via ? [from, via, to] : [from, to];

  const buildings = await Building.find({ _id: { $in: stops } });
  if (buildings.length !== stops.length) throw new HttpError(404, 'One of the chosen buildings no longer exists.');
  const names = new Map(buildings.map((b) => [String(b._id), b.name]));
  const place = (id) => ({ id, name: names.get(id) || 'Unknown building' });

  const open = await Route.find({ status: 'open' }).populate('from to', 'name');
  const usable = open.filter((r) => matchesNeeds(r, needs));

  const legs = [];
  for (let i = 0; i < stops.length - 1; i += 1) {
    const part = planPath(usable, stops[i], stops[i + 1], needs.pace);
    if (!part) {
      return res.json({
        ok: true,
        trip: null,
        message: `No open path from ${place(stops[i]).name} to ${place(stops[i + 1]).name} matches these needs.`,
      });
    }
    legs.push(...part);
  }

  const total = legs.reduce((sum, l) => sum + rawMinutes(l.route, needs.pace), 0);
  res.json({
    ok: true,
    trip: {
      stops: stops.map(place),
      totalDistanceM: legs.reduce((sum, l) => sum + l.route.distanceM, 0),
      totalMinutes: Math.max(1, Math.ceil(total)),
      stepFreeAllTheWay: legs.every((l) => isStepFree(l.route)),
      legs: legs.map((l) => ({
        routeId: String(l.route._id),
        from: { id: l.fromId, name: l.route.from._id.equals(l.fromId) ? l.route.from.name : l.route.to.name },
        to: { id: l.toId, name: l.route.to._id.equals(l.toId) ? l.route.to.name : l.route.from.name },
        distanceM: l.route.distanceM,
        steps: l.route.steps,
        slope: l.route.slope,
        hasLift: l.route.hasLift,
        covered: l.route.covered,
        minutes: minutesFor(l.route, needs.pace),
      })),
    },
  });
}));

module.exports = router;
