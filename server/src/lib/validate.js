// Server-side validation. Every value is checked for type, range and allowed
// values before it reaches MongoDB, so objects such as { "$ne": "" } can never
// be injected into a query.
const { HttpError } = require('./http');
const { PACES } = require('./travel');

const SLOPES = ['flat', 'gentle', 'steep'];
const SORTS = ['fastest', 'accessible'];

const isId = (v) => typeof v === 'string' && /^[a-f0-9]{24}$/i.test(v);

function toInt(v) {
  if (typeof v === 'number') return Number.isInteger(v) ? v : NaN;
  if (typeof v === 'string' && /^\d{1,6}$/.test(v.trim())) return Number(v.trim());
  return NaN;
}

function toBool(v) {
  if (v === true || v === 'true' || v === '1' || v === 1) return true;
  if (v === undefined || v === null || v === '' || v === false || v === 'false' || v === '0' || v === 0) return false;
  return null;
}

function fail(fields) {
  if (Object.keys(fields).length) throw new HttpError(422, 'Please fix the highlighted fields.', fields);
}

function pair(src, fields, out) {
  if (!isId(src.from)) fields.from = 'Choose a starting building.'; else out.from = src.from;
  if (!isId(src.to)) fields.to = 'Choose a destination building.'; else out.to = src.to;
  if (out.from && out.to && out.from === out.to) fields.to = 'Start and destination must be different.';
}

function needs(src, fields, out) {
  const pace = src.pace ?? 'normal';
  if (typeof pace !== 'string' || !Object.hasOwn(PACES, pace)) fields.pace = 'Pace must be slow, normal or fast.';
  else out.pace = pace;
  for (const k of ['stepFree', 'covered', 'avoidSteep']) {
    const b = toBool(src[k]);
    if (b === null) fields[k] = 'Must be true or false.'; else out[k] = b;
  }
  if (src.maxDistance !== undefined && src.maxDistance !== '') {
    const m = toInt(src.maxDistance);
    if (!(m >= 10 && m <= 2000)) fields.maxDistance = 'Maximum distance must be from 10 to 2000 metres.';
    else out.maxDistance = m;
  }
}

function searchInput(q = {}) {
  const fields = {}; const out = {};
  pair(q, fields, out);
  needs(q, fields, out);
  const sort = q.sort ?? 'fastest';
  if (typeof sort !== 'string' || !SORTS.includes(sort)) fields.sort = 'Sort must be fastest or accessible.';
  else out.sort = sort;
  fail(fields);
  return out;
}

function tripInput(q = {}) {
  const fields = {}; const out = {};
  pair(q, fields, out);
  needs(q, fields, out);
  if (q.via !== undefined && q.via !== '') {
    if (!isId(q.via)) fields.via = 'Choose a stop from the list.';
    else if (q.via === out.from || q.via === out.to) fields.via = 'The stop must be different from the start and destination.';
    else out.via = q.via;
  }
  fail(fields);
  return out;
}

function routeInput(body = {}) {
  const fields = {}; const out = {};
  pair(body, fields, out);
  const d = toInt(body.distanceM);
  if (!(d >= 10 && d <= 2000)) fields.distanceM = 'Distance must be a whole number from 10 to 2000 metres.'; else out.distanceM = d;
  const s = toInt(body.steps ?? 0);
  if (!(s >= 0 && s <= 200)) fields.steps = 'Steps must be a whole number from 0 to 200.'; else out.steps = s;
  if (!SLOPES.includes(body.slope)) fields.slope = 'Slope must be flat, gentle or steep.'; else out.slope = body.slope;
  for (const k of ['hasLift', 'covered']) {
    const b = toBool(body[k]);
    if (b === null) fields[k] = 'Must be true or false.'; else out[k] = b;
  }
  fail(fields);
  return out;
}

function reasonInput(body = {}) {
  const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  if (reason.length < 10 || reason.length > 200) {
    throw new HttpError(422, 'Please fix the highlighted fields.', { reason: 'Please describe the problem in 10 to 200 characters.' });
  }
  return reason;
}

function buildingInput(body = {}) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (name.length < 2 || name.length > 60) throw new HttpError(422, 'Please fix the highlighted fields.', { name: 'Name must be 2 to 60 characters.' });
  return { name };
}

module.exports = { isId, searchInput, tripInput, routeInput, reasonInput, buildingInput, SLOPES };
