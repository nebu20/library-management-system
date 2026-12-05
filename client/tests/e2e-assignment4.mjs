/**
 * Assignment 4 end-to-end tests.
 *
 * Drives the real frontend (Vite dev server, :5173) in headless Chrome
 * against the real backend (NestJS, :4000). Run with:
 *
 *   node tests/e2e-assignment4.mjs
 */
import puppeteer from 'puppeteer-core';
import { cleanupAfter } from './db-cleanup.mjs';

const CHROME =
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://localhost:5173';

const results = [];
let failures = 0;

// Identifiers of records THIS run creates, for scoped teardown.
const created = { testUserEmails: [], testBookingIds: [] };

function check(name, condition, detail = '') {
  const pass = Boolean(condition);
  if (!pass) failures += 1;
  results.push({ name, pass, detail });
  console.log(`${pass ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

async function text(page, selector) {
  try {
    return await page.$eval(selector, (el) => el.textContent);
  } catch {
    return null;
  }
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
});

try {
  // No broad DB cleanup here — the free-slot picker below makes the run
  // deterministic without wiping pre-existing bookings, and teardown only
  // removes the records this run creates (see `created` above).

  const page = await browser.newPage();
  const consoleIssues = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error')
      consoleIssues.push(`${msg.text()} @ ${page.url()}`);
  });
  page.on('pageerror', (err) => consoleIssues.push(`pageerror: ${err.message}`));

  // Clean slate for both persistence layers.
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    localStorage.removeItem('lms_reading_list');
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
  });

  // ════════════════════════════════════════════════════════════════════════
  // 1. READING LIST — add, duplicate, remove, clear, persist
  // ════════════════════════════════════════════════════════════════════════

  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });
  check('Homepage still renders (regression)', true, '16 cards expected');

  // Open a book detail and add it to the reading list.
  await page.click('.book-card'); // Dune
  await page.waitForSelector('.detail-card', { timeout: 10000 });

  const addBtn = await page.waitForSelector(
    'button::-p-text(Add to reading list)',
    { timeout: 5000 },
  );
  await addBtn.click();
  await new Promise((r) => setTimeout(r, 300));

  let badge = await text(page, '.badge');
  check('Reading list: count shows 1 after add', badge?.trim() === '1', `badge="${badge}"`);

  // Re-visit the same book: the button must now offer "Remove" (the UI
  // cannot double-add), and the stored list stays length 1.
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });
  await page.click('.book-card'); // Dune again
  await page.waitForSelector('.detail-card', { timeout: 10000 });
  const removeVisible = await page
    .waitForSelector('button::-p-text(Remove from reading list)', { timeout: 5000 })
    .then(() => true)
    .catch(() => false);
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lms_reading_list') ?? '[]'),
  );
  check(
    'Reading list: duplicate add prevented (button flips to Remove, stored list has 1)',
    removeVisible && stored.length === 1,
    `removeBtn=${removeVisible}, stored=${stored.length}`,
  );

  // Add a second (different) book from the catalog.
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });
  const cards = await page.$$('.book-card');
  await cards[1].click(); // Neuromancer
  await page.waitForSelector('.detail-card', { timeout: 10000 });
  await (await page.waitForSelector('button::-p-text(Add to reading list)')).click();
  await new Promise((r) => setTimeout(r, 300));
  badge = await text(page, '.badge');
  check('Reading list: count is 2 after second add', badge?.trim() === '2', `badge="${badge}"`);

  // Reading list page shows both books.
  await page.goto(`${BASE}/reading-list`, { waitUntil: 'networkidle0' });
  let items = await page.$$eval('.reading-list-item', (els) => els.length);
  check('Reading list page: 2 items listed', items === 2, `${items} items`);

  // Persistence: reload the page.
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.badge', { timeout: 10000 });
  badge = await text(page, '.badge');
  items = await page.$$eval('.reading-list-item', (els) => els.length);
  check(
    'Reading list: persists after refresh',
    badge?.trim() === '2' && items === 2,
    `badge="${badge}", items=${items}`,
  );

  // Remove one book — count drops immediately.
  await (await page.waitForSelector('.reading-list-item button')).click();
  await new Promise((r) => setTimeout(r, 300));
  badge = await text(page, '.badge');
  check('Reading list: count drops to 1 after remove', badge?.trim() === '1', `badge="${badge}"`);

  // Clear the list.
  await page.click('button::-p-text(Clear entire list)');
  await new Promise((r) => setTimeout(r, 300));
  badge = await text(page, '.badge');
  const emptyMsg = await text(page, '.state-box h2');
  check(
    'Reading list: clear empties list and badge disappears',
    !badge && emptyMsg?.includes('empty'),
    `badge=${badge}, empty="${emptyMsg}"`,
  );

  // Invalid localStorage data is handled safely.
  await page.evaluate(() =>
    localStorage.setItem('lms_reading_list', '{not json!!'),
  );
  await page.reload({ waitUntil: 'networkidle0' });
  const stillAlive = await text(page, '.page-title');
  check(
    'Reading list: corrupt localStorage does not crash app',
    stillAlive === 'My Reading List',
    `title="${stillAlive}"`,
  );

  // Duplicate/invalid entries inside otherwise valid storage are deduped.
  await page.evaluate(() => {
    localStorage.setItem(
      'lms_reading_list',
      JSON.stringify([
        { id: 1, title: 'Dune', author: 'Frank Herbert' },
        { id: 1, title: 'Dune', author: 'Frank Herbert' }, // duplicate
        { id: 'x', title: 'Bad', author: 'Nope' },          // invalid id
        'not an object',                                     // invalid entry
        { id: 2, title: 'Neuromancer', author: 'William Gibson' },
      ]),
    );
  });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.reading-list-item, .state-box', { timeout: 10000 });
  const deduped = await page.$$eval('.reading-list-item', (els) => els.length);
  check(
    'Reading list: duplicate/invalid stored entries deduped to 2',
    deduped === 2,
    `${deduped} items`,
  );

  // ════════════════════════════════════════════════════════════════════════
  // 2. AUTHENTICATION
  // ════════════════════════════════════════════════════════════════════════

  // 2a. Protected route without a token → /login redirect, URL preserved.
  await page.evaluate(() => {
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
  });
  await page.goto(`${BASE}/book-spaces`, { waitUntil: 'networkidle0' });
  let url = new URL(page.url());
  let loginUrlState;
  // React Router stores "from" in navigation state, not the query string;
  // verify the redirect happened and the login page is rendered.
  check(
    'Protected route: no token → redirected to /login',
    url.pathname === '/login',
    url.pathname,
  );

  // 2b. Invalid login shows an error.
  // The backend rate-limits /auth/login (5/min). Back-to-back test runs
  // can exhaust the window — every login helper below therefore retries
  // once after waiting out the 60s window when it sees 429.
  async function fillLoginForm(email, password) {
    // Navigate only if the form is not already on screen — refilling
    // in place preserves the redirect state (state.from).
    if (!(await page.$('#login-email'))) {
      await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
    }
    await page.waitForSelector('#login-email', { timeout: 5000 });
    // Clear any existing values with Backspace (no-op when empty —
    // controlled React inputs ignore direct .value writes).
    for (const sel of ['#login-email', '#login-password']) {
      await page.click(sel);
      for (let i = 0; i < 50; i++) await page.keyboard.press('Backspace');
    }
    await (await page.$('#login-email')).type(email);
    await (await page.$('#login-password')).type(password);
  }

  async function submitWithThrottleRetry() {
    await page.click('button[type=submit]');
    await page.waitForSelector('.form-error, #booking-space', { timeout: 15000 });

    // If the throttle window was exhausted, wait it out and retry once.
    const throttled = await page.evaluate(() =>
      document.querySelector('.form-error')?.textContent.includes('Too Many Requests'),
    );
    if (throttled) {
      console.log('   [rate-limited] waiting 60s for the login throttle window…');
      await new Promise((r) => setTimeout(r, 61000));
      await fillLoginForm(lastEmail, lastPassword);
      await page.click('button[type=submit]');
      await page.waitForSelector('.form-error, #booking-space', { timeout: 15000 });
    }
  }

  let lastEmail = '';
  let lastPassword = '';

  async function attemptInvalidLogin() {
    lastEmail = 'patron@library.local';
    lastPassword = 'WrongPassword#1';
    await fillLoginForm(lastEmail, lastPassword);
    await submitWithThrottleRetry();
    return text(page, '.form-error');
  }

  let loginError = await attemptInvalidLogin();
  check(
    'Login: invalid credentials rejected with message',
    loginError?.includes('Invalid email or password'),
    `"${loginError}"`,
  );

  // 2c. Required-field validation (empty submit).
  await page.click('.nav-link'); // brand → catalog (via Catalog link)
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle0' });
  await page.click('button[type=submit]');
  await new Promise((r) => setTimeout(r, 300));
  const requiredError = await text(page, '.form-error');
  check(
    'Login: required-field validation',
    requiredError?.includes('enter both email and password'),
    `"${requiredError}"`,
  );

  // 2d. Successful login (patron demo account).
  // Visit the protected page first so the redirect records state.from,
  // then log in and verify the return to the originally requested URL.
  await page.goto(`${BASE}/book-spaces`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#login-email', { timeout: 5000 });
  lastEmail = 'patron@library.local';
  lastPassword = 'Patron#123';
  await fillLoginForm(lastEmail, lastPassword);
  await submitWithThrottleRetry();

  // Should land on the booking page (the originally requested URL).
  await page.waitForSelector('#booking-space', { timeout: 15000 });
  url = new URL(page.url());
  check(
    'Login: success → redirected back to originally requested page',
    url.pathname === '/book-spaces',
    url.pathname,
  );

  // JWT stored in localStorage.
  const token = await page.evaluate(() => localStorage.getItem('lms_token'));
  check(
    'Login: JWT stored in localStorage',
    typeof token === 'string' && token.split('.').length === 3,
    token ? `${token.length} chars` : 'missing',
  );

  // Protected route WITH a token: reload /book-spaces now works.
  await page.goto(`${BASE}/book-spaces`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('#booking-space', { timeout: 15000 });
  const spaceOptions = await page.$$eval('#booking-space option', (els) =>
    els.map((e) => e.textContent),
  );
  check(
    'Protected route: with token, booking page renders with spaces',
    spaceOptions.length === 4,
    spaceOptions.join(' | '),
  );

  // ════════════════════════════════════════════════════════════════════════
  // 3. SPACE BOOKING
  // ════════════════════════════════════════════════════════════════════════

  // 3a. Required-field validation: submit empty.
  await page.click('button[type=submit]');
  await new Promise((r) => setTimeout(r, 300));
  let bookingError = await text(page, '.form-error');
  check(
    'Booking: required field validation',
    bookingError?.includes('choose a booking date'),
    `"${bookingError}"`,
  );

  // 3b. End time before start time.
  const tomorrow = new Date(Date.now() + 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);

  // Helper: set a date/time input value in a way React recognises.
  async function setInput(selector, value) {
    await page.waitForSelector(selector, { timeout: 5000 });
    await page.evaluate(
      (sel, val) => {
        const el = document.querySelector(sel);
        const nativeSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value',
        ).set;
        nativeSetter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      },
      selector,
      value,
    );
  }

  await setInput('#booking-date', tomorrow);
  await setInput('#booking-start', '14:00');
  await setInput('#booking-end', '12:00');

  await page.click('button[type=submit]');
  await new Promise((r) => setTimeout(r, 500));
  bookingError = await text(page, '.form-error');
  check(
    'Booking: end-before-start rejected',
    bookingError?.includes('End time must be later than start time'),
    `"${bookingError}"`,
  );

  // 3c. Past date rejected.
  await setInput('#booking-date', '2020-01-01');
  await setInput('#booking-start', '10:00');
  await setInput('#booking-end', '12:00');
  await page.click('button[type=submit]');
  await new Promise((r) => setTimeout(r, 500));
  bookingError = await text(page, '.form-error');
  check(
    'Booking: past date rejected',
    bookingError?.includes('must be in the future'),
    `"${bookingError}"`,
  );

  // 3d. Successful submission.
  // Reuse the browser session token (no extra login — the backend
  // rate-limits /auth/login to 5 requests per minute).
  const apiToken = await page.evaluate(() => localStorage.getItem('lms_token'));
  const mineRes = await fetch('http://localhost:4000/bookings/mine', {
    headers: { Authorization: `Bearer ${apiToken}` },
  });
  const existing = await mineRes.json();

  const pad = (n) => String(n).padStart(2, '0');
  let chosenDate = null;
  let chosenHour = null;
  outer: for (let dayOffset = 3; dayOffset <= 10; dayOffset++) {
    const dateStr = new Date(Date.now() + dayOffset * 24 * 3600 * 1000)
      .toISOString()
      .slice(0, 10);
    for (let hour = 8; hour <= 21; hour++) {
      const start = new Date(`${dateStr}T${pad(hour)}:00:00`);
      const end = new Date(`${dateStr}T${pad(hour + 1)}:00:00`);
      const clash = existing.some(
        (b) => b.spaceId === 3 && new Date(b.startAt) < end && new Date(b.endAt) > start,
      );
      if (!clash) {
        chosenDate = dateStr;
        chosenHour = hour;
        break outer;
      }
    }
  }

  await page.select('#booking-space', '3'); // Media Lab
  await setInput('#booking-date', chosenDate);
  await setInput('#booking-start', `${pad(chosenHour)}:00`);
  await setInput('#booking-end', `${pad(chosenHour + 1)}:00`);
  await page.click('button[type=submit]');
  await page.waitForSelector('.form-success', { timeout: 15000 });
  const success = await text(page, '.form-success');
  check(
    'Booking: successful submission (Media Lab)',
    success?.includes('Media Lab'),
    `"${success}"`,
  );

  // Capture the exact booking row we just created (by our chosen slot)
  // so teardown can delete precisely this record.
  const expectedStart = new Date(
    `${chosenDate}T${pad(chosenHour)}:00:00`,
  ).toISOString();
  const mineNow = await page.evaluate(async () => {
    const token = localStorage.getItem('lms_token');
    const res = await fetch('http://localhost:4000/bookings/mine', {
      headers: { Authorization: `Bearer ${token}` },
    });
    return res.json();
  });
  const ourBooking = mineNow.find(
    (b) => b.spaceId === 3 && b.startAt === expectedStart,
  );
  if (ourBooking) created.testBookingIds.push(ourBooking.id);

  const bookingItems = await page.$$eval('.booking-list li', (els) => els.length);
  check('Booking: my bookings list refreshed', bookingItems >= 1, `${bookingItems} booking(s)`);

  // 3e. Overlap (same space, same time) → API failure handled.
  await page.click('button[type=submit]');
  await page.waitForSelector('.form-error', { timeout: 15000 });
  bookingError = await text(page, '.form-error');
  check(
    'Booking: API overlap error displayed',
    bookingError?.includes('already booked'),
    `"${bookingError}"`,
  );

  // ════════════════════════════════════════════════════════════════════════
  // 4. REGISTRATION
  // ════════════════════════════════════════════════════════════════════════

  const regEmail = `student${Date.now()}@test.com`;
  created.testUserEmails.push(regEmail); // scoped teardown target
  await page.evaluate(() => {
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_user');
  });
  await page.goto(`${BASE}/register`, { waitUntil: 'networkidle0' });
  await (await page.$('#reg-name')).type('E2E Student');
  await (await page.$('#reg-email')).type(regEmail);
  await (await page.$('#reg-password')).type('Password#123');
  await page.click('button[type=submit]');

  // The register flow auto-logs-in via the app. If the login throttle
  // window (5/min) is exhausted, wait it out and log in manually.
  let onCatalog = await page
    .waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 })
    .then(() => true)
    .catch(() => false);

  if (!onCatalog) {
    const regErr = await text(page, '.form-error');
    if (regErr?.includes('Too Many Requests')) {
      console.log('   [rate-limited] waiting 60s after register auto-login…');
      await new Promise((r) => setTimeout(r, 61000));
      // Manual login (no redirect state — success lands on the homepage,
      // so wait for the catalog, not the booking page).
      await fillLoginForm(regEmail, 'Password#123');
      await page.click('button[type=submit]');
      onCatalog = await page
        .waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 })
        .then(() => true)
        .catch(() => false);
    }
  }

  const regToken = await page.evaluate(() => localStorage.getItem('lms_token'));
  url = new URL(page.url());
  check(
    'Register: new account created, auto-logged in, redirected to catalog',
    url.pathname === '/' && onCatalog && Boolean(regToken),
    `path=${url.pathname}, token=${regToken ? 'present' : 'missing'}`,
  );

  // Navbar shows the user's name (logged in).
  const navName = await text(page, '.nav-links');
  check(
    'Navbar: shows signed-in user',
    navName?.includes('E2E Student'),
    `"${navName}"`,
  );

  // Logout returns to logged-out navbar.
  await page.click('button.nav-btn');
  await new Promise((r) => setTimeout(r, 500));
  const tokenAfterLogout = await page.evaluate(() => localStorage.getItem('lms_token'));
  const navHasLogin = (await text(page, '.nav-links'))?.includes('Login');
  check(
    'Logout: token removed, Login link restored',
    !tokenAfterLogout && navHasLogin,
  );

  // ════════════════════════════════════════════════════════════════════════
  // 5. REGRESSION — Assignment 3 features still work
  // ════════════════════════════════════════════════════════════════════════

  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });

  // Search still works.
  await page.type('.searchbar input', 'dune', { delay: 120 });
  await page.waitForFunction(
    () => document.querySelector('.results-count')?.textContent.includes('1 of 1'),
    { timeout: 10000 },
  );
  check('Regression: search still works', true);

  // Genre filter still works.
  await clearSearch(page);
  await page.select('.genre-filter', '5');
  await page.waitForFunction(
    () => document.querySelector('.results-count')?.textContent.includes('3'),
    { timeout: 10000 },
  );
  check('Regression: genre filter still works', true);
  await page.select('.genre-filter', '');

  // Detail page still works.
  await clearSearch(page);
  await page.click('.book-card');
  await page.waitForSelector('.detail-card', { timeout: 10000 });
  check('Regression: book detail still works', true);

  // ════════════════════════════════════════════════════════════════════════
  // 6. Console health
  // ════════════════════════════════════════════════════════════════════════

  const realIssues = consoleIssues.filter(
    (i) =>
      !(
        (i.includes('401') || i.includes('400') || i.includes('403') ||
         i.includes('409') || i.includes('429') || i.includes('Failed to load resource')) &&
        (i.includes('/auth/login') ||
         i.includes('/auth/register') ||
         i.includes('/bookings') ||
         i.includes('Unauthorized') ||
         i.includes('Forbidden') ||
         i.includes('Too Many Requests') ||
         i.includes('Conflict'))
      ),
  );
  check(
    'No unexpected console errors',
    realIssues.length === 0,
    realIssues.length ? realIssues.join(' | ') : 'clean',
  );

  /** Clear the search input (Backspace is a no-op when empty). */
  async function clearSearch(p) {
    await p.click('.searchbar input');
    for (let i = 0; i < 30; i++) await p.keyboard.press('Backspace');
    await new Promise((r) => setTimeout(r, 600));
  }
} catch (err) {
  check('Test run completed without crash', false, err.message);
} finally {
  // Scoped teardown: delete ONLY the records this run created.
  try {
    cleanupAfter(created);
  } catch (e) {
    console.error('⚠️  cleanup after run failed:', e.message);
  }
  await browser.close();
}

console.log('\n' + '─'.repeat(60));
console.log(
  `${results.length - failures}/${results.length} checks passed${failures ? ` — ${failures} FAILED` : ''}`,
);
process.exit(failures ? 1 : 0);
