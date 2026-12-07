/**
 * Unit tests for BookingsService.
 *
 * PrismaService is provided as a fully-mocked object — no real database
 * connection is ever made. We stub exactly the Prisma methods that the
 * service calls so the tests are deterministic and self-contained.
 */
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BookingStatus } from '@prisma/client';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { Role } from '@prisma/client';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function makeUser(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return { id: 1, email: 'patron@test.com', role: Role.PATRON, ...overrides };
}

function makeSpace(overrides: Partial<Record<string, any>> = {}) {
  return { id: 1, name: 'Reading Room', capacity: 10, ...overrides };
}

function makeBooking(overrides: Partial<Record<string, any>> = {}) {
  return {
    id: 1,
    status: BookingStatus.CONFIRMED,
    startAt: new Date('2027-06-01T10:00:00.000Z'),
    endAt:   new Date('2027-06-01T12:00:00.000Z'),
    userId: 1,
    spaceId: 1,
    ...overrides,
  };
}

/** Returns an ISO string for a datetime N days in the future from now. */
function futureISO(deltaDays = 1, hour = 10): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + deltaDays);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

// ─────────────────────────────────────────────────────────────────────────────
// Setup
// ─────────────────────────────────────────────────────────────────────────────

describe('BookingsService', () => {
  let service: BookingsService;
  let prisma: {
    space:   { findUnique: jest.Mock };
    booking: { findFirst: jest.Mock; create: jest.Mock; findMany: jest.Mock; findUnique: jest.Mock; update: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      space: {
        findUnique: jest.fn(),
      },
      booking: {
        findFirst:  jest.fn(),
        create:     jest.fn(),
        findMany:   jest.fn(),
        findUnique: jest.fn(),
        update:     jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─────────────────────────────────────────────────────────────────────────
  // create — input validation
  // ─────────────────────────────────────────────────────────────────────────

  describe('create — input validation', () => {
    it('throws BadRequestException when endAt <= startAt (same time)', async () => {
      const t = futureISO(1, 10);
      await expect(
        service.create(makeUser(), { spaceId: 1, startAt: t, endAt: t }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when endAt is before startAt', async () => {
      await expect(
        service.create(makeUser(), {
          spaceId: 1,
          startAt: futureISO(1, 12),
          endAt:   futureISO(1, 10),   // end before start
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when the booking is entirely in the past', async () => {
      // Both timestamps are in 2020 — well before now
      await expect(
        service.create(makeUser(), {
          spaceId: 1,
          startAt: '2020-01-01T10:00:00.000Z',
          endAt:   '2020-01-01T12:00:00.000Z',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws NotFoundException when space does not exist', async () => {
      prisma.space.findUnique.mockResolvedValue(null);
      await expect(
        service.create(makeUser(), {
          spaceId: 999,
          startAt: futureISO(1, 10),
          endAt:   futureISO(1, 12),
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // create — booking conflict
  // ─────────────────────────────────────────────────────────────────────────

  describe('create — conflict prevention', () => {
    const dto = {
      spaceId: 1,
      startAt: futureISO(2, 10),
      endAt:   futureISO(2, 12),
    };

    it('throws ConflictException when a CONFIRMED booking overlaps', async () => {
      prisma.space.findUnique.mockResolvedValue(makeSpace());
      // Simulate an existing CONFIRMED booking that overlaps
      prisma.booking.findFirst.mockResolvedValue(makeBooking());

      await expect(service.create(makeUser(), dto)).rejects.toThrow(ConflictException);
    });

    it('passes the correct overlap condition to findFirst (only CONFIRMED)', async () => {
      prisma.space.findUnique.mockResolvedValue(makeSpace());
      prisma.booking.findFirst.mockResolvedValue(null);  // no conflict
      prisma.booking.create.mockResolvedValue(makeBooking());

      await service.create(makeUser(), dto);

      const findFirstCall = prisma.booking.findFirst.mock.calls[0][0];
      expect(findFirstCall.where.status).toBe(BookingStatus.CONFIRMED);
      // Overlap condition: existing.startAt < requested.endAt AND existing.endAt > requested.startAt
      expect(findFirstCall.where.startAt).toHaveProperty('lt');
      expect(findFirstCall.where.endAt).toHaveProperty('gt');
    });

    it('does NOT throw when the only existing booking for that slot is CANCELLED', async () => {
      prisma.space.findUnique.mockResolvedValue(makeSpace());
      // findFirst returns null because CANCELLED bookings are excluded by the query
      prisma.booking.findFirst.mockResolvedValue(null);
      const created = makeBooking();
      prisma.booking.create.mockResolvedValue(created);

      const result = await service.create(makeUser(), dto);
      expect(result).toBeDefined();
      // Verify CANCELLED was filtered out: only CONFIRMED in the query
      const findFirstCall = prisma.booking.findFirst.mock.calls[0][0];
      expect(findFirstCall.where.status).toBe(BookingStatus.CONFIRMED);
    });

    it('creates the booking with CONFIRMED status when no conflict exists', async () => {
      prisma.space.findUnique.mockResolvedValue(makeSpace());
      prisma.booking.findFirst.mockResolvedValue(null);
      const created = makeBooking({ userId: 1 });
      prisma.booking.create.mockResolvedValue(created);

      await service.create(makeUser(), dto);

      const createCall = prisma.booking.create.mock.calls[0][0];
      expect(createCall.data.status).toBe(BookingStatus.CONFIRMED);
      expect(createCall.data.userId).toBe(1);
      expect(createCall.data.spaceId).toBe(dto.spaceId);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // cancel
  // ─────────────────────────────────────────────────────────────────────────

  describe('cancel', () => {
    it('throws NotFoundException when booking does not exist', async () => {
      prisma.booking.findUnique.mockResolvedValue(null);
      await expect(service.cancel(999, 1)).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException when user does not own the booking', async () => {
      prisma.booking.findUnique.mockResolvedValue(
        makeBooking({ userId: 99 }), // owned by user 99, not user 1
      );
      await expect(service.cancel(1, 1 /* caller is user 1 */)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('throws BadRequestException when booking is already CANCELLED', async () => {
      prisma.booking.findUnique.mockResolvedValue(
        makeBooking({ userId: 1, status: BookingStatus.CANCELLED }),
      );
      await expect(service.cancel(1, 1)).rejects.toThrow(BadRequestException);
    });

    it('cancels the booking successfully when the caller owns it', async () => {
      prisma.booking.findUnique.mockResolvedValue(makeBooking({ userId: 1 }));
      const cancelled = makeBooking({ userId: 1, status: BookingStatus.CANCELLED });
      prisma.booking.update.mockResolvedValue(cancelled);

      const result = await service.cancel(1, 1);
      expect(result.status).toBe(BookingStatus.CANCELLED);

      const updateCall = prisma.booking.update.mock.calls[0][0];
      expect(updateCall.where.id).toBe(1);
      expect(updateCall.data.status).toBe(BookingStatus.CANCELLED);
    });
  });
});
