/**
 * Jest globalSetup — runs once before all E2E test suites in a worker process.
 *
 * Responsibilities:
 *   1. Validate TEST_DATABASE_URL is present and points at the correct isolated
 *      database.  Stops with a clear error if either condition fails.
 *   2. Set process.env.DATABASE_URL to the validated test URL so that the
 *      NestJS app (AppModule → PrismaModule → PrismaService) uses it when
 *      each test suite initialises.
 *   3. Set a permissive throttle override variable so E2E login calls do not
 *      hit the production 5-per-minute limit.
 *
 * This file intentionally does NOT:
 *   - Connect to PostgreSQL or run any SQL.
 *   - Run migrations or seed data.
 *   - Drop or create databases.
 *   - Log credentials.
 */

const REQUIRED_TEST_DB_NAME = 'library_management_system_test';
const DEV_DB_NAME           = 'library_management_system';

export default async function globalSetup(): Promise<void> {
  // ── 1. Require an explicit test database URL ──────────────────────────────
  const testUrl = process.env.TEST_DATABASE_URL;

  if (!testUrl || testUrl.trim() === '') {
    throw new Error(
      '[E2E setup] TEST_DATABASE_URL is not set.\n' +
        `Set it to a PostgreSQL URL whose database name is exactly "${REQUIRED_TEST_DB_NAME}".\n` +
        'Example: TEST_DATABASE_URL=postgresql://USER:PASSWORD@localhost:5432/' +
        REQUIRED_TEST_DB_NAME +
        '?schema=public',
    );
  }

  // ── 2. Parse and validate the database name ───────────────────────────────
  // The URL format is:  postgresql://user:pass@host:port/database?...
  // We extract the path component and strip the leading '/'.
  let parsedDbName: string;
  try {
    const url = new URL(testUrl);

    // 2a. Scheme check — must be postgresql:// or postgres:// (Prisma accepts both).
    if (url.protocol !== 'postgresql:' && url.protocol !== 'postgres:') {
      throw new Error(
        `[E2E setup] TEST_DATABASE_URL must use the postgresql:// or postgres:// scheme. ` +
          `Got scheme: "${url.protocol.replace(':', '')}"`,
      );
    }

    parsedDbName = url.pathname.replace(/^\//, '').split('?')[0];
  } catch (err) {
    // Re-throw errors we threw ourselves (scheme check, name check below).
    if ((err as Error).message.startsWith('[E2E setup]')) throw err;
    throw new Error(
      `[E2E setup] TEST_DATABASE_URL is not a valid URL: ${redactUrl(testUrl)}`,
    );
  }

  if (parsedDbName === DEV_DB_NAME) {
    throw new Error(
      `[E2E setup] TEST_DATABASE_URL points at the DEVELOPMENT database ` +
        `("${DEV_DB_NAME}"). ` +
        `E2E tests must use the isolated test database ` +
        `("${REQUIRED_TEST_DB_NAME}"). ` +
        'Refusing to proceed to protect development data.',
    );
  }

  if (parsedDbName !== REQUIRED_TEST_DB_NAME) {
    throw new Error(
      `[E2E setup] TEST_DATABASE_URL points at an unexpected database: "${parsedDbName}". ` +
        `The E2E test database must be named exactly "${REQUIRED_TEST_DB_NAME}". ` +
        `Got: ${redactUrl(testUrl)}`,
    );
  }

  // ── 3. Override DATABASE_URL for the test process ─────────────────────────
  // PrismaClient reads DATABASE_URL from process.env at construction time.
  // Setting it here (before any test suite module is imported) ensures the
  // NestJS app always connects to the test database.
  process.env.DATABASE_URL = testUrl;

  // ── 4. Set throttle override ──────────────────────────────────────────────
  // E2E tests may call POST /auth/login multiple times in rapid succession.
  // The production throttle is 5/min on the login route. We set a flag that
  // the createTestApp() helper reads to replace the throttler with a very
  // high limit — this affects only the in-process test app, not production.
  process.env.E2E_THROTTLE_LIMIT = '10000';

  console.log(
    `[E2E setup] DATABASE_URL overridden → target database: "${parsedDbName}" ✓`,
  );
}

/**
 * Remove credentials from a URL for safe logging.
 * Returns just scheme + host + path, never user/password.
 */
function redactUrl(raw: string): string {
  try {
    const u = new URL(raw);
    return `${u.protocol}//${u.hostname}:${u.port}${u.pathname}`;
  } catch {
    return '[unparseable URL]';
  }
}
