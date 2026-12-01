import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { AuthModule } from '../auth/auth.module';

/**
 * Depends on AuthModule for AuthService (user lookup).
 * PrismaService is available via the global PrismaModule.
 */
@Module({
  imports: [AuthModule],
  controllers: [UsersController],
})
export class UsersModule {}
