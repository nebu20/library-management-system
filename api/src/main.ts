import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

/**
 * Application entry point.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);

  // Global validation:
  // - whitelist: strips properties that are not declared in the DTO
  // - forbidNonWhitelisted: rejects requests that contain unknown props
  // - transform: converts payloads (e.g. query strings) to DTO instances
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Allow cross-origin requests from any frontend during development.
  app.enableCors();

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  console.log(`🚀  Application is running on: http://localhost:${port}`);
}

bootstrap();
