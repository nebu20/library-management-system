import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, Role } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateReviewDto } from './dto/create-review.dto';
import { UpdateReviewDto } from './dto/update-review.dto';

/**
 * Include shape used consistently across all service methods.
 * Returns reviewer name only — not email — so the GET is safe to make public.
 */
const reviewInclude: Prisma.ReviewInclude = {
  user: { select: { id: true, name: true } },
};

@Injectable()
export class ReviewsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── POST /reviews ─────────────────────────────────────────────────────────

  /**
   * Create a review.
   *
   * Guards (in order):
   *  1. The book must exist.
   *  2. P2002 on @@unique([userId, bookId]) → 409 ConflictException.
   *
   * userId is sourced exclusively from the verified JWT (AuthenticatedUser),
   * never from the request body.
   */
  async create(user: AuthenticatedUser, bookId: number, dto: CreateReviewDto) {
    // Verify the book exists before writing.
    const book = await this.prisma.book.findUnique({ where: { id: bookId } });
    if (!book) {
      throw new NotFoundException(`Book with id ${bookId} not found.`);
    }

    return this.prisma.review
      .create({
        data: {
          rating: dto.rating,
          comment: dto.comment,
          bookId,
          userId: user.id,
        },
        include: reviewInclude,
      })
      .catch((err) => {
        // @@unique([userId, bookId]) fires when the same user reviews the same book twice.
        if (err?.code === 'P2002') {
          throw new ConflictException(
            'You have already reviewed this book.',
          );
        }
        throw err;
      });
  }

  // ── GET /reviews/book/:bookId ─────────────────────────────────────────────

  /**
   * Public listing of all reviews for a given book.
   * Also returns the average rating so the UI can display it without computing it.
   */
  async findByBook(bookId: number) {
    const book = await this.prisma.book.findUnique({
      where: { id: bookId },
      select: { id: true, title: true },
    });
    if (!book) {
      throw new NotFoundException(`Book with id ${bookId} not found.`);
    }

    const reviews = await this.prisma.review.findMany({
      where: { bookId },
      orderBy: { createdAt: 'desc' },
      include: reviewInclude,
    });

    const avgRating =
      reviews.length > 0
        ? Math.round(
            (reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10,
          ) / 10
        : null;

    return { bookId, avgRating, total: reviews.length, reviews };
  }

  // ── Internal helper ───────────────────────────────────────────────────────

  async findOne(id: number) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: reviewInclude,
    });
    if (!review) {
      throw new NotFoundException(`Review with id ${id} not found.`);
    }
    return review;
  }

  // ── PATCH /reviews/:id ────────────────────────────────────────────────────

  /**
   * Update rating and/or comment.
   * Only the author may edit their own review.
   */
  async update(user: AuthenticatedUser, id: number, dto: UpdateReviewDto) {
    const review = await this.findOne(id);

    if (review.userId !== user.id) {
      throw new ForbiddenException('You can only edit your own reviews.');
    }

    return this.prisma.review.update({
      where: { id },
      data: {
        ...(dto.rating !== undefined && { rating: dto.rating }),
        ...(dto.comment !== undefined && { comment: dto.comment }),
      },
      include: reviewInclude,
    });
  }

  // ── DELETE /reviews/:id ───────────────────────────────────────────────────

  /**
   * Delete a review.
   * Authors may delete their own review; LIBRARIANs may delete any review.
   */
  async remove(user: AuthenticatedUser, id: number) {
    const review = await this.findOne(id);

    if (review.userId !== user.id && user.role !== Role.LIBRARIAN) {
      throw new ForbiddenException(
        'You can only delete your own reviews.',
      );
    }

    await this.prisma.review.delete({ where: { id } });
    return { deleted: true, id };
  }
}
