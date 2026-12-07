/**
 * Unit tests for RolesGuard.
 *
 * No NestJS application, no database, no network. The guard is instantiated
 * directly with a mocked Reflector, and ExecutionContext is built from plain
 * jest.fn() stubs so we control exactly what `req.user` and the route
 * metadata contain.
 */
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Build a minimal ExecutionContext stub.
 * @param user  The object set on req.user (null = missing user).
 * @param roles The roles returned by Reflector.getAllAndOverride (what @Roles()
 *              would have set). Pass undefined to simulate no @Roles() decorator.
 */
function makeContext(
  user: { role: Role } | null,
  roles: Role[] | undefined,
) {
  // We mock Reflector to return `roles` for ROLES_KEY.
  const reflector = {
    getAllAndOverride: jest.fn().mockReturnValue(roles),
  } as unknown as Reflector;

  const request = { user } as any;

  const context = {
    getHandler: jest.fn(),
    getClass: jest.fn(),
    switchToHttp: jest.fn().mockReturnValue({
      getRequest: jest.fn().mockReturnValue(request),
    }),
  } as any;

  const guard = new RolesGuard(reflector);
  return { guard, context, reflector };
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('RolesGuard', () => {
  // ── 1. No @Roles() decorator ───────────────────────────────────────────────

  describe('when no role metadata is present', () => {
    it('allows access regardless of user role (PATRON)', () => {
      const { guard, context } = makeContext(
        { role: Role.PATRON },
        undefined, // no @Roles()
      );
      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows access regardless of user role (LIBRARIAN)', () => {
      const { guard, context } = makeContext(
        { role: Role.LIBRARIAN },
        undefined,
      );
      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows access even when req.user is null', () => {
      const { guard, context } = makeContext(null, undefined);
      expect(guard.canActivate(context)).toBe(true);
    });

    it('allows access when @Roles() is set to an empty array', () => {
      const { guard, context } = makeContext({ role: Role.PATRON }, []);
      expect(guard.canActivate(context)).toBe(true);
    });
  });

  // ── 2. @Roles(Role.LIBRARIAN) ──────────────────────────────────────────────

  describe('when @Roles(Role.LIBRARIAN) is required', () => {
    it('allows a LIBRARIAN user', () => {
      const { guard, context } = makeContext(
        { role: Role.LIBRARIAN },
        [Role.LIBRARIAN],
      );
      expect(guard.canActivate(context)).toBe(true);
    });

    it('throws ForbiddenException for a PATRON user', () => {
      const { guard, context } = makeContext(
        { role: Role.PATRON },
        [Role.LIBRARIAN],
      );
      expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
    });

    it('throws ForbiddenException message mentioning the required role', () => {
      const { guard, context } = makeContext(
        { role: Role.PATRON },
        [Role.LIBRARIAN],
      );
      expect(() => guard.canActivate(context)).toThrow(/LIBRARIAN/);
    });

    it('throws UnauthorizedException when req.user is missing', () => {
      const { guard, context } = makeContext(null, [Role.LIBRARIAN]);
      expect(() => guard.canActivate(context)).toThrow(UnauthorizedException);
    });
  });

  // ── 3. Reflector is queried with the correct key ───────────────────────────

  describe('metadata key usage', () => {
    it('calls Reflector.getAllAndOverride with ROLES_KEY', () => {
      const { guard, context, reflector } = makeContext(
        { role: Role.LIBRARIAN },
        [Role.LIBRARIAN],
      );
      guard.canActivate(context);
      expect(reflector.getAllAndOverride).toHaveBeenCalledWith(
        ROLES_KEY,
        [context.getHandler(), context.getClass()],
      );
    });
  });
});
