import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { GenresModule } from './genres/genres.module';
import { BooksModule } from './books/books.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';

/**
 * Root application module.
 *
 * - PrismaModule  → database access (@Global, available everywhere)
 * - GenresModule  → /genres CRUD
 * - BooksModule   → /books CRUD + filtering, search, pagination
 * - AuthModule    → /auth/register, /auth/login, JWT infrastructure
 * - UsersModule   → /users/profile (authenticated)
 */
@Module({
  imports: [
    PrismaModule,
    GenresModule,
    BooksModule,
    AuthModule,
    UsersModule,
  ],
})
export class AppModule {}
