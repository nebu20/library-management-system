/**
 * Fine calculator — pure, side-effect-free function.
 *
 * No Prisma, no database access, no external services.
 * Easy to unit-test: given dates + rate → deterministic number.
 */

/**
 * Calculate the fine for a returned book.
 *
 * @param dueDate    The date the book was due back.
 * @param returnDate The date the book was actually returned.
 * @param ratePerDay Monetary units charged per overdue day (e.g. 0.50).
 *
 * @returns 0 when the book is returned on time or early.
 *          A positive number (overdueDays × ratePerDay) when late.
 * @throws  When dates are invalid or ratePerDay is negative.
 */
export function calculateFine(
  dueDate: Date,
  returnDate: Date,
  ratePerDay: number,
): number {
  // Guard: refuse obviously invalid inputs so callers get clear errors
  // rather than silent wrong results.
  if (!(dueDate instanceof Date) || isNaN(dueDate.getTime())) {
    throw new Error('dueDate must be a valid Date.');
  }
  if (!(returnDate instanceof Date) || isNaN(returnDate.getTime())) {
    throw new Error('returnDate must be a valid Date.');
  }
  if (typeof ratePerDay !== 'number' || isNaN(ratePerDay) || ratePerDay < 0) {
    throw new Error('ratePerDay must be a non-negative number.');
  }

  // Compare at day granularity (strip the time component) so a book
  // returned at 11 pm on the due date is NOT counted as overdue.
  const dueDay = dayOnly(dueDate);
  const returnDay = dayOnly(returnDate);

  // On time or early → no fine.
  if (returnDay <= dueDay) return 0;

  // Calculate the number of full days overdue.
  const msPerDay = 24 * 60 * 60 * 1000;
  const overdueDays = Math.floor((returnDay - dueDay) / msPerDay);

  // Round to 2 decimal places to avoid floating-point noise in currency.
  return Math.round(overdueDays * ratePerDay * 100) / 100;
}

/**
 * Returns milliseconds representing midnight UTC on the same calendar day
 * as `d`. Strips the time component for consistent day-boundary comparisons.
 */
function dayOnly(d: Date): number {
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
}
