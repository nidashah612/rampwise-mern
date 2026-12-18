const fs = require('fs');
const path = require('path');
const { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, ShadingType, AlignmentType,
  HeadingLevel, LevelFormat, ImageRun, Footer, PageNumber, BorderStyle, PageBreak } = require('docx');

const TEAL = '0B7A75', LIGHT = 'E3F1F0', GREY = 'F1F5F5', MUTED = '4A6665';
const W = 11906 - 2 * 1080; // content width (A4, 0.75in margins)
const SZ = 19;

const runs = (text, o = {}) => {
  // **bold** and `code` inline markup
  return String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((p) => {
    if (p.startsWith('**')) return new TextRun({ text: p.slice(2, -2), bold: true, size: o.size || SZ, color: o.color, font: 'Arial' });
    if (p.startsWith('`')) return new TextRun({ text: p.slice(1, -1), font: 'Courier New', size: (o.size || SZ) - 1, color: o.color });
    return new TextRun({ text: p, size: o.size || SZ, bold: o.bold, italics: o.italics, color: o.color, font: 'Arial' });
  });
};
const P = (t, o = {}) => new Paragraph({ children: runs(t, o), spacing: { after: o.after ?? 100 }, alignment: o.align });
const H1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(t)] });
const H2 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(t)] });
const B = (t) => new Paragraph({ numbering: { reference: 'bul', level: 0 }, children: runs(t), spacing: { after: 60 } });
const N = (t, ref = 'num') => new Paragraph({ numbering: { reference: ref, level: 0 }, children: runs(t), spacing: { after: 60 } });
const code = (lines) => lines.map((l, i) => new Paragraph({
  shading: { type: ShadingType.CLEAR, fill: GREY, color: 'auto' },
  spacing: { after: i === lines.length - 1 ? 140 : 0 },
  children: [new TextRun({ text: l || ' ', font: 'Courier New', size: 17 })],
}));
const SHOTS = process.argv[2] || path.join(__dirname, '..', 'docs', 'screenshots');
function pngSize(buf) { return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }; }
const fig = (name, caption) => {
  const file = path.join(SHOTS, name + '.png');
  const cap = new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 160 }, children: [new TextRun({ text: caption, italics: true, size: 17, color: MUTED, font: 'Arial' })] });
  if (fs.existsSync(file)) {
    const data = fs.readFileSync(file); const { w, h } = pngSize(data);
    const scale = Math.min(560 / w, 640 / h);
    return [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 40 }, keepNext: true,
      children: [new ImageRun({ type: 'png', data, transformation: { width: Math.round(w * scale), height: Math.round(h * scale) }, altText: { title: caption, description: caption, name: name } })] }), cap];
  }
  console.warn('missing screenshot: ' + name + '.png (placeholder used)');
  return [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 80, after: 40 },
    border: { top: { style: BorderStyle.DASHED, size: 6, color: TEAL, space: 8 }, bottom: { style: BorderStyle.DASHED, size: 6, color: TEAL, space: 8 },
      left: { style: BorderStyle.DASHED, size: 6, color: TEAL, space: 8 }, right: { style: BorderStyle.DASHED, size: 6, color: TEAL, space: 8 } },
    children: [new TextRun({ text: '[ Insert screenshot: ' + name + '.png ]', size: 17, color: MUTED, font: 'Arial' })] }), cap];
};

const border = { style: BorderStyle.SINGLE, size: 4, color: 'C9D6D8' };
const borders = { top: border, bottom: border, left: border, right: border };
function table(head, rows, widths, opts = {}) {
  const total = widths.reduce((a, b) => a + b, 0);
  const cols = widths.map((w) => Math.round((w / total) * W));
  cols[cols.length - 1] += W - cols.reduce((a, b) => a + b, 0);
  const cell = (text, i, isHead, ri) => new TableCell({
    width: { size: cols[i], type: WidthType.DXA }, borders,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    shading: isHead ? { type: ShadingType.CLEAR, fill: TEAL, color: 'auto' }
      : (opts.firstColShade && i === 0) ? { type: ShadingType.CLEAR, fill: LIGHT, color: 'auto' }
      : (ri % 2 ? { type: ShadingType.CLEAR, fill: GREY, color: 'auto' } : undefined),
    children: String(text).split('\n').map((line) => new Paragraph({ spacing: { after: 0 },
      children: runs(line, { size: 17, bold: isHead || (opts.firstColBold && i === 0), color: isHead ? 'FFFFFF' : undefined }) })),
  });
  const rowsOut = [];
  if (head) rowsOut.push(new TableRow({ tableHeader: true, children: head.map((t, i) => cell(t, i, true, 0)) }));
  rows.forEach((r, ri) => rowsOut.push(new TableRow({ cantSplit: true, children: r.map((t, i) => cell(t, i, false, ri)) })));
  return [new Table({ width: { size: W, type: WidthType.DXA }, columnWidths: cols, rows: rowsOut }), new Paragraph({ spacing: { after: 120 }, children: [] })];
}

const c = [];
// ---------- Title ----------
c.push(new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'RampWise', bold: true, size: 52, color: TEAL, font: 'Arial' })] }));
c.push(new Paragraph({ spacing: { after: 40 }, children: [new TextRun({ text: 'Assignment 3: Full-stack MERN application', bold: true, size: 30, font: 'Arial' })] }));
c.push(P('Accessible Campus Route Planner, rebuilt with React, Express and MongoDB, with real accounts, user and admin roles, and a new multi-stop trip planner', { color: MUTED, after: 200 }));
c.push(...table(['Item', 'Details'], [
  ['Name', 'Nida Shah'],
  ['CMS ID', '507819'],
  ['Assigned idea', 'Accessible Campus Route Planner (idea #18: route segments, accessibility attributes, temporary closures and user-selected mobility constraints)'],
  ['Submitted to', 'Dr. Muhammad Khuram Shahzad'],
  ['Due date', 'Friday 11 December 2026'],
  ['GitHub', 'https://github.com/nidashah612/rampwise-php-app (folders assignment1/, assignment2/, assignment3/; tags a1, a2, a3)'],
  ['Assignment 1 live site', 'https://nidashah612.github.io/rampwise-campus-route-planner/'],
  ['Assignment 3 app', '[add deployed URL, or "local demonstration – see section 14"]'],
  ['How to run', 'npm run seed and npm run dev in server/, then npm run dev in client/ (full steps in section 14)'],
], [1, 3], { firstColBold: true, firstColShade: true }));

// ---------- 1 ----------
c.push(H1('1. User and problem (continued from Assignments 1 and 2)'));
c.push(P('The user is unchanged: a student or visitor who has trouble moving around campus, for example a wheelchair user, someone on crutches, or someone pushing a stroller. Ordinary campus maps do not say whether a route has steps, a steep slope, shelter from rain or a broken lift, so people find out a route is blocked only after they arrive.'));
c.push(P('The core workflow is also unchanged: choose a start and destination, set your needs and pace, read the matching routes with walking times, and report a blocked route so that it shows as closed for everyone. Assignment 2 made closures persistent with PHP and SQLite but identified people only by an anonymous browser session, supported only direct routes between two buildings, and had no way to reopen the seeded closure. Assignment 3 removes all three limits.'));

// ---------- 2 ----------
c.push(H1('2. What changed from Assignment 2'));
c.push(...table(['Area', 'Assignment 2', 'Assignment 3'], [
  ['Interface', 'index.php with one app.js file', 'React 18 single-page app (Vite) with reusable components and client-side routing'],
  ['Server', 'PHP endpoints in public/api/*.php', 'Express 4 REST API with routers, middleware and one central error handler'],
  ['Database', 'SQLite through PDO', 'MongoDB through Mongoose schemas, validators and indexes'],
  ['Identity', 'Anonymous session id', 'Registered accounts: bcrypt-hashed passwords, JWT in an HttpOnly cookie'],
  ['Authorisation', 'Session owner only', 'Roles: user and admin. Admin can edit sample routes, reopen any closure, add buildings and read the report log'],
  ['Routing ability', 'Direct routes between two buildings only', 'New Trip planner chains several open routes, with an optional stop on the way'],
  ['Summary', 'None', 'Campus summary view: totals, % step-free, buildings with no step-free connection, current closures'],
  ['Tests', '15 PHP HTTP checks', '33 Jest + Supertest tests against an in-memory MongoDB'],
  ['Kept', '', 'Same error shape, validation rules, sample data, teal design, 600 px and 1024 px breakpoints, skip link, labelled fields, text badges, theme in localStorage only'],
], [1.1, 2, 3]));

// ---------- 3 ----------
c.push(H1('3. Architecture'));
c.push(...table(['React client\n(Vite, React Router)', 'fetch + api() helper\ncookie + X-Requested-With', 'Express API\nrouters + middleware', 'Mongoose\nvalidation + queries', 'MongoDB\n4 collections'], [], [1, 1, 1, 1, 1]));
c.push(P('In development Vite serves the React app on port 5173 and forwards every /api request to Express on port 5000, so the browser sees one origin. In production Express serves the built React files itself. Keeping one origin lets the login cookie use SameSite=Strict without any CORS configuration.'));
c.push(P('Every request passes through the same middleware chain: helmet security headers, a 20 KB JSON body limit, the cookie parser, the CSRF header check for POST/PUT/DELETE, and loadUser, which verifies the JWT and loads the user from the database. Route handlers then validate input, check ownership or role, run the query and return JSON. Any thrown error goes to one error handler that turns it into the standard error shape.'));
c.push(H2('Request flow: log in'));
c.push(N('The Login page sends POST /api/auth/login with email and password.', 'n1'));
c.push(N('The server finds the user by lower-cased email and compares the password with the bcrypt hash. Wrong email and wrong password give the same 401 message, so the response does not reveal which accounts exist.', 'n1'));
c.push(N('On success the server signs a JWT (user id and role, 2-hour expiry) and sets it in an HttpOnly, SameSite=Strict cookie. JavaScript cannot read the token, and nothing is stored in localStorage.', 'n1'));
c.push(N('The React AuthProvider stores the returned user (id, name, email, role) in memory and shows the matching menu items.', 'n1'));
c.push(H2('Request flow: report a route closed'));
c.push(N('A logged-in user opens the report form on a route card and submits a reason.', 'n2'));
c.push(N('The client sends POST /api/routes/:id/closure with the X-Requested-With: RampWise header.', 'n2'));
c.push(N('The server checks the header (403), the login (401), that the route exists (404) and the reason length of 10 to 200 characters (422).', 'n2'));
c.push(N('One conditional update changes the route only if it is still open, so two people cannot close it at once (409 otherwise). A report document is added to the audit log; if that insert fails the route is put back to open.', 'n2'));
c.push(N('The server returns 201 and the updated route; the client reloads the list and announces “Route reported as closed.”', 'n2'));

// ---------- 4 ----------
c.push(H1('4. Data model: PHP/SQLite tables to MongoDB collections'));
c.push(...table(['A2 table', 'A3 collection', 'Mapping decisions'], [
  ['buildings\n(id, name)', 'buildings\n{ _id, name }', 'name keeps its unique index and is limited to 2 to 60 characters.'],
  ['routes\n(id, from_id, to_id, distance_m, steps, slope, has_lift, covered, status, closed_reason, closed_by, owner_uid, created_at)', 'routes\n{ _id, from, to, distanceM, steps, slope, hasLift, covered, status, closure, owner, createdAt, updatedAt }', 'Foreign keys become ObjectId references to buildings and users. closed_reason and closed_by become one embedded closure sub-document { reason, closedBy, closedAt } that exists only while the route is closed. 0/1 flags become booleans. CHECK constraints become Mongoose min, max and enum validators plus a custom “from ≠ to” validator. Indexes on {from, to}, status and {owner, createdAt}.'],
  ['reports\n(id, route_id, reason, reporter_uid, created_at)', 'reports\n{ _id, route, action, reason, user, createdAt }', 'Kept as a separate collection because history grows without limit and should not be embedded in a route. New action field (close or reopen) records reopenings too. ON DELETE CASCADE is done in the DELETE handler.'],
  ['session id (owner_uid, closed_by, reporter_uid)', 'users\n{ _id, name, email, passwordHash, role }', 'Real accounts replace anonymous ids. email is unique and lower-cased. passwordHash is a bcrypt hash with select: false so it is never returned. role is user or admin.'],
], [1.4, 1.4, 3]));
c.push(P('Embedding the closure fits how the data is read: every route search needs the current closure reason, so it comes back with the route in one query. The full history lives in reports, which only the admin log reads. The seed script (npm run seed) loads the same six buildings and ten sample routes as Assignment 2, one of them closed, plus an admin account, a demo student and one route owned by the demo student. Seeded routes have no owner, so only an admin can change them.'));

// ---------- 5 ----------
c.push(H1('5. Express REST API'));
c.push(...table(['Method', 'Endpoint', 'Access', 'Success', 'Errors'], [
  ['POST', '/api/auth/register', 'public', '201', '409, 422, 429'],
  ['POST', '/api/auth/login', 'public', '200', '401, 422, 429'],
  ['POST', '/api/auth/logout', 'public', '200', ''],
  ['GET', '/api/auth/me', 'public', '200', ''],
  ['GET', '/api/buildings', 'public', '200', ''],
  ['POST', '/api/buildings', 'admin', '201', '401, 403, 409, 422'],
  ['GET', '/api/routes?from&to&pace&stepFree&covered&avoidSteep&maxDistance&sort', 'public', '200', '422'],
  ['GET', '/api/routes/mine', 'user', '200', '401'],
  ['GET', '/api/routes/:id', 'public', '200', '400, 404'],
  ['POST', '/api/routes', 'user', '201', '401, 403, 422'],
  ['PUT', '/api/routes/:id', 'owner or admin', '200', '400, 401, 403, 404, 422'],
  ['DELETE', '/api/routes/:id', 'owner or admin', '200', '400, 401, 403, 404'],
  ['POST', '/api/routes/:id/closure', 'user', '201', '401, 404, 409, 422'],
  ['DELETE', '/api/routes/:id/closure', 'reporter, owner or admin', '200', '401, 403, 404, 409'],
  ['GET', '/api/trips?from&to&via&pace&...', 'public', '200', '404, 422'],
  ['GET', '/api/stats', 'public', '200', ''],
  ['GET', '/api/reports?action=close|reopen', 'admin', '200', '401, 403, 422'],
], [0.8, 3, 1.3, 0.7, 1.4]));
c.push(P('Closures are modelled as a sub-resource of a route: POST creates the closure and DELETE removes it. This replaces the separate report.php endpoint from Assignment 2 with URLs that describe the resource. Every error keeps the Assignment 2 shape, so the client still has one place that handles failures:'));
c.push(...code(['{ "ok": false,', '  "error": { "message": "Please fix the highlighted fields.",', '             "fields": { "distanceM": "Distance must be a whole number from 10 to 2000 metres." } } }']));
c.push(P('Other codes: 400 for malformed JSON or an invalid id, 405 for an unsupported method, 413 for a body over 20 KB, 429 for too many login attempts and 500 for unexpected errors, which are logged on the server while the browser only sees “Something went wrong on the server.”'));

// ---------- 6 ----------
c.push(H1('6. Authentication, authorisation and safe configuration'));
c.push(H2('Who can do what'));
c.push(...table(['Action', 'Visitor', 'User', 'Owner', 'Admin'], [
  ['Search routes, plan trips, view summary', 'Yes', 'Yes', 'Yes', 'Yes'],
  ['Add a route', 'No (401)', 'Yes', 'Yes', 'Yes'],
  ['Edit or delete a route', 'No (401)', 'No (403)', 'Own routes', 'Any route'],
  ['Report a route closed', 'No (401)', 'Yes', 'Yes', 'Yes'],
  ['Reopen a closed route', 'No (401)', 'If they reported it', 'Own routes', 'Any, including seeded'],
  ['Add a building, read report log', 'No (401)', 'No (403)', 'No (403)', 'Yes'],
], [2.4, 1, 1.2, 1, 1.3], { firstColBold: true }));
c.push(P('The server sends canEdit and canReopen flags with every route, so the React card shows only the buttons the server will accept. Hiding a button is a convenience only; every rule is checked again on the server.'));
c.push(H2('Risks and defences'));
c.push(...table(['Risk', 'Defence', 'Where in the code'], [
  ['Stolen passwords', 'bcrypt hashes (cost 12); hash never returned; generic login message; 20 attempts per 15 minutes', 'routes/auth.js; models/User.js'],
  ['Session theft', 'JWT in an HttpOnly, SameSite=Strict cookie, Secure in production, 2-hour expiry; role re-read from the database on every request', 'middleware/auth.js'],
  ['Privilege escalation', 'role is never read from a request; registering with role: admin still creates a user', 'routes/auth.js; test 7'],
  ['Changing other people’s data', 'Ownership or admin role checked before every PUT, DELETE and reopen', 'canModifyRoute(); closure DELETE handler'],
  ['CSRF', 'SameSite=Strict cookie plus a required X-Requested-With header on POST, PUT and DELETE; a cross-site page cannot add it without a CORS preflight, which the API never allows', 'requireAppHeader(); api() in api.js'],
  ['NoSQL injection', 'Ids must be 24 hex characters, enums are whitelisted and numbers must be whole numbers, so objects like { "$ne": "" } are rejected with 422 before any query', 'lib/validate.js; test 3'],
  ['Cross-site scripting', 'React escapes all text and dangerouslySetInnerHTML is never used; helmet sends a Content-Security-Policy', 'components; app.js'],
  ['Leaked secrets', 'MONGODB_URI and JWT_SECRET live in server/.env, which is git-ignored; only .env.example is committed; seed passwords come from .env or are generated and printed once', '.gitignore; .env.example; seed.js'],
  ['Browser storage', 'localStorage holds only the light/dark theme, as in Assignment 2', 'App.jsx useTheme()'],
], [1.3, 3, 1.6]));

// ---------- 7 ----------
c.push(H1('7. New feature: multi-stop Trip planner'));
c.push(P('Assignment 2 could only show routes that directly connect two buildings. Many trips need more than one segment; for example, there is no direct route from the Library to the Sports Complex. The Trip planner treats each open route as a segment that can be walked in either direction and finds the quickest chain of segments with Dijkstra’s shortest-path algorithm.'));
c.push(B('Only open routes are used, and every segment must meet the user’s needs: step-free, covered, avoid steep slopes and a maximum length per segment.'));
c.push(B('The user can add an optional stop on the way, for example the Cafeteria. The planner then finds the best path from the start to the stop and from the stop to the destination.'));
c.push(B('Walking time per segment = distance ÷ pace + slope penalty + 0.05 minutes per step without a lift. Pace is slow 40, normal 60 or fast 80 metres per minute; the slope penalty is 0, 0.5 or 2 minutes for flat, gentle or steep.'));
c.push(B('The response lists every segment in order with badges, the total time and distance, and whether the whole trip is step-free. If no path exists, the API returns 200 with trip: null and the page shows an empty state suggesting which need to relax.'));
c.push(P('Example with the seed data: Library → Sports Complex gives Library → Admin Block → Cafeteria → Sports Complex. With step-free selected, the planner swaps the 200 m Admin Block → Cafeteria path that has 4 steps for the 260 m step-free one.'));

// ---------- 8 ----------
c.push(H1('8. Search, filter and summary view'));
c.push(P('Find routes keeps the Assignment 2 filters (step-free, covered, avoid steep, maximum distance) and sorts (fastest or most accessible). The filters are built into one MongoDB query that matches both directions of the building pair; closed routes are listed last with their reason.'));
c.push(P('The new Summary page uses two MongoDB aggregation pipelines. The first counts all routes, closed routes, step-free routes, covered routes and steep routes. The second unwinds the two ends of every open route and groups by building, giving each building’s number of open and step-free connections. The page shows four summary tiles, a building table with a filter for “only buildings with no step-free connection” (the places that most need attention), and the list of routes closed right now. Admins also get a closure log filtered by action.'));

// ---------- 9 ----------
c.push(H1('9. React interface and states'));
c.push(...table(['Component', 'Purpose', 'Used by'], [
  ['Field, Check', 'Label, input, hint and server error message linked with aria-describedby and aria-invalid', 'Every form'],
  ['Status', 'One component for loading, success, empty and error messages, with an optional Try again button; uses role="status" or role="alert"', 'Every page'],
  ['NeedsFields', 'Pace and mobility constraints', 'Find routes, Trip planner'],
  ['BuildingSelect', 'Building drop-down loaded from the API', 'All route forms'],
  ['Badges', 'Accessibility badges that always carry text, never colour alone', 'RouteCard, Trip planner'],
  ['RouteCard', 'One route with report, reopen, edit and delete actions shown according to canEdit/canReopen', 'Find routes, My routes, Summary'],
  ['RouteForm', 'Create and inline-edit form with server field errors', 'My routes, RouteCard'],
  ['AuthProvider, RequireAuth', 'Current user state and protected pages (My routes, Admin)', 'App'],
], [1.3, 3.2, 1.5], { firstColBold: true }));
c.push(P('The layout keeps the Assignment 1 and 2 rules: one column on mobile, two-column result cards from 600 px, and a sticky sidebar beside the results from 1024 px. Buttons and inputs are at least 44 px high, focus outlines are clearly visible, a skip link jumps to the main content, and the spinner stops for users who prefer reduced motion.'));
c.push(B('**Loading:** a spinner and message, for example “Finding routes…”, while fetch is waiting.'));
c.push(B('**Success:** cards or tables plus an announcement such as “2 routes found.” or “Route reported as closed.”'));
c.push(B('**Empty:** a message suggesting what to change, for example turning off a filter or trying the Trip planner.'));
c.push(B('**Error:** network or server failures show the message and a Try again button; validation failures appear under the field that caused them.'));
c.push(...fig('find-desktop', 'Figure 1a. Desktop (1280 px): Find routes with sidebar and results.'));
c.push(...fig('find-mobile', 'Figure 1b. Mobile (390 px): search form and results in one column.'));
c.push(...fig('trip-planner', 'Figure 2. Trip planner: Library to Sports Complex, step-free.'));
c.push(...fig('summary', 'Figure 3. Summary view with the “no step-free connection” filter.'));
c.push(...fig('admin', 'Figure 4. Admin page: closure log and Add building form.'));
c.push(...fig('validation', 'Figure 5. Server validation messages shown under the fields.'));

// ---------- 10 ----------
c.push(H1('10. Testing'));
c.push(P('Automated tests are in server/tests/api.test.js. They start the real Express app against a temporary in-memory MongoDB (mongodb-memory-server), load the seed data and act as four different people: a visitor, two normal users (Alice and Bob) and the admin. Each person uses its own cookie jar, like the two cookie jars in the Assignment 2 tests. Run with npm test inside server/.'));
c.push(...table(['#', 'Case', 'Expected', 'Type', 'Result'], [
  ['1', 'Search with no buildings', '422 with field errors', 'Missing input', 'PASS'],
  ['2', 'Science Block → Engineering, slow pace', '200; 2 routes, closed last', 'Success', 'PASS'],
  ['3', 'from[$ne]=x in the query string', '422; never reaches MongoDB', 'Injection', 'PASS'],
  ['4', 'Unknown sort value', '422', 'Invalid input', 'PASS'],
  ['5', 'Step-free filter, accessible sort', '200; all step-free', 'Success', 'PASS'],
  ['6', 'Malformed id / unknown id', '400 / 404', 'Invalid input', 'PASS'],
  ['7', 'Register with role: admin', '201; role is user', 'Unauthorized', 'PASS'],
  ['8', 'Duplicate email / weak password', '409 / 422', 'Invalid input', 'PASS'],
  ['9', 'Wrong password', '401, generic message', 'Unauthorized', 'PASS'],
  ['10', 'Cookie is HttpOnly; logout clears session', 'me returns null', 'Security', 'PASS'],
  ['11', 'Create route while logged out', '401', 'Unauthorized', 'PASS'],
  ['12', 'Create route without CSRF header', '403', 'Unauthorized', 'PASS'],
  ['13', 'Same building and distance 5', '422 with field errors', 'Invalid input', 'PASS'],
  ['14', 'Create, then update own route', '201, then 200', 'Success', 'PASS'],
  ['15', 'Bob edits / deletes Alice’s route', '403 / 403', 'Unauthorized', 'PASS'],
  ['16', 'Bob deletes a seeded route', '403', 'Unauthorized', 'PASS'],
  ['17', 'Admin edits a seeded route', '200', 'Role', 'PASS'],
  ['18', 'GET /routes/mine', 'Only Alice’s route', 'Success', 'PASS'],
  ['19', 'Report with a 3-character reason', '422', 'Invalid input', 'PASS'],
  ['20', 'Report with <script> in the reason', '201; stored as plain text', 'Encoding', 'PASS'],
  ['21', 'Report an already closed route', '409', 'Invalid state', 'PASS'],
  ['22', 'Bob reopens Alice’s closure', '403', 'Unauthorized', 'PASS'],
  ['23', 'Admin reopens the seeded closure', '200', 'Role', 'PASS'],
  ['24', 'Report log as visitor / user / admin', '401 / 403 / 200', 'Role', 'PASS'],
  ['25', 'Add building as user / admin / duplicate', '403 / 201 / 409', 'Role', 'PASS'],
  ['26', 'Owner deletes own route, then GET', '200, then 404', 'Cleanup', 'PASS'],
  ['27', 'PATCH /api/routes', '405', 'Invalid method', 'PASS'],
  ['28', 'Trip Library → Sports Complex', '200; 2 or more segments', 'New feature', 'PASS'],
  ['29', 'Step-free trip', 'All segments step-free', 'New feature', 'PASS'],
  ['30', 'Trip via Engineering', 'Passes through the stop', 'New feature', 'PASS'],
  ['31', 'Trip with impossible needs', '200; trip null', 'Empty state', 'PASS'],
  ['32', 'Stop equal to the start', '422', 'Invalid input', 'PASS'],
  ['33', 'Summary statistics', '200 with totals and buildings', 'Success', 'PASS'],
], [0.4, 2.6, 1.8, 1.1, 0.7]));
c.push(P('**Result:** 33 tests passed, 0 failed. Figure 6 shows the terminal output.', { after: 100 }));
c.push(...fig('tests', 'Figure 6. Terminal output of npm test.'));
c.push(H2('Manual tests carried over'));
c.push(...table(['Test', 'Expected result', 'Result'], [
  ['Library to Science Block', 'Two routes with time and badges', 'PASS'],
  ['No building chosen', 'Messages under From and To', 'PASS'],
  ['Same start and destination', 'Error under the destination field', 'PASS'],
  ['Science Block to Engineering', 'Closed route shown last with its reason', 'PASS'],
  ['Step-free + covered + max 100 m', 'Empty state suggesting a changed filter', 'PASS'],
  ['Log out, open /mine', 'Redirected to the login page', 'PASS'],
  ['Log in as student, open /admin', '“This page is only for administrators.”', 'PASS'],
  ['Stop the API, press Find routes', 'Error message with Try again', 'PASS'],
  ['Resize to 390, 768 and 1280 px', 'One column, two-column cards, sidebar layout', 'PASS'],
], [2.2, 3, 0.8]));

// ---------- 11 ----------
c.push(H1('11. Error handling'));
c.push(B('All routes use an asyncHandler wrapper, so a rejected promise always reaches the one error handler instead of crashing the server.'));
c.push(B('The error handler converts Mongoose ValidationError to 422 with field messages, CastError to 400, duplicate keys (code 11000) to 409 and bad JSON to 400. Anything else is logged and returned as a generic 500.'));
c.push(B('The client api() helper turns network failures into “Could not reach the server…”, so the page never fails silently. A 401 from an expired session logs the user out in the interface.'));
c.push(B('Closing a route uses a conditional update (only if still open), so a race between two users gives one 201 and one 409 rather than inconsistent data.'));

// ---------- 12 ----------
c.push(H1('12. Limits and next steps'));
c.push(B('The route network is entered by hand; there is no map or GPS position.'));
c.push(B('Closure and report creation are two writes. A conditional update and an undo step keep them consistent, but full MongoDB transactions would need a replica set (available on MongoDB Atlas).'));
c.push(B('Closures do not expire automatically; a planned end date would let temporary closures reopen themselves.'));
c.push(B('There is no password-reset email or admin page for changing roles; roles are set by the seed script.'));

// ---------- 13 ----------
c.push(H1('13. GitHub stages'));
c.push(P('The repository keeps all three stages as folders (assignment1/, assignment2/, assignment3/) and annotated tags a1, a2 and a3, so each submission can be checked out on its own. The real .env file is never committed; only .env.example is.'));

// ---------- 14 ----------
c.push(H1('14. Setup and run instructions'));
c.push(P('Requirements: Node.js 20 or newer and MongoDB (local Community Server, Docker, or a free MongoDB Atlas cluster).'));
c.push(...code([
  'cd server', 'npm install', 'cp .env.example .env      # set MONGODB_URI and a long random JWT_SECRET',
  'npm run seed              # loads demo data and prints the demo logins', 'npm run dev               # API on http://localhost:5000', '',
  '# second terminal', 'cd client', 'npm install', 'npm run dev               # open http://localhost:5173', '',
  '# tests', 'cd server && npm test',
]));
c.push(P('Demo accounts: admin@rampwise.test (admin) and student@rampwise.test (user). Their passwords come from SEED_ADMIN_PASSWORD and SEED_DEMO_PASSWORD in .env, or are generated and printed by the seed script. For a single production server: npm run build in client/, then NODE_ENV=production npm start in server/.'));

// ---------- 15 ----------
c.push(H1('15. AI assistance and sources'));
c.push(P('Anthropic’s Claude was used to help draft the code structure and this report. I reviewed, ran and tested the application and can explain every part of it. [Edit this paragraph so it describes exactly how you used AI.] No third-party code was copied apart from the npm packages listed in package.json (React, React Router, Vite, Express, Mongoose, bcryptjs, jsonwebtoken, helmet, express-rate-limit, cookie-parser, dotenv, Jest, Supertest, mongodb-memory-server). All data is fictional sample data and no real credentials are included.'));

const doc = new Document({
  styles: {
    default: { document: { run: { font: 'Arial', size: SZ } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 26, bold: true, color: TEAL }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: 'Arial', size: 21, bold: true, color: MUTED }, paragraph: { spacing: { before: 180, after: 80 }, keepNext: true, outlineLevel: 1 } },
    ],
  },
  numbering: { config: [
    { reference: 'bul', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
    ...['num', 'n1', 'n2'].map((reference) => ({ reference, levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 300 } } } }] })),
  ] },
  sections: [{
    properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1080, right: 1080, bottom: 1080, left: 1080 } } },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [
      new TextRun({ text: 'RampWise – Assignment 3 – Nida Shah (507819) – page ', size: 16, color: MUTED }),
      new TextRun({ children: [PageNumber.CURRENT], size: 16, color: MUTED })] })] }) },
    children: c,
  }],
});
const OUT = process.argv[3] || path.join(__dirname, '..', 'docs', 'Assignment3_Report.docx');
Packer.toBuffer(doc).then((b) => { fs.writeFileSync(OUT, b); console.log('Wrote ' + OUT); });
