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

  // CORS configuration.
  // - In production: allow the deployed Vercel frontend URL (FRONTEND_URL env var).
  // - In development: always allow http://localhost:5173 (Vite dev server).
  // - If FRONTEND_URL is not set, fall back to localhost:5173 only.
  // - Never use unrestricted wildcard '*' when a specific origin is configured.
  const allowedOrigins = ['http://localhost:5173'];
  if (process.env.FRONTEND_URL) {
    allowedOrigins.push(process.env.FRONTEND_URL);
  }
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  console.log(`🚀  Application is running on: http://localhost:${port}`);
}

bootstrap();
