import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from './roles.decorator';

/**
 * Role-based authorization guard.
 *
 * Must run AFTER JwtAuthGuard (it reads req.user, which the JWT guard sets).
 * If a route declares @Roles(...), the authenticated user's role must be
 * one of them, otherwise the request is rejected with 403.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    // Read the roles required by this route from the @Roles() decorator.
    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    // No @Roles() on this route → nothing to enforce here.
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const { user } = context.switchToHttp().getRequest();

    // Should not happen when JwtAuthGuard runs first, but stay defensive.
    if (!user) {
      throw new UnauthorizedException('Authentication required.');
    }

    if (!requiredRoles.includes(user.role)) {
      throw new ForbiddenException(
        `This action requires role: ${requiredRoles.join(' or ')}. ` +
          `You are ${user.role}.`,
      );
    }

    return true;
  }
}
