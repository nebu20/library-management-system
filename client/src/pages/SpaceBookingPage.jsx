import { useEffect, useState } from 'react';
import {
  fetchSpaces,
  createBooking,
  fetchMyBookings,
} from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Space booking form (Task F).
 *
 * - Spaces come from GET /spaces (public).
 * - Submission goes to POST /bookings with the Bearer token (protected route).
 * - Client-side validation: required fields, future date, end > start.
 *   The backend re-validates everything (overlap, past, ordering).
 */
export default function SpaceBookingPage() {
  const [spaces, setSpaces] = useState([]);
  const [spacesLoading, setSpacesLoading] = useState(true);
  const [spacesError, setSpacesError] = useState(null);

  const [spaceId, setSpaceId] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [myBookings, setMyBookings] = useState([]);

  const { token } = useAuth();

  // Load spaces (and keep the bookings list fresh after each booking).
  const reloadMyBookings = () =>
    fetchMyBookings(token)
      .then(setMyBookings)
      .catch(() => setMyBookings([]));

  useEffect(() => {
    let cancelled = false;
    setSpacesLoading(true);
    fetchSpaces()
      .then((list) => {
        if (cancelled) return;
        setSpaces(list);
        if (list.length > 0) setSpaceId(String(list[0].id));
      })
      .catch((err) => {
        if (!cancelled) setSpacesError(err.message);
      })
      .finally(() => {
        if (!cancelled) setSpacesLoading(false);
      });
    reloadMyBookings();
    return () => {
      cancelled = true;
    };
  }, []);

  function validate() {
    if (!spaceId) return 'Please choose a space.';
    if (!date) return 'Please choose a booking date.';
    if (!startTime) return 'Please choose a start time.';
    if (!endTime) return 'Please choose an end time.';

    const start = new Date(`${date}T${startTime}`);
    const end = new Date(`${date}T${endTime}`);
    const now = new Date();

    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return 'Invalid date or time.';
    }
    if (start < now) {
      return 'The booking date and start time must be in the future.';
    }
    if (end <= start) {
      return 'End time must be later than start time.';
    }
    return null;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSuccess(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSubmitting(true);

    // Compose ISO date-times from the three separate inputs.
    const startAt = new Date(`${date}T${startTime}`).toISOString();
    const endAt = new Date(`${date}T${endTime}`).toISOString();

    try {
      const booking = await createBooking(token, {
        spaceId: Number(spaceId),
        startAt,
        endAt,
      });
      setSuccess(
        `Booked: ${booking.space.name} — ${new Date(
          booking.startAt,
        ).toLocaleString()} to ${new Date(booking.endAt).toLocaleTimeString()}`,
      );
      await reloadMyBookings();
    } catch (err) {
      setError(err.message || 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (spacesLoading) {
    return (
      <section className="booking-page">
        <h1 className="page-title">Book a Space</h1>
        <p className="hint" aria-busy="true">
          Loading spaces…
        </p>
      </section>
    );
  }

  if (spacesError) {
    return (
      <section className="booking-page">
        <h1 className="page-title">Book a Space</h1>
        <div className="state-box error" role="alert">
          <h2>Spaces unavailable</h2>
          <p>{spacesError}</p>
        </div>
      </section>
    );
  }

  // Earliest selectable date = today.
  const today = new Date().toISOString().slice(0, 10);

  return (
    <section className="booking-page">
      <h1 className="page-title">Book a Space</h1>
      <p className="hint">
        Reserve a reading room, study pod, or media lab for your next visit.
      </p>

      <form className="booking-card" onSubmit={handleSubmit} noValidate>
        <div className="form-field">
          <label htmlFor="booking-space">Space</label>
          <select
            id="booking-space"
            value={spaceId}
            onChange={(e) => setSpaceId(e.target.value)}
            disabled={submitting}
          >
            {spaces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} — capacity {s.capacity}
              </option>
            ))}
          </select>
        </div>

        <div className="form-row">
          <div className="form-field">
            <label htmlFor="booking-date">Date</label>
            <input
              id="booking-date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="booking-start">Start time</label>
            <input
              id="booking-start"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-field">
            <label htmlFor="booking-end">End time</label>
            <input
              id="booking-end"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              disabled={submitting}
            />
          </div>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="form-success" role="status">
            ✅ {success}
          </p>
        )}

        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? 'Booking…' : 'Book this space'}
        </button>
      </form>

      {myBookings.length > 0 && (
        <div className="my-bookings">
          <h2>Your bookings</h2>
          <ul className="booking-list">
            {myBookings.map((b) => (
              <li key={b.id}>
                <strong>{b.space.name}</strong> —{' '}
                {new Date(b.startAt).toLocaleString()} →{' '}
                {new Date(b.endAt).toLocaleTimeString()}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
