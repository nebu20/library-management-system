import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Guard that rejects requests without a valid Bearer JWT.
 * Applied per-route (or globally) wherever authentication is required.
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
