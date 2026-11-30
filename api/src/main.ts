import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * Application entry point.
 *
 * This assignment focuses on the data layer. The HTTP server is started
 * here so the application can be run and the Prisma connection verified,
 * but no REST endpoints are exposed beyond the default NestJS root.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  console.log(`🚀  Application is running on: http://localhost:${port}`);
}

bootstrap();
