import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/**
 * PrismaModule registers PrismaService with NestJS.
 *
 * The `@Global()` decorator makes PrismaService available throughout the
 * entire application without needing to import PrismaModule in every feature
 * module. This is intentional for a data-layer service used everywhere.
 */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
