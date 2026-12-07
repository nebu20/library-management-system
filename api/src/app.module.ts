import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { PrismaModule } from './prisma/prisma.module';
import { GenresModule } from './genres/genres.module';
import { BooksModule } from './books/books.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { SpacesModule } from './spaces/spaces.module';
import { BookingsModule } from './bookings/bookings.module';
import { BorrowRequestsModule } from './borrow-requests/borrow-requests.module';
import { ReviewsModule } from './reviews/reviews.module';

/**
 * Root application module.
 *
 * - PrismaModule  → database access (@Global, available everywhere)
 * - GenresModule  → /genres CRUD
 * - BooksModule   → /books CRUD + filtering, search, pagination
 * - AuthModule    → /auth/register, /auth/login, JWT infrastructure
 * - UsersModule   → /users/profile (authenticated)
 * - SpacesModule  → /spaces (public browsing of bookable spaces)
 * - BookingsModule→ /bookings (authenticated space reservations)
 * - BorrowRequestsModule → /borrow-requests (patron requests + librarian admin)
 * - ReviewsModule → /reviews (book reviews and star ratings)
 */
@Module({
  imports: [
    PrismaModule,
    GenresModule,
    BooksModule,
    AuthModule,
    UsersModule,
    SpacesModule,
    BookingsModule,
    BorrowRequestsModule,
    ReviewsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
