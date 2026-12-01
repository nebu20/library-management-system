import {
  Controller,
  Get,
  NotFoundException,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { AuthService, SafeUser } from '../auth/auth.service';

/**
 * GET /users/profile
 * Returns the authenticated user's own record (no password hash).
 * Uses @Req() to read the user attached by the JwtAuthGuard.
 */
@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly authService: AuthService) {}

  @Get('profile')
  async getProfile(@Req() req: Request): Promise<SafeUser> {
    const user = req.user as AuthenticatedUser;

    const profile = await this.authService.findUserById(user.id);
    if (!profile) {
      throw new NotFoundException('User no longer exists.');
    }
    return profile;
  }
}
