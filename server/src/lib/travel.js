// Walking-time model and the multi-stop trip planner (new in Assignment 3).
const PACES = { slow: 40, normal: 60, fast: 80 }; // metres per minute
const SLOPE_PENALTY = { flat: 0, gentle: 0.5, steep: 2 }; // extra minutes per segment
const SLOPE_RANK = { flat: 0, gentle: 1, steep: 2 };

const effectiveSteps = (r) => (r.hasLift ? 0 : r.steps);
const isStepFree = (r) => r.steps === 0 || r.hasLift;
const idOf = (v) => String(v && v._id ? v._id : v);

function rawMinutes(r, pace = 'normal') {
  return r.distanceM / PACES[pace] + SLOPE_PENALTY[r.slope] + effectiveSteps(r) * 0.05;
}
const minutesFor = (r, pace) => Math.max(1, Math.ceil(rawMinutes(r, pace)));

function matchesNeeds(r, needs) {
  return (!needs.stepFree || isStepFree(r))
    && (!needs.covered || r.covered)
    && (!needs.avoidSteep || r.slope !== 'steep')
    && (!needs.maxDistance || r.distanceM <= needs.maxDistance);
}

// Dijkstra over route segments (each segment can be walked both ways).
// Returns an ordered list of legs, or null when the destination cannot be reached.
function planPath(routes, startId, endId, pace) {
  const adj = new Map();
  const add = (a, b, route) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push({ to: b, route, cost: rawMinutes(route, pace) });
  };
  for (const r of routes) {
    add(idOf(r.from), idOf(r.to), r);
    add(idOf(r.to), idOf(r.from), r);
  }

  const dist = new Map([[startId, 0]]);
  const prev = new Map();
  const done = new Set();
  for (;;) {
    let u = null;
    let best = Infinity;
    for (const [node, d] of dist) if (!done.has(node) && d < best) { best = d; u = node; }
    if (u === null) return null;
    if (u === endId) break;
    done.add(u);
    for (const e of adj.get(u) || []) {
      const nd = best + e.cost;
      if (nd < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, nd);
        prev.set(e.to, { from: u, route: e.route });
      }
    }
  }

  const legs = [];
  for (let cur = endId; cur !== startId;) {
    const p = prev.get(cur);
    legs.unshift({ fromId: p.from, toId: cur, route: p.route });
    cur = p.from;
  }
  return legs;
}

module.exports = { PACES, SLOPE_RANK, rawMinutes, minutesFor, matchesNeeds, planPath, effectiveSteps, isStepFree, idOf };
