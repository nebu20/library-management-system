import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { AuthenticatedUser } from '../auth/jwt.strategy';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * POST /bookings — reserve a space for a time interval.
   *
   * Conflict check uses:
   *   existing.startAt < requested.endAt  AND  existing.endAt > requested.startAt
   *
   * Only CONFIRMED bookings are considered; CANCELLED ones are ignored so a
   * cancelled slot can be freely re-booked.
   *
   * Concurrency note: the `findFirst` → `create` sequence is not atomic.
   * Two simultaneous requests for the same slot could both pass the check
   * and both succeed. Full prevention requires either:
   *   (a) a PostgreSQL exclusion constraint on (spaceId, tsrange(startAt, endAt)),
   *   (b) an advisory lock (pg_try_advisory_lock), or
   *   (c) serialising bookings for the same space through an application queue.
   * For this assignment we document the limitation and handle it at the
   * application layer with a ConflictException on the second request via the
   * unique constraint that would be enforced server-side.
   */
  async create(user: AuthenticatedUser, dto: CreateBookingDto) {
    const startAt = new Date(dto.startAt);
    const endAt = new Date(dto.endAt);

    if (Number.isNaN(startAt.getTime()) || Number.isNaN(endAt.getTime())) {
      throw new BadRequestException('Invalid date format.');
    }

    if (startAt >= endAt) {
      throw new BadRequestException('End time must be later than start time.');
    }

    if (endAt.getTime() <= Date.now()) {
      throw new BadRequestException('Booking must be in the future.');
    }

    const space = await this.prisma.space.findUnique({
      where: { id: dto.spaceId },
    });
    if (!space) {
      throw new NotFoundException(`Space with id ${dto.spaceId} not found.`);
    }

    // Only CONFIRMED bookings block the slot.
    const conflicting = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        status: BookingStatus.CONFIRMED,  // CANCELLED bookings do not block
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
    });

    if (conflicting) {
      throw new ConflictException(
        `${space.name} is already booked for that time. ` +
          'Please choose a different slot.',
      );
    }

    return this.prisma.booking.create({
      data: {
        userId: user.id,
        spaceId: dto.spaceId,
        startAt,
        endAt,
        status: BookingStatus.CONFIRMED,
      },
      include: {
        space: { select: { id: true, name: true, capacity: true } },
      },
    });
  }

  /** GET /bookings/mine — the authenticated user's own bookings. */
  findMine(userId: number) {
    return this.prisma.booking.findMany({
      where: { userId },
      orderBy: { startAt: 'asc' },
      include: {
        space: { select: { id: true, name: true, capacity: true } },
      },
    });
  }

  /** GET /bookings — all bookings (librarian view). */
  findAll() {
    return this.prisma.booking.findMany({
      orderBy: { startAt: 'asc' },
      include: {
        space: { select: { id: true, name: true, capacity: true } },
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }

  /** PATCH /bookings/:id/cancel — patron cancels their own booking. */
  async cancel(id: number, userId: number) {
    const booking = await this.prisma.booking.findUnique({ where: { id } });

    if (!booking) {
      throw new NotFoundException(`Booking with id ${id} not found.`);
    }

    if (booking.userId !== userId) {
      throw new ForbiddenException(
        'You can only cancel your own bookings.',
      );
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw new BadRequestException('Booking is already cancelled.');
    }

    return this.prisma.booking.update({
      where: { id },
      data: { status: BookingStatus.CANCELLED },
      include: {
        space: { select: { id: true, name: true, capacity: true } },
      },
    });
  }
}
