/**
 * Jest globalTeardown — runs once after all E2E test suites complete.
 *
 * Responsibilities:
 *   - Clean up the E2E_THROTTLE_LIMIT environment variable.
 *
 * This file intentionally does NOT:
 *   - Drop or delete the test database (the database is a persistent fixture
 *     created once by a human operator; E2E tests manage their own records).
 *   - Run any SQL.
 *   - Log credentials.
 *
 * Individual test suites are responsible for cleaning up the test records
 * they create (via afterAll hooks in each *.e2e-spec.ts file).
 */
export default async function globalTeardown(): Promise<void> {
  delete process.env.E2E_THROTTLE_LIMIT;
  console.log('[E2E teardown] complete.');
}
