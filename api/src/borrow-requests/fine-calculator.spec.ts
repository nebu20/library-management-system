import { calculateFine } from './fine-calculator';

/**
 * Jest unit tests for the fine calculator.
 *
 * Signature under test: calculateFine(dueDate, returnDate, ratePerDay)
 *
 * All dates use UTC noon to avoid timezone edge cases when stripping to
 * midnight-UTC in dayOnly(). The function normalises both inputs to
 * midnight-UTC before comparing, so the time component should not matter —
 * but keeping them consistent makes the tests easier to reason about.
 */

const RATE = 0.5; // £0.50 per day

function utc(year: number, month: number, day: number): Date {
  // month is 1-based here for readability
  return new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
}

describe('calculateFine', () => {
  // ── 1. On time or early ─────────────────────────────────────────────────

  it('returns 0 when the book is returned before the due date', () => {
    expect(calculateFine(utc(2027, 1, 10), utc(2027, 1, 8), RATE)).toBe(0);
  });

  it('returns 0 when the book is returned exactly on the due date', () => {
    expect(calculateFine(utc(2027, 1, 10), utc(2027, 1, 10), RATE)).toBe(0);
  });

  // ── 2. Late return ──────────────────────────────────────────────────────

  it('calculates the correct fine when the book is 1 day late', () => {
    // 1 day × £0.50 = £0.50
    expect(calculateFine(utc(2027, 1, 10), utc(2027, 1, 11), RATE)).toBe(0.5);
  });

  it('calculates the correct fine when the book is 7 days late', () => {
    // 7 days × £0.50 = £3.50
    expect(calculateFine(utc(2027, 1, 10), utc(2027, 1, 17), RATE)).toBe(3.5);
  });

  it('calculates correctly with a different rate', () => {
    // 3 days × £1.00 = £3.00
    expect(calculateFine(utc(2027, 3, 1), utc(2027, 3, 4), 1.0)).toBe(3.0);
  });

  it('rounds to 2 decimal places', () => {
    // 3 × 0.333 = 0.999 → rounded to 1.00
    expect(calculateFine(utc(2027, 1, 1), utc(2027, 1, 4), 0.333)).toBeCloseTo(1.0, 2);
  });

  // ── 3. Zero rate ────────────────────────────────────────────────────────

  it('returns 0 fine when rate is 0, even if overdue', () => {
    expect(calculateFine(utc(2027, 1, 1), utc(2027, 1, 10), 0)).toBe(0);
  });

  // ── 4. Invalid inputs ───────────────────────────────────────────────────

  it('throws when dueDate is not a Date', () => {
    expect(() =>
      calculateFine('not-a-date' as any, utc(2027, 1, 10), RATE),
    ).toThrow('dueDate must be a valid Date');
  });

  it('throws when returnDate is not a Date', () => {
    expect(() =>
      calculateFine(utc(2027, 1, 10), null as any, RATE),
    ).toThrow('returnDate must be a valid Date');
  });

  it('throws when ratePerDay is negative', () => {
    expect(() =>
      calculateFine(utc(2027, 1, 10), utc(2027, 1, 15), -1),
    ).toThrow('ratePerDay must be a non-negative number');
  });

  it('throws when ratePerDay is NaN', () => {
    expect(() =>
      calculateFine(utc(2027, 1, 10), utc(2027, 1, 15), NaN),
    ).toThrow('ratePerDay must be a non-negative number');
  });
});
