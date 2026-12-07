/**
 * Unit tests for BorrowRequestsService.updateStatus().
 *
 * PrismaService is provided as a fully-mocked object — no real database
 * connection is ever made. We control the return values of every Prisma call
 * so the tests are deterministic regardless of database state.
 *
 * The fine calculator (calculateFine) is exercised through the service so we
 * also validate that the correct fine amount reaches the Prisma update call.
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BorrowStatus } from '@prisma/client';
import { BorrowRequestsService } from './borrow-requests.service';
import { PrismaService } from '../prisma/prisma.service';

// ─────────────────────────────────────────────────────────────────────────────
// Shared test-data factories
// ─────────────────────────────────────────────────────────────────────────────

/** Build a minimal BorrowRequest record for use as a mock return value. */
function makeRequest(overrides: Partial<Record<string, any>> = {}) {
  return {
    id: 1,
    status: BorrowStatus.PENDING,
    dueDate: null,
    returnedAt: null,
    fineAmount: 0,
    createdAt: new Date('2027-01-01'),
    updatedAt: new Date('2027-01-01'),
    userId: 10,
    bookId: 20,
    user: { id: 10, name: 'Pat Patron', email: 'patron@test.com' },
    book: { id: 20, title: 'Dune', author: 'Herbert', genre: { id: 1, name: 'SciFi' } },
    ...overrides,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Setup
// ─────────────────────────────────────────────────────────────────────────────

describe('BorrowRequestsService', () => {
  let service: BorrowRequestsService;
  let prisma: {
    borrowRequest: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    book: { findMany: jest.Mock };
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      borrowRequest: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      book: { findMany: jest.fn() },
      $transaction: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BorrowRequestsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<BorrowRequestsService>(BorrowRequestsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — guard: id not found
  // ─────────────────────────────────────────────────────────────────────────

  describe('updateStatus — not found', () => {
    it('throws NotFoundException when request does not exist', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(null);
      await expect(
        service.updateStatus(999, { status: BorrowStatus.APPROVED, dueDate: '2027-06-01T00:00:00Z' }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — PENDING → APPROVED
  // ─────────────────────────────────────────────────────────────────────────

  describe('PENDING → APPROVED', () => {
    it('throws BadRequestException when dueDate is missing', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(makeRequest());
      await expect(
        service.updateStatus(1, { status: BorrowStatus.APPROVED }),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException message mentioning dueDate', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(makeRequest());
      await expect(
        service.updateStatus(1, { status: BorrowStatus.APPROVED }),
      ).rejects.toThrow(/dueDate/);
    });

    it('succeeds and stores the dueDate when provided', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(makeRequest());
      const updated = makeRequest({ status: BorrowStatus.APPROVED, dueDate: new Date('2027-06-01') });
      prisma.borrowRequest.update.mockResolvedValue(updated);

      const result = await service.updateStatus(1, {
        status: BorrowStatus.APPROVED,
        dueDate: '2027-06-01T00:00:00.000Z',
      });

      expect(result.status).toBe(BorrowStatus.APPROVED);
      // The Prisma update must receive the parsed dueDate
      const updateCall = prisma.borrowRequest.update.mock.calls[0][0];
      expect(updateCall.data.status).toBe(BorrowStatus.APPROVED);
      expect(updateCall.data.dueDate).toEqual(new Date('2027-06-01T00:00:00.000Z'));
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — PENDING → REJECTED
  // ─────────────────────────────────────────────────────────────────────────

  describe('PENDING → REJECTED', () => {
    it('succeeds without dueDate', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(makeRequest());
      const updated = makeRequest({ status: BorrowStatus.REJECTED });
      prisma.borrowRequest.update.mockResolvedValue(updated);

      const result = await service.updateStatus(1, { status: BorrowStatus.REJECTED });
      expect(result.status).toBe(BorrowStatus.REJECTED);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — APPROVED → RETURNED  (fine logic)
  // ─────────────────────────────────────────────────────────────────────────

  describe('APPROVED → RETURNED', () => {
    it('stores returnedAt and calculates a fine > 0 when returned late', async () => {
      // dueDate: 2027-01-10, returnedAt will be ~now > dueDate → fine = 7 days × 0.5 = 3.5 for example
      // We use a past dueDate so the fine is deterministically > 0.
      const pastDue = new Date('2026-01-01T00:00:00.000Z');
      prisma.borrowRequest.findUnique.mockResolvedValue(
        makeRequest({ status: BorrowStatus.APPROVED, dueDate: pastDue }),
      );
      prisma.borrowRequest.update.mockImplementation((args) =>
        Promise.resolve(makeRequest({ status: BorrowStatus.RETURNED, ...args.data })),
      );

      await service.updateStatus(1, { status: BorrowStatus.RETURNED });

      const updateCall = prisma.borrowRequest.update.mock.calls[0][0];
      expect(updateCall.data.status).toBe(BorrowStatus.RETURNED);
      expect(updateCall.data.returnedAt).toBeInstanceOf(Date);
      // Fine must be positive since we returned after dueDate
      expect(updateCall.data.fineAmount).toBeGreaterThan(0);
    });

    it('stores returnedAt and fine = 0 when returned before due date', async () => {
      // dueDate far in the future → fine should be 0
      const futureDue = new Date('2099-12-31T00:00:00.000Z');
      prisma.borrowRequest.findUnique.mockResolvedValue(
        makeRequest({ status: BorrowStatus.APPROVED, dueDate: futureDue }),
      );
      prisma.borrowRequest.update.mockImplementation((args) =>
        Promise.resolve(makeRequest({ status: BorrowStatus.RETURNED, ...args.data })),
      );

      await service.updateStatus(1, { status: BorrowStatus.RETURNED });

      const updateCall = prisma.borrowRequest.update.mock.calls[0][0];
      expect(updateCall.data.fineAmount).toBe(0);
    });

    it('stores returnedAt even when dueDate was never set (no fine)', async () => {
      // dueDate is null — service should not crash and should NOT set fineAmount
      prisma.borrowRequest.findUnique.mockResolvedValue(
        makeRequest({ status: BorrowStatus.APPROVED, dueDate: null }),
      );
      prisma.borrowRequest.update.mockImplementation((args) =>
        Promise.resolve(makeRequest({ status: BorrowStatus.RETURNED, ...args.data })),
      );

      await service.updateStatus(1, { status: BorrowStatus.RETURNED });

      const updateCall = prisma.borrowRequest.update.mock.calls[0][0];
      expect(updateCall.data.returnedAt).toBeInstanceOf(Date);
      // fineAmount should not be in the update data when dueDate was null
      expect(updateCall.data.fineAmount).toBeUndefined();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — APPROVED → OVERDUE
  // ─────────────────────────────────────────────────────────────────────────

  describe('APPROVED → OVERDUE', () => {
    it('succeeds', async () => {
      prisma.borrowRequest.findUnique.mockResolvedValue(
        makeRequest({ status: BorrowStatus.APPROVED, dueDate: new Date('2026-01-01') }),
      );
      const updated = makeRequest({ status: BorrowStatus.OVERDUE });
      prisma.borrowRequest.update.mockResolvedValue(updated);

      const result = await service.updateStatus(1, { status: BorrowStatus.OVERDUE });
      expect(result.status).toBe(BorrowStatus.OVERDUE);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — OVERDUE → RETURNED
  // ─────────────────────────────────────────────────────────────────────────

  describe('OVERDUE → RETURNED', () => {
    it('succeeds and calculates fine', async () => {
      const pastDue = new Date('2026-01-01T00:00:00.000Z');
      prisma.borrowRequest.findUnique.mockResolvedValue(
        makeRequest({ status: BorrowStatus.OVERDUE, dueDate: pastDue }),
      );
      prisma.borrowRequest.update.mockImplementation((args) =>
        Promise.resolve(makeRequest({ status: BorrowStatus.RETURNED, ...args.data })),
      );

      await service.updateStatus(1, { status: BorrowStatus.RETURNED });

      const updateCall = prisma.borrowRequest.update.mock.calls[0][0];
      expect(updateCall.data.status).toBe(BorrowStatus.RETURNED);
      expect(updateCall.data.fineAmount).toBeGreaterThan(0);
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // updateStatus — invalid transitions
  // ─────────────────────────────────────────────────────────────────────────

  describe('invalid transitions', () => {
    const invalidCases: Array<[BorrowStatus, BorrowStatus]> = [
      [BorrowStatus.RETURNED,  BorrowStatus.APPROVED],
      [BorrowStatus.RETURNED,  BorrowStatus.OVERDUE],
      [BorrowStatus.REJECTED,  BorrowStatus.RETURNED],
      [BorrowStatus.REJECTED,  BorrowStatus.APPROVED],
      [BorrowStatus.PENDING,   BorrowStatus.RETURNED],
      [BorrowStatus.PENDING,   BorrowStatus.OVERDUE],
    ];

    for (const [from, to] of invalidCases) {
      it(`${from} → ${to} throws BadRequestException`, async () => {
        prisma.borrowRequest.findUnique.mockResolvedValue(
          makeRequest({
            status: from,
            dueDate: from === BorrowStatus.APPROVED || from === BorrowStatus.OVERDUE
              ? new Date('2026-01-01')
              : null,
          }),
        );
        await expect(
          service.updateStatus(1, {
            status: to,
            ...(to === BorrowStatus.APPROVED ? { dueDate: '2027-06-01T00:00:00Z' } : {}),
          }),
        ).rejects.toThrow(BadRequestException);
      });
    }
  });
});
