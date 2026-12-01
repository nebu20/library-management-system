import { SetMetadata } from '@nestjs/common';
import { Role } from '@prisma/client';

export const ROLES_KEY = 'roles';

/**
 * Route-level role requirement.
 *
 * Usage:
 *   @Roles(Role.LIBRARIAN)
 *   @UseGuards(JwtAuthGuard, RolesGuard)
 *
 * The RolesGuard reads this metadata and compares it to req.user.role.
 */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
