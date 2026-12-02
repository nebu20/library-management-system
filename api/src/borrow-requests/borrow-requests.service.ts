import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BorrowStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { CreateBorrowRequestDto } from './dto/create-borrow-request.dto';
import {
  UpdateBorrowStatusDto,
  ALLOWED_LIBRARIAN_TRANSITIONS,
} from './dto/update-borrow-status.dto';
import { calculateFine } from './fine-calculator';

/** Daily fine rate in GBP (configurable; kept here for visibility). */
const FINE_RATE_PER_DAY = 0.5;

/** Shared include clause so responses are consistent across endpoints. */
const borrowRequestInclude: Prisma.BorrowRequestInclude = {
  user: { select: { id: true, name: true, email: true } },
  book: {
    select: {
      id: true,
      title: true,
      author: true,
      genre: { select: { id: true, name: true } },
    },
  },
};

/** Valid status transitions (prev → next). Keeps workflow logic in one place. */
const VALID_TRANSITIONS: Partial<Record<BorrowStatus, BorrowStatus[]>> = {
  [BorrowStatus.PENDING]: [BorrowStatus.APPROVED, BorrowStatus.REJECTED],
  [BorrowStatus.APPROVED]: [BorrowStatus.RETURNED, BorrowStatus.OVERDUE],
  [BorrowStatus.OVERDUE]: [BorrowStatus.RETURNED],
};

@Injectable()
export class BorrowRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── POST /borrow-requests ─────────────────────────────────────────────────

  /**
   * Create one BorrowRequest per book in the caller's reading list.
   *
   * Guards:
   *  - all book IDs must exist
   *  - no PENDING or APPROVED request already exists for (user, book)
   *
   * Uses a Prisma interactive transaction so either all requests are
   * created or none are (all-or-nothing).
   */
  async create(user: AuthenticatedUser, dto: CreateBorrowRequestDto) {
    const { bookIds } = dto;

    return this.prisma.$transaction(async (tx) => {
      // 1. Verify every requested book exists.
      const books = await tx.book.findMany({
        where: { id: { in: bookIds } },
        select: { id: true, title: true },
      });

      const foundIds = new Set(books.map((b) => b.id));
      const missing = bookIds.filter((id) => !foundIds.has(id));
      if (missing.length > 0) {
        throw new BadRequestException(
          `Book ID(s) not found: ${missing.join(', ')}.`,
        );
      }

      // 2. Reject any book that already has a PENDING or APPROVED request
      //    from this patron (avoid duplicate active requests).
      const duplicates = await tx.borrowRequest.findMany({
        where: {
          userId: user.id,
          bookId: { in: bookIds },
          status: { in: [BorrowStatus.PENDING, BorrowStatus.APPROVED] },
        },
        select: { bookId: true },
      });

      if (duplicates.length > 0) {
        const dupIds = duplicates.map((r) => r.bookId).join(', ');
        throw new BadRequestException(
          `You already have an active request for book ID(s): ${dupIds}.`,
        );
      }

      // 3. Create all requests in the same transaction.
      const created = await Promise.all(
        bookIds.map((bookId) =>
          tx.borrowRequest.create({
            data: { userId: user.id, bookId },
            include: borrowRequestInclude,
          }),
        ),
      );

      return { created: created.length, requests: created };
    });
  }

  // ── GET /borrow-requests (librarian) ─────────────────────────────────────

  findAll() {
    return this.prisma.borrowRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: borrowRequestInclude,
    });
  }

  // ── GET /borrow-requests/mine (patron) ───────────────────────────────────

  findMine(userId: number) {
    return this.prisma.borrowRequest.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: borrowRequestInclude,
    });
  }

  // ── GET /borrow-requests/:id (librarian) ─────────────────────────────────

  async findOne(id: number) {
    const req = await this.prisma.borrowRequest.findUnique({
      where: { id },
      include: borrowRequestInclude,
    });
    if (!req) {
      throw new NotFoundException(`Borrow request with id ${id} not found.`);
    }
    return req;
  }

  // ── PATCH /borrow-requests/:id/status (librarian) ────────────────────────

  /**
   * Update the status of a borrow request.
   *
   * Rules:
   *  - Only transitions in VALID_TRANSITIONS are allowed.
   *  - APPROVED requires a dueDate.
   *  - RETURNED calculates and stores the fine (if any).
   *  - Fine cannot be re-calculated after the first RETURNED.
   */
  async updateStatus(id: number, dto: UpdateBorrowStatusDto) {
    // Reject statuses patrons could set if they somehow called this.
    if (!ALLOWED_LIBRARIAN_TRANSITIONS.includes(dto.status)) {
      throw new BadRequestException(
        `${dto.status} is not a valid transition for a librarian.`,
      );
    }

    const request = await this.findOne(id);

    // Validate the transition.
    const allowedNext = VALID_TRANSITIONS[request.status] ?? [];
    if (!allowedNext.includes(dto.status)) {
      throw new BadRequestException(
        `Cannot transition from ${request.status} to ${dto.status}. ` +
          `Allowed: ${allowedNext.join(', ') || 'none'}.`,
      );
    }

    // APPROVED → dueDate is required.
    if (dto.status === BorrowStatus.APPROVED && !dto.dueDate) {
      throw new BadRequestException(
        'dueDate is required when approving a borrow request.',
      );
    }

    // Build the update payload.
    const data: Prisma.BorrowRequestUpdateInput = { status: dto.status };

    if (dto.status === BorrowStatus.APPROVED && dto.dueDate) {
      data.dueDate = new Date(dto.dueDate);
    }

    if (dto.status === BorrowStatus.RETURNED) {
      const returnedAt = new Date();
      data.returnedAt = returnedAt;

      // Calculate fine if already past the due date.
      if (request.dueDate) {
        data.fineAmount = calculateFine(
          request.dueDate,
          returnedAt,
          FINE_RATE_PER_DAY,
        );
      }
    }

    return this.prisma.borrowRequest.update({
      where: { id },
      data,
      include: borrowRequestInclude,
    });
  }
}
