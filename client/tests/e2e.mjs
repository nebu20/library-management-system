/**
 * Assignment 3 end-to-end tests.
 *
 * Drives the real frontend (Vite dev server) in headless Chrome against the
 * real backend (NestJS on port 4000). Run with:
 *
 *   node tests/e2e.mjs
 *
 * Requirements: backend on :4000, frontend dev server on :5173.
 */
import puppeteer from 'puppeteer-core';

const CHROME =
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE = 'http://localhost:5173';

const results = [];
let failures = 0;

/** Clear the search input — Backspace is a no-op when already empty. */
async function clearSearch(page) {
  await page.click('.searchbar input');
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Backspace');
  }
  await new Promise((r) => setTimeout(r, 600)); // let the debounced clear land
}

function check(name, condition, detail = '') {
  const pass = Boolean(condition);
  if (!pass) failures += 1;
  results.push({ name, pass, detail });
  console.log(`${pass ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

// Track console errors / React warnings globally.
const consoleIssues = [];

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
});

const page = await browser.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleIssues.push(`error: ${msg.text()}`);
  if (msg.text().includes('unique "key" prop')) consoleIssues.push(`key-warning: ${msg.text()}`);
  // Tag which URL the browser was on when the error occurred.
  if (msg.type() === 'error') consoleIssues[consoleIssues.length - 1] += ` @ ${page.url()}`;
});
page.on('pageerror', (err) => consoleIssues.push(`pageerror: ${err.message}`));

try {
  // ── 1. Homepage loads and books render ─────────────────────────────────
  await page.goto(BASE, { waitUntil: 'networkidle0', timeout: 20000 });

  // Skeletons first, then real cards.
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });
  const cardCount = await page.$$eval('.book-card', (els) => els.length);
  check('Homepage: book cards render', cardCount >= 15, `${cardCount} cards`);

  const firstCardText = await page.$eval('.book-card', (el) => el.textContent);
  check(
    'Homepage: card shows genre, title, author',
    firstCardText.includes('Science Fiction') && firstCardText.includes('Dune'),
  );

  const countText = await page.$eval('.results-count', (el) => el.textContent);
  check('Homepage: results count shown', /16/.test(countText), countText.trim());

  // ── 2. Genre filter ────────────────────────────────────────────────────
  await page.select('.genre-filter', '5'); // Fantasy
  await page.waitForFunction(
    () => document.querySelector('.results-count')?.textContent.includes('3'),
    { timeout: 10000 },
  );
  const fantasyCards = await page.$$eval(
    '.book-card .genre-tag',
    (els) => els.map((e) => e.textContent),
  );
  check(
    'Genre filter: returns only fantasy books',
    fantasyCards.length === 3 &&
      fantasyCards.every((t) => t === 'Fantasy'),
    `${fantasyCards.length} books: ${fantasyCards.join(', ')}`,
  );

  // Reset filter.
  await page.select('.genre-filter', '');
  await page.waitForFunction(
    () => document.querySelector('.results-count')?.textContent.includes('16'),
    { timeout: 10000 },
  );

  // ── 2b. Sort control (stretch) ─────────────────────────────────────────
  await page.select('.sort-control', 'title');
  await new Promise((r) => setTimeout(r, 300));
  let firstTitle = await page.$eval('.book-card .book-title', (el) => el.textContent);
  const titlesSorted = await page.$$eval('.book-card .book-title', (els) =>
    els.map((e) => e.textContent),
  );
  const isSorted = titlesSorted.every(
    (t, i, arr) => i === 0 || arr[i - 1].localeCompare(t, undefined, { sensitivity: 'base' }) <= 0,
  );
  check(
    'Sort by title: alphabetical order',
    isSorted && firstTitle === 'Crime and Punishment',
    `first: ${firstTitle}`,
  );

  await page.select('.sort-control', 'author');
  await new Promise((r) => setTimeout(r, 300));
  const firstAuthor = await page.$eval('.book-card .book-author', (el) => el.textContent);
  const authorsSorted = await page.$$eval('.book-card .book-author', (els) =>
    els.map((e) => e.textContent),
  );
  const isAuthorSorted = authorsSorted.every(
    (a, i, arr) => i === 0 || arr[i - 1].localeCompare(a, undefined, { sensitivity: 'base' }) <= 0,
  );
  check(
    'Sort by author: alphabetical order',
    isAuthorSorted && firstAuthor === 'Anne Frank',
    `first: ${firstAuthor}`,
  );

  await page.select('.sort-control', 'default');

  // ── 3. Debounced search by title ────────────────────────────────────────
  // Mount fetch (1) + the single debounced request (2) = expected 2 total,
  // proving no per-keystroke requests were made.
  await page.evaluateOnNewDocument(() => {
    window.__bookRequests = 0;
    window.__searchRequests = 0;
    const origFetch = window.fetch;
    window.fetch = function (...args) {
      const url = String(args[0]);
      if (url.includes('/books?') || url.includes('/books/')) {
        window.__bookRequests += 1;
        if (url.includes('search=')) window.__searchRequests += 1;
      }
      return origFetch.apply(this, args);
    };
  });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });

  await page.focus('.searchbar input');
  await page.type('.searchbar input', 'dune', { delay: 120 }); // each keystroke < 400ms debounce window

  // Wait for the debounced request + re-render.
  await page.waitForFunction(
    () => document.querySelector('.results-count')?.textContent.includes('1 of 1'),
    { timeout: 10000 },
  );
  // Count only SEARCH requests: StrictMode double-mounts effects in dev
  // (2 mount fetches), so we count requests carrying a `search` param.
  // One-per-keystroke would produce ≥4; correct debounce produces exactly 1.
  const searchRequests = await page.evaluate(
    () => window.__searchRequests,
  );
  check(
    'Search (title): debounced to a single request + correct result',
    searchRequests === 1,
    `${searchRequests} search request(s) while typing "dune" (expected 1)`,
  );

  const title = await page.$eval('.book-card .book-title', (el) => el.textContent);
  check('Search (title): result is Dune', title === 'Dune', title);

  // ── 4. Search by author ────────────────────────────────────────────────
  await clearSearch(page);
  await page.type('.searchbar input', 'tolkien', { delay: 100 });
  await page.waitForFunction(
    () =>
      document.querySelector('.results-count')?.textContent.includes('1') &&
      document.querySelector('.book-card .book-title')?.textContent.includes('Fellowship'),
    { timeout: 10000 },
  );
  check('Search (author): finds Tolkien book', true);

  // ── 5. Empty state ─────────────────────────────────────────────────────
  await clearSearch(page);
  await page.type('.searchbar input', 'zzzznothing', { delay: 100 });
  const emptyOk = await page
    .waitForFunction(
      () =>
        document
          .querySelector('.state-box h2')
          ?.textContent.includes('No books found'),
      { timeout: 10000 },
    )
    .then(() => true)
    .catch(async () => {
      const val = await page.$eval('.searchbar input', (el) => el.value);
      const body = await page.evaluate(() => document.body.innerText.slice(0, 400));
      console.log(`   [debug] input=${JSON.stringify(val)} body=${body.replace(/\n/g, ' | ')}`);
      return false;
    });
  check('Empty state: shows "No books found"', emptyOk);

  // ── 6. Book detail page via card click ─────────────────────────────────
  await clearSearch(page);
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 10000 });
  await page.click('.book-card');
  await page.waitForSelector('.detail-card', { timeout: 10000 });
  const detailUrl = page.url();
  check(
    'Detail: URL is /books/:id after card click',
    /\/books\/\d+$/.test(new URL(detailUrl).pathname),
    detailUrl,
  );
  const detailFacts = await page.$$eval('.detail-facts dt', (els) =>
    els.map((e) => e.textContent),
  );
  check(
    'Detail: full information rendered',
    ['Genre', 'Author', 'ISBN', 'Copies available', 'Published', 'Added to catalog']
      .every((f) => detailFacts.includes(f)),
    detailFacts.join(', '),
  );

  // ── 7. Invalid book id ──────────────────────────────────────────────────
  await page.goto(`${BASE}/books/9999`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(
    () => document.querySelector('.state-box h2')?.textContent.includes('Book not found'),
    { timeout: 10000 },
  );
  const notFoundText = await page.$eval('.state-box', (el) => el.textContent);
  check(
    'Invalid id: friendly not-found state',
    notFoundText.includes('9999') && notFoundText.includes('not found'),
  );

  // ── 8. Skeleton loading state ───────────────────────────────────────────
  // Reload with throttled network so loading is observable.
  const client = await page.createCDPSession();
  await client.send('Network.enable');
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 500,
    downloadThroughput: (50 * 1024) / 8, // 50kb/s
    uploadThroughput: (50 * 1024) / 8,
  });
  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  const sawSkeleton = await page
    .waitForSelector('.book-card.skeleton', { timeout: 8000 })
    .then(() => true)
    .catch(() => false);
  check('Loading state: skeleton cards shown', sawSkeleton);
  await client.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 0,
    downloadThroughput: 100 * 1024 * 1024,
    uploadThroughput: 100 * 1024 * 1024,
  });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 20000 });

  // ── 9. Responsive layout ──────────────────────────────────────────────
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.book-card:not(.skeleton)', { timeout: 15000 });
  await page.setViewport({ width: 390, height: 844 }); // phone size
  await new Promise((r) => setTimeout(r, 400));
  const cols = await page.$eval('.book-grid', (el) =>
    getComputedStyle(el).gridTemplateColumns.split(' ').length,
  );
  check(
    'Responsive: grid adapts to phone viewport',
    cols <= 2,
    `${cols} column(s) at 390px`,
  );

  // ── 10. Console errors / React key warnings ───────────────────────────
  // The only permitted "error" is the resource-404 the browser logs for the
  // intentional GET /books/9999 in the invalid-id test (occurs while on that
  // page) — the app handles it and shows the not-found state. Any other
  // 404, missing asset, or React warning still fails this check.
  const realIssues = consoleIssues.filter(
    (i) => !(i.includes('404') && i.endsWith('/books/9999')),
  );
  check(
    'No unexpected console errors or React key warnings',
    realIssues.length === 0,
    realIssues.length ? realIssues.join(' | ') : 'clean',
  );
} catch (err) {
  check('Test run completed without crash', false, err.message);
} finally {
  await browser.close();
}

console.log('\n' + '─'.repeat(60));
console.log(
  `${results.length - failures}/${results.length} checks passed${failures ? ` — ${failures} FAILED` : ''}`,
);
process.exit(failures ? 1 : 0);
