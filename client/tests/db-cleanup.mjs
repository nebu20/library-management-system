/**
 * SCOPED database cleanup for the e2e suites.
 *
 * Safety rules:
 *   - Only ever deletes records the caller identifies by exact ID or exact
 *     email — never a broad WHERE clause, never "delete all".
 *   - Refuses to run against any host other than localhost/127.0.0.1, so a
 *     deployed database can never be touched by mistake.
 *   - Deletes child rows (bookings, borrow_requests) before users to respect
 *     foreign keys.
 *
 * The caller (e2e-assignment4.mjs) collects the exact identifiers of what it
 * created during the run and passes them to cleanupAfter().
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_ENV = path.resolve(__dirname, '../../api/.env');

function connection() {
  const env = readFileSync(API_ENV, 'utf8');
  const m = env.match(
    /DATABASE_URL="postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?"]+)/,
  );
  if (!m) throw new Error('Could not parse DATABASE_URL from api/.env');
  const [, user, password, host, port, database] = m;
  return { user, password, host, port, database };
}

function assertLocalhost(host) {
  if (host !== 'localhost' && host !== '127.0.0.1') {
    throw new Error(
      `SAFETY STOP: refusing to run test cleanup against host "${host}". ` +
        'Test cleanup may only target a local development database.',
    );
  }
}

function psql(sql) {
  const { user, password, host, port, database } = connection();
  assertLocalhost(host);
  // execFileSync with env — the password never reaches stdout/argv.
  const out = execFileSync(
    'psql',
    ['-h', host, '-p', port, '-U', user, '-d', database, '-tAc', sql],
    { env: { ...process.env, PGPASSWORD: password } },
  )
    .toString()
    .trim();
  // DELETE/SELECT tags look like "DELETE 3" — keep just the number.
  const m = out.match(/\d+/);
  return m ? Number(m[0]) : 0;
}

/**
 * Scoped teardown.
 *
 * @param {{ testUserEmails?: string[], testBookingIds?: number[] }} created
 *   Exactly what the test run created:
 *   - testUserEmails: throwaway account emails (exact match)
 *   - testBookingIds: booking row ids (exact match)
 */
export function cleanupAfter({ testUserEmails = [], testBookingIds = [] } = {}) {
  const emailList = testUserEmails
    .map((e) => `'${e.replace(/'/g, "''")}'`) // escape quotes
    .join(', ');
  const idList = testBookingIds.join(', ');

  // 1. Delete exactly the test bookings by primary key.
  let removedBookings = 0;
  if (idList) {
    removedBookings = psql(`DELETE FROM bookings WHERE id IN (${idList});`);
  }

  // 2. Delete throwaway users and their child rows (FK-safe order).
  let removedUsers = 0;
  if (emailList) {
    psql(
      `DELETE FROM borrow_requests WHERE "userId" IN
         (SELECT id FROM users WHERE email IN (${emailList}));`,
    );
    psql(
      `DELETE FROM bookings WHERE "userId" IN
         (SELECT id FROM users WHERE email IN (${emailList}));`,
    );
    removedUsers = psql(
      `DELETE FROM users WHERE email IN (${emailList});`,
    );
  }

  console.log(
    `🧹  e2e teardown: removed ${removedUsers} test user(s), ` +
      `${removedBookings} test booking(s) (scoped — no broad deletes)`,
  );
}

// CLI: node tests/db-cleanup.mjs after '<email>' '<email2>' 3,5
const mode = process.argv[2];
if (mode === 'after') {
  const emails = process.argv.slice(3, -1);
  const ids = (process.argv[process.argv.length - 1] || '')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n > 0);
  cleanupAfter({ testUserEmails: emails, testBookingIds: ids });
} else if (mode) {
  console.error(
    'Usage: node tests/db-cleanup.mjs after <email>... <id,id,...>',
  );
  process.exit(1);
}
