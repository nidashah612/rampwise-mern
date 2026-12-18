const { minutesFor, idOf } = require('./travel');

const building = (b) => (b && b.name ? { id: idOf(b), name: b.name } : { id: idOf(b), name: 'Unknown building' });

// canEdit / canReopen let the React client show only the actions the server will allow.
function serializeRoute(r, user, pace = 'normal') {
  const uid = user ? String(user._id) : null;
  const admin = user?.role === 'admin';
  const owner = r.owner ? idOf(r.owner) : null;
  const closedBy = r.closure?.closedBy ? idOf(r.closure.closedBy) : null;
  return {
    id: String(r._id),
    from: building(r.from),
    to: building(r.to),
    distanceM: r.distanceM,
    steps: r.steps,
    slope: r.slope,
    hasLift: r.hasLift,
    covered: r.covered,
    minutes: minutesFor(r, pace),
    status: r.status,
    closure: r.status === 'closed' && r.closure ? { reason: r.closure.reason, closedAt: r.closure.closedAt } : null,
    seeded: !owner,
    mine: !!uid && owner === uid,
    canEdit: !!uid && (admin || owner === uid),
    canReopen: r.status === 'closed' && !!uid && (admin || owner === uid || closedBy === uid),
  };
}

function serializeReport(rep) {
  const r = rep.route;
  return {
    id: String(rep._id),
    action: rep.action,
    reason: rep.reason,
    createdAt: rep.createdAt,
    user: rep.user ? { name: rep.user.name, email: rep.user.email } : null,
    route: r && r.from ? { id: String(r._id), from: building(r.from), to: building(r.to) } : null,
  };
}

module.exports = { building, serializeRoute, serializeReport };
