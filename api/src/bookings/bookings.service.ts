import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ForbiddenException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookingDto } from './dto/create-booking.dto';
import { AuthenticatedUser } from '../auth/jwt.strategy';

@Injectable()
export class BookingsService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * POST /bookings — reserve a space for a time interval.
   * Rules enforced server-side:
   *  - space must exist
   *  - start must be before end
   *  - interval must be in the future
   *  - interval must not overlap an existing booking for the same space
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

    // Overlap check: existing.start < new.end AND existing.end > new.start.
    const overlapping = await this.prisma.booking.findFirst({
      where: {
        spaceId: dto.spaceId,
        startAt: { lt: endAt },
        endAt: { gt: startAt },
      },
    });

    if (overlapping) {
      throw new ForbiddenException(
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
}
