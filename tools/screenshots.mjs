// Captures the real screenshots for the report from the RUNNING app.
// 1) API on :5000 and client on :5173 must be running, database seeded.
// 2) SEED_ADMIN_PASSWORD=... npm run screenshots
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:5173';
const PASS = process.env.SEED_ADMIN_PASSWORD;
const OUT = new URL('../docs/screenshots/', import.meta.url).pathname;
if (!PASS) { console.error('Set SEED_ADMIN_PASSWORD to the admin password printed by npm run seed.'); process.exit(1); }
mkdirSync(OUT, { recursive: true });

const shot = (page, name) => page.screenshot({ path: `${OUT}${name}.png`, fullPage: true }).then(() => console.log('saved', name));
const pick = (page, label, option) => page.getByLabel(label, { exact: true }).selectOption({ label: option });

const browser = await chromium.launch();

// Desktop context
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await ctx.newPage();
await page.goto(BASE);
await page.getByRole('combobox', { name: 'From', exact: true }).waitFor();

// 5: server/client validation messages (submit empty form)
await page.getByRole('button', { name: 'Find routes' }).click();
await page.getByText('Choose where you are.').waitFor();
await shot(page, 'validation');

// 1a: desktop search results
await pick(page, 'From', 'Library');
await pick(page, 'To', 'Science Block');
await page.getByRole('button', { name: 'Find routes' }).click();
await page.getByText('routes found.').waitFor();
await shot(page, 'find-desktop');

// 2: trip planner, step-free
await page.goto(`${BASE}/trip`);
await pick(page, 'Start', 'Library');
await pick(page, 'Destination', 'Sports Complex');
await page.getByLabel('Step-free only', { exact: false }).check();
await page.getByRole('button', { name: 'Plan trip' }).click();
await page.getByText('Trip found').waitFor();
await shot(page, 'trip-planner');

// 3: summary
await page.goto(`${BASE}/summary`);
await page.getByText('Campus accessibility summary').waitFor();
await shot(page, 'summary');

// 4: admin (log in, create + reopen one closure so the log has rows)
await page.goto(`${BASE}/login`);
await page.getByLabel('Email').fill('admin@rampwise.test');
await page.getByLabel('Password').fill(PASS);
await page.getByRole('button', { name: 'Log in', exact: true }).click();
await page.getByText('Campus Admin').waitFor();
await pick(page, 'From', 'Library');
await pick(page, 'To', 'Science Block');
await page.getByRole('button', { name: 'Find routes' }).click();
await page.getByText('routes found.').waitFor();
await page.getByRole('button', { name: 'Report blocked' }).first().click();
await page.getByLabel('What is blocking this route?').fill('Wet floor and puddle at the ramp entrance');
await page.getByRole('button', { name: 'Report closed' }).click();
await page.getByText('Route reported as closed.').waitFor();
await page.getByRole('button', { name: 'Reopen' }).first().click();
await page.getByText('Route reopened.').waitFor();
await page.goto(`${BASE}/admin`);
await page.getByText('Closure reports').waitFor();
await page.getByRole('cell', { name: 'Reopened' }).first().waitFor();
await shot(page, 'admin');
await ctx.close();

// 1b: mobile
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
const m = await mctx.newPage();
await m.goto(BASE);
await pick(m, 'From', 'Library');
await pick(m, 'To', 'Science Block');
await m.getByRole('button', { name: 'Find routes' }).click();
await m.getByText('routes found.').waitFor();
await shot(m, 'find-mobile');

await browser.close();
console.log('\nAlso save a screenshot of the npm test terminal output as docs/screenshots/tests.png');
console.log('Then run: npm run report');
