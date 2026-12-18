// Demo data: the same 6 buildings and 10 sample routes idea as Assignment 2
// (one already closed), plus an admin, a demo student and one demo-owned route.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const User = require('./models/User');
const Building = require('./models/Building');
const Route = require('./models/Route');
const Report = require('./models/Report');

const BUILDINGS = ['Library', 'Science Block', 'Engineering', 'Admin Block', 'Cafeteria', 'Sports Complex'];

// [from, to, distanceM, steps, slope, hasLift, covered, closedReason?]
const ROUTES = [
  ['Library', 'Science Block', 220, 0, 'flat', false, true],
  ['Library', 'Science Block', 180, 12, 'gentle', false, false],
  ['Science Block', 'Engineering', 300, 0, 'gentle', true, true, 'Lift out of service for repairs until Friday.'],
  ['Science Block', 'Engineering', 350, 0, 'steep', false, false],
  ['Library', 'Admin Block', 150, 0, 'flat', false, true],
  ['Admin Block', 'Cafeteria', 200, 4, 'flat', false, false],
  ['Admin Block', 'Cafeteria', 260, 0, 'gentle', false, true],
  ['Cafeteria', 'Sports Complex', 400, 0, 'gentle', false, false],
  ['Engineering', 'Sports Complex', 280, 20, 'steep', false, false],
  ['Library', 'Cafeteria', 500, 0, 'flat', false, true],
];

async function seed({ adminPassword, demoPassword }) {
  await Promise.all([User, Building, Route, Report].map((M) => M.deleteMany({})));
  await Promise.all([User, Building, Route, Report].map((M) => M.init())); // build unique indexes

  const buildings = await Building.insertMany(BUILDINGS.map((name) => ({ name })));
  const id = Object.fromEntries(buildings.map((b) => [b.name, b._id]));

  const [admin, demo] = await User.insertMany([
    { name: 'Campus Admin', email: 'admin@rampwise.test', role: 'admin', passwordHash: await bcrypt.hash(adminPassword, 10) },
    { name: 'Demo Student', email: 'student@rampwise.test', role: 'user', passwordHash: await bcrypt.hash(demoPassword, 10) },
  ]);

  await Route.insertMany([
    ...ROUTES.map(([from, to, distanceM, steps, slope, hasLift, covered, closed]) => ({
      from: id[from], to: id[to], distanceM, steps, slope, hasLift, covered,
      status: closed ? 'closed' : 'open',
      closure: closed ? { reason: closed, closedBy: null, closedAt: new Date() } : null,
      owner: null,
    })),
    { from: id.Engineering, to: id.Cafeteria, distanceM: 420, steps: 0, slope: 'gentle', hasLift: false, covered: true, owner: demo._id },
  ]);

  return { buildings: id, admin, demo };
}

if (require.main === module) {
  const config = require('./config');
  (async () => {
    if (!process.argv.includes('--reset')) {
      console.log('This wipes the database. Run: npm run seed  (node src/seed.js --reset)');
      process.exit(1);
    }
    if (!config.mongoUri) throw new Error('MONGODB_URI is not set (see .env.example).');
    const random = () => `${crypto.randomBytes(9).toString('base64url')}7a`;
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || random();
    const demoPassword = process.env.SEED_DEMO_PASSWORD || random();
    await mongoose.connect(config.mongoUri);
    await seed({ adminPassword, demoPassword });
    console.log('Seeded 6 buildings, 11 routes (1 closed), 2 users.');
    console.log(`  admin@rampwise.test   / ${process.env.SEED_ADMIN_PASSWORD ? '(SEED_ADMIN_PASSWORD)' : adminPassword}`);
    console.log(`  student@rampwise.test / ${process.env.SEED_DEMO_PASSWORD ? '(SEED_DEMO_PASSWORD)' : demoPassword}`);
    await mongoose.disconnect();
  })().catch((err) => { console.error(err.message); process.exit(1); });
}

module.exports = { seed };
