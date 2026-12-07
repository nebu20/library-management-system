/**
 * createTestApp — reusable factory for E2E test suites.
 *
 * Usage in a spec file:
 *
 *   let app: INestApplication;
 *   let prisma: PrismaService;
 *
 *   beforeAll(async () => {
 *     ({ app, prisma } = await createTestApp());
 *   });
 *
 *   // ── IMPORTANT — always close the app in afterAll ──────────────────────
 *   // Every E2E spec MUST call app.close() in afterAll.  This triggers
 *   // NestJS lifecycle hooks (OnModuleDestroy) which disconnect PrismaClient
 *   // cleanly.  Without it, the Jest process may hang on open DB handles.
 *   //
 *   // Use try/finally so the connection is released even when a test fails:
 *   //
 *   //   afterAll(async () => {
 *   //     try {
 *   //       // delete any test-specific records created by this suite
 *   //       await prisma.user.deleteMany({ where: { email: { startsWith: 'e2e-' } } });
 *   //     } finally {
 *   //       await app.close();   // ← always runs, even after a cleanup error
 *   //     }
 *   //   });
 *   // ─────────────────────────────────────────────────────────────────────
 *
 * What it does:
 *   - Builds the full NestJS AppModule (all production modules registered).
 *   - Applies the same global ValidationPipe as main.ts (whitelist + transform).
 *   - Returns the app and a PrismaService reference for direct DB access in
 *     test setup/teardown.
 *
 * Throttler behaviour:
 *   The global ThrottlerModule is configured at 100 req/min (production value).
 *   The login endpoint (POST /auth/login) has its own explicit route-level
 *   limit of 5 req/min set via @Throttle({ default: { limit: 5, ttl: 60_000 } })
 *   in AuthController.  Overriding the global ThrottlerModule options does NOT
 *   remove this per-route decorator — the route-specific limit still applies.
 *
 *   To avoid 429 responses in E2E tests, obtain a token ONCE in beforeAll and
 *   reuse it across all tests in the suite.  Do NOT call POST /auth/login in
 *   every test case.  Example:
 *
 *     let patronToken: string;
 *     let librarianToken: string;
 *
 *     beforeAll(async () => {
 *       ({ app, prisma } = await createTestApp());
 *       const res = await request(app.getHttpServer())
 *         .post('/auth/login')
 *         .send({ email: 'patron@test.invalid', password: 'Password#123' });
 *       patronToken = res.body.accessToken;
 *     });
 *
 *   This approach makes exactly 1 login call per role per suite — well within
 *   the 5-per-minute production limit and safe with no throttler override.
 *
 * Database:
 *   globalSetup (setup.ts) has already overridden process.env.DATABASE_URL to
 *   point at the test database before any module is imported.  createTestApp()
 *   relies on that; it does NOT re-read .env files.
 */

import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
}

export async function createTestApp(): Promise<TestApp> {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app: INestApplication = moduleFixture.createNestApplication();

  // Mirror main.ts exactly — same validation options.
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  await app.init();

  const prisma = moduleFixture.get<PrismaService>(PrismaService);

  return { app, prisma };
}
