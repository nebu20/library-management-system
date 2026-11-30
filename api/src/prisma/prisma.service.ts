import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * PrismaService wraps PrismaClient so it fits naturally into NestJS's
 * dependency-injection container.
 *
 * - `OnModuleInit`    → opens the database connection when the module starts.
 * - `OnModuleDestroy` → closes the connection when the application shuts down
 *                       (e.g. process.exit, Ctrl+C, or test teardown).
 */
@Injectable()
export class PrismaService extends PrismaClient
  implements OnModuleInit, OnModuleDestroy {

  /**
   * Called automatically by NestJS after all module dependencies have been
   * resolved and the module is ready to use.
   * Opening the connection here (rather than in the constructor) keeps
   * lifecycle management explicit and testable.
   */
  async onModuleInit(): Promise<void> {
    await this.$connect();
  }

  /**
   * Called automatically by NestJS when the application is shutting down.
   * Closing the connection here prevents open-handle warnings and allows
   * the process to exit cleanly.
   */
  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
