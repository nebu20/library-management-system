import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';

/**
 * Root application module.
 * Imports PrismaModule so the PrismaService connection is established when
 * the application starts up.
 */
@Module({
  imports: [PrismaModule],
})
export class AppModule {}
