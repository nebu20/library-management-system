/**
 * Database cleanup for the e2e suites (review item 5).
 *
 * The e2e tests create bookings and throwaway `student<ts>@test.com`
 * accounts. Without cleanup these accumulate and can interfere with
 * repeated runs (e.g. booking-overlap flakiness). This helper:
 *
 *   - 'before': deletes ALL bookings (every row in the dev DB is a
 *      test artifact — the seed creates none).
 *   - 'after': deletes bookings belonging to e2e-created test users,
 *      then those users, then all bookings again so the run ends clean.
 *
 * Credentials are read from api/.env and never printed.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const API_ENV = path.resolve(__dirname, '../../api/.env');

function connection() {
  const env = readFileSync(API_ENV, 'utf8');
  const m = env.match(/DATABASE_URL="postgresql:\/\/([^:]+):([^@]+)@([^:]+):(\d+)\/([^?"]+)/);
  if (!m) throw new Error('Could not parse DATABASE_URL from api/.env');
  const [, user, password, host, port, database] = m;
  return { user, password, host, port, database };
}

function psql(sql) {
  const { user, password, host, port, database } = connection();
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

export function cleanupBefore() {
  const n = psql('DELETE FROM bookings;');
  console.log(`🧹  e2e setup: removed ${n} stale booking(s)`);
}

export function cleanupAfter() {
  // Bookings of throwaway e2e accounts, then the accounts themselves.
  psql(
    `DELETE FROM bookings WHERE "userId" IN
       (SELECT id FROM users WHERE email LIKE 'student%@test.com');`,
  );
  const u = psql(`DELETE FROM users WHERE email LIKE 'student%@test.com';`);
  const b = psql('DELETE FROM bookings;');
  console.log(`🧹  e2e teardown: removed ${u} test user(s), ${b} booking(s)`);
}

// CLI: node tests/db-cleanup.mjs before|after
const mode = process.argv[2];
if (mode === 'before') cleanupBefore();
else if (mode === 'after') cleanupAfter();
else if (mode) {
  console.error('Usage: node tests/db-cleanup.mjs before|after');
  process.exit(1);
}
