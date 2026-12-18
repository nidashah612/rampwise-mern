// Integration tests: real Express app + in-memory MongoDB.
// Run with: npm test   (first run downloads a MongoDB binary)
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-only-secret-that-is-long-enough-for-hs256-signing';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const { seed } = require('../src/seed');
const Route = require('../src/models/Route');

const H = { 'X-Requested-With': 'RampWise' };
const PW = { admin: 'AdminPass123', demo: 'DemoPass123', user: 'Password123' };
let mongo; let app; let B;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  const seeded = await seed({ adminPassword: PW.admin, demoPassword: PW.demo });
  B = Object.fromEntries(Object.entries(seeded.buildings).map(([k, v]) => [k, String(v)]));
  app = createApp();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

async function signUp(name, email) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/register').set(H).send({ name, email, password: PW.user });
  expect(res.status).toBe(201);
  return agent;
}
async function logIn(email, password) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').set(H).send({ email, password });
  expect(res.status).toBe(200);
  return agent;
}
const validRoute = () => ({ from: B.Library, to: B['Sports Complex'], distanceM: 320, steps: 0, slope: 'flat', hasLift: false, covered: true });

describe('Search and validation (carried over from Assignment 2)', () => {
  test('1. search with no buildings -> 422 with field errors', async () => {
    const res = await request(app).get('/api/routes');
    expect(res.status).toBe(422);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.fields).toHaveProperty('from');
    expect(res.body.error.fields).toHaveProperty('to');
  });

  test('2. valid search -> 200 with minutes, closed routes last', async () => {
    const res = await request(app).get(`/api/routes?from=${B['Science Block']}&to=${B.Engineering}&pace=slow`);
    expect(res.status).toBe(200);
    expect(res.body.count).toBe(2);
    expect(res.body.routes[0].status).toBe('open');
    expect(res.body.routes[1].status).toBe('closed');
    expect(res.body.routes[0].minutes).toBeGreaterThan(0);
  });

  test('3. operator injection in query string -> 422, never reaches MongoDB', async () => {
    const res = await request(app).get(`/api/routes?from[$ne]=x&to=${B.Library}`);
    expect(res.status).toBe(422);
  });

  test('4. unknown sort value -> 422', async () => {
    const res = await request(app).get(`/api/routes?from=${B.Library}&to=${B['Science Block']}&sort=1;DROP`);
    expect(res.status).toBe(422);
    expect(res.body.error.fields).toHaveProperty('sort');
  });

  test('5. step-free filter + accessible sort', async () => {
    const res = await request(app).get(`/api/routes?from=${B.Library}&to=${B['Science Block']}&stepFree=1&sort=accessible`);
    expect(res.status).toBe(200);
    expect(res.body.routes.every((r) => r.steps === 0 || r.hasLift)).toBe(true);
  });

  test('6. malformed id -> 400, unknown id -> 404', async () => {
    expect((await request(app).get('/api/routes/not-an-id')).status).toBe(400);
    expect((await request(app).get(`/api/routes/${'a'.repeat(24)}`)).status).toBe(404);
  });
});

describe('Authentication', () => {
  test('7. register ignores a requested admin role', async () => {
    const res = await request(app).post('/api/auth/register').set(H)
      .send({ name: 'Sneaky', email: 'sneaky@test.dev', password: PW.user, role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    expect(res.body.user).not.toHaveProperty('passwordHash');
  });

  test('8. duplicate email -> 409, weak password -> 422', async () => {
    const dup = await request(app).post('/api/auth/register').set(H).send({ name: 'Again', email: 'SNEAKY@test.dev', password: PW.user });
    expect(dup.status).toBe(409);
    const weak = await request(app).post('/api/auth/register').set(H).send({ name: 'Weak', email: 'weak@test.dev', password: 'short' });
    expect(weak.status).toBe(422);
    expect(weak.body.error.fields).toHaveProperty('password');
  });

  test('9. wrong password -> 401 with a generic message', async () => {
    const res = await request(app).post('/api/auth/login').set(H).send({ email: 'admin@rampwise.test', password: 'wrongPass1' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Email or password is incorrect.');
  });

  test('10. session cookie is HttpOnly; logout clears it', async () => {
    const agent = request.agent(app);
    const login = await agent.post('/api/auth/login').set(H).send({ email: 'student@rampwise.test', password: PW.demo });
    expect(login.headers['set-cookie'][0]).toMatch(/HttpOnly/i);
    expect((await agent.get('/api/auth/me')).body.user.email).toBe('student@rampwise.test');
    await agent.post('/api/auth/logout').set(H);
    expect((await agent.get('/api/auth/me')).body.user).toBeNull();
  });
});

describe('Route CRUD with ownership and roles', () => {
  let alice; let bob; let admin; let aliceRouteId; let seeded;

  beforeAll(async () => {
    alice = await signUp('Alice', 'alice@test.dev');
    bob = await signUp('Bob', 'bob@test.dev');
    admin = await logIn('admin@rampwise.test', PW.admin);
    seeded = await Route.findOne({ owner: null, status: 'open' }).lean();
  });

  test('11. create while logged out -> 401', async () => {
    expect((await request(app).post('/api/routes').set(H).send(validRoute())).status).toBe(401);
  });

  test('12. create without the security header -> 403 (CSRF defence)', async () => {
    expect((await alice.post('/api/routes').send(validRoute())).status).toBe(403);
  });

  test('13. invalid route (same building, 5 m) -> 422 with field messages', async () => {
    const res = await alice.post('/api/routes').set(H).send({ ...validRoute(), to: B.Library, distanceM: 5 });
    expect(res.status).toBe(422);
    expect(res.body.error.fields).toHaveProperty('to');
    expect(res.body.error.fields).toHaveProperty('distanceM');
  });

  test('14. create valid route -> 201, owner can update -> 200', async () => {
    const created = await alice.post('/api/routes').set(H).send(validRoute());
    expect(created.status).toBe(201);
    expect(created.body.route.canEdit).toBe(true);
    aliceRouteId = created.body.route.id;
    const updated = await alice.put(`/api/routes/${aliceRouteId}`).set(H).send({ ...validRoute(), distanceM: 330 });
    expect(updated.status).toBe(200);
    expect(updated.body.route.distanceM).toBe(330);
  });

  test("15. another user cannot edit or delete Alice's route -> 403", async () => {
    expect((await bob.put(`/api/routes/${aliceRouteId}`).set(H).send(validRoute())).status).toBe(403);
    expect((await bob.delete(`/api/routes/${aliceRouteId}`).set(H)).status).toBe(403);
  });

  test('16. normal user cannot delete a seeded route -> 403', async () => {
    expect((await bob.delete(`/api/routes/${seeded._id}`).set(H)).status).toBe(403);
  });

  test('17. admin can edit a seeded route -> 200', async () => {
    const res = await admin.put(`/api/routes/${seeded._id}`).set(H).send({
      from: String(seeded.from), to: String(seeded.to), distanceM: seeded.distanceM + 5,
      steps: seeded.steps, slope: seeded.slope, hasLift: seeded.hasLift, covered: seeded.covered,
    });
    expect(res.status).toBe(200);
  });

  test('18. GET /routes/mine returns only my routes', async () => {
    const res = await alice.get('/api/routes/mine');
    expect(res.status).toBe(200);
    expect(res.body.routes.map((r) => r.id)).toEqual([aliceRouteId]);
  });

  describe('Closures', () => {
    test('19. short reason -> 422', async () => {
      expect((await bob.post(`/api/routes/${aliceRouteId}/closure`).set(H).send({ reason: 'bad' })).status).toBe(422);
    });

    test('20. report closed -> 201; reason with <script> is stored as plain text', async () => {
      const reason = 'Puddle <script>alert(1)</script> blocks ramp';
      const res = await alice.post(`/api/routes/${aliceRouteId}/closure`).set(H).send({ reason });
      expect(res.status).toBe(201);
      expect(res.body.route.status).toBe('closed');
      expect(res.body.route.closure.reason).toBe(reason);
    });

    test('21. reporting an already closed route -> 409', async () => {
      expect((await bob.post(`/api/routes/${aliceRouteId}/closure`).set(H).send({ reason: 'Still blocked by water' })).status).toBe(409);
    });

    test('22. a different user cannot reopen it -> 403', async () => {
      expect((await bob.delete(`/api/routes/${aliceRouteId}/closure`).set(H)).status).toBe(403);
    });

    test('23. admin can reopen a seeded closure (impossible in A2) -> 200', async () => {
      const closed = await Route.findOne({ owner: null, status: 'closed' }).lean();
      const res = await admin.delete(`/api/routes/${closed._id}/closure`).set(H);
      expect(res.status).toBe(200);
      expect(res.body.route.status).toBe('open');
    });

    test('24. report log is admin-only', async () => {
      expect((await request(app).get('/api/reports')).status).toBe(401);
      expect((await bob.get('/api/reports')).status).toBe(403);
      const res = await admin.get('/api/reports?action=close');
      expect(res.status).toBe(200);
      expect(res.body.count).toBeGreaterThanOrEqual(1);
    });
  });

  test('25. admin-only building creation: user 403, admin 201, duplicate 409', async () => {
    expect((await bob.post('/api/buildings').set(H).send({ name: 'Hostel A' })).status).toBe(403);
    expect((await admin.post('/api/buildings').set(H).send({ name: 'Hostel A' })).status).toBe(201);
    expect((await admin.post('/api/buildings').set(H).send({ name: 'Hostel A' })).status).toBe(409);
  });

  test('26. owner deletes own route -> 200, then 404', async () => {
    expect((await alice.delete(`/api/routes/${aliceRouteId}`).set(H)).status).toBe(200);
    expect((await request(app).get(`/api/routes/${aliceRouteId}`)).status).toBe(404);
  });

  test('27. unsupported method -> 405', async () => {
    expect((await admin.patch('/api/routes').set(H).send({})).status).toBe(405);
  });
});

describe('Trip planner (new feature)', () => {
  test('28. Library to Sports Complex needs several segments -> 200', async () => {
    const res = await request(app).get(`/api/trips?from=${B.Library}&to=${B['Sports Complex']}`);
    expect(res.status).toBe(200);
    const { legs } = res.body.trip;
    expect(legs.length).toBeGreaterThanOrEqual(2);
    expect(legs[0].from.id).toBe(B.Library);
    expect(legs[legs.length - 1].to.id).toBe(B['Sports Complex']);
  });

  test('29. step-free trip uses only step-free segments', async () => {
    const res = await request(app).get(`/api/trips?from=${B.Library}&to=${B['Sports Complex']}&stepFree=1`);
    expect(res.status).toBe(200);
    expect(res.body.trip.stepFreeAllTheWay).toBe(true);
    expect(res.body.trip.legs.every((l) => l.steps === 0 || l.hasLift)).toBe(true);
  });

  test('30. trip through a chosen stop passes through it', async () => {
    const res = await request(app).get(`/api/trips?from=${B.Library}&via=${B.Engineering}&to=${B['Sports Complex']}`);
    expect(res.status).toBe(200);
    expect(res.body.trip.legs.some((l) => l.to.id === B.Engineering)).toBe(true);
  });

  test('31. impossible needs -> 200 with trip null (empty state)', async () => {
    const res = await request(app).get(`/api/trips?from=${B.Library}&to=${B['Sports Complex']}&covered=1`);
    expect(res.status).toBe(200);
    expect(res.body.trip).toBeNull();
  });

  test('32. stop equal to start -> 422', async () => {
    const res = await request(app).get(`/api/trips?from=${B.Library}&via=${B.Library}&to=${B.Engineering}`);
    expect(res.status).toBe(422);
    expect(res.body.error.fields).toHaveProperty('via');
  });
});

describe('Summary view', () => {
  test('33. stats -> totals and per-building counts', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body.totals.total).toBeGreaterThanOrEqual(10);
    expect(res.body.buildings.length).toBeGreaterThanOrEqual(6);
    expect(res.body.buildings[0]).toHaveProperty('stepFreeConnections');
  });
});
