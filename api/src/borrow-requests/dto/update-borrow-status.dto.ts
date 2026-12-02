import { IsEnum, IsOptional, IsDateString } from 'class-validator';
import { BorrowStatus } from '@prisma/client';

/** Valid transitions a librarian can apply via PATCH /borrow-requests/:id/status */
export const ALLOWED_LIBRARIAN_TRANSITIONS: BorrowStatus[] = [
  BorrowStatus.APPROVED,
  BorrowStatus.REJECTED,
  BorrowStatus.RETURNED,
  BorrowStatus.OVERDUE,
];

export class UpdateBorrowStatusDto {
  @IsEnum(BorrowStatus, {
    message: `status must be one of: ${ALLOWED_LIBRARIAN_TRANSITIONS.join(', ')}`,
  })
  status: BorrowStatus;

  /**
   * Required when status is APPROVED — the librarian sets the due date.
   * ISO 8601 date-time string (e.g. "2027-01-20T00:00:00.000Z").
   */
  @IsOptional()
  @IsDateString({}, { message: 'dueDate must be a valid ISO date-time.' })
  dueDate?: string;
}
