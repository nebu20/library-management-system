/**
 * Thin fetch wrapper for the NestJS backend.
 *
 * The base URL comes from the Vite environment (client/.env):
 *   VITE_API_URL=http://localhost:4000
 *
 * All requests go through this module so the URL is defined exactly once.
 */

const API_URL = import.meta.env.VITE_API_URL;

if (!API_URL) {
  throw new Error(
    'VITE_API_URL is not set. Copy client/.env.example to client/.env first.',
  );
}

/**
 * Fetch a list of books.
 *
 * The backend (Assignment 2) does NOT return a plain array. It returns:
 *   { data: Book[], meta: { total, page, limit, totalPages, hasNextPage } }
 *
 * @param {{genreId?: number|string, search?: string, page?: number, limit?: number}} params
 */
export async function fetchBooks({ genreId, search, page = 1, limit = 24 } = {}) {
  const query = new URLSearchParams();
  query.set('page', String(page));
  query.set('limit', String(limit));
  if (genreId) query.set('genreId', String(genreId));
  if (search && search.trim() !== '') query.set('search', search.trim());

  const res = await fetch(`${API_URL}/books?${query.toString()}`);

  if (!res.ok) {
    throw new Error(`Failed to load books (HTTP ${res.status}).`);
  }

  // Return the whole envelope so callers can read pagination metadata.
  return res.json();
}

/**
 * Fetch one book by id. 404 → null so the detail page can show
 * a friendly "book not found" state instead of a crash.
 */
export async function fetchBookById(id) {
  const res = await fetch(`${API_URL}/books/${id}`);

  if (res.status === 404) return null;

  if (!res.ok) {
    throw new Error(`Failed to load the book (HTTP ${res.status}).`);
  }

  return res.json();
}

/**
 * Fetch all genres. Returns a plain array:
 *   [{ id, name, _count: { books } }, ...]
 */
export async function fetchGenres() {
  const res = await fetch(`${API_URL}/genres`);

  if (!res.ok) {
    throw new Error(`Failed to load genres (HTTP ${res.status}).`);
  }

  return res.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Authentication
// ─────────────────────────────────────────────────────────────────────────────

/**
 * POST /auth/login  { email, password }
 * → { accessToken: string, user: { id, email, name, role, createdAt, updatedAt } }
 *
 * 401 → throws with the backend's message ("Invalid email or password.").
 * 429 → rate-limited (5 attempts/minute).
 */
export async function login(email, password) {
  const res = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, 'Login failed.'));
  }

  return res.json();
}

/**
 * POST /auth/register  { name, email, password }
 * → SafeUser (no token — the user logs in afterwards).
 * 409 → email already registered.
 */
export async function register(name, email, password) {
  const res = await fetch(`${API_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password }),
  });

  if (!res.ok) {
    throw new Error(await extractErrorMessage(res, 'Registration failed.'));
  }

  return res.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Spaces & bookings (authenticated where noted)
// ─────────────────────────────────────────────────────────────────────────────

/** GET /spaces — public. Returns [{ id, name, capacity, description, _count }] */
export async function fetchSpaces() {
  const res = await fetch(`${API_URL}/spaces`);

  if (!res.ok) {
    throw new Error(`Failed to load spaces (HTTP ${res.status}).`);
  }

  return res.json();
}

/** POST /bookings — requires a Bearer token. */
export async function createBooking(token, { spaceId, startAt, endAt }) {
  const res = await fetch(`${API_URL}/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ spaceId, startAt, endAt }),
  });

  if (!res.ok) {
    throw new Error(
      await extractErrorMessage(res, 'Booking failed (HTTP ' + res.status + ').'),
    );
  }

  return res.json();
}

/** GET /bookings/mine — requires a Bearer token. */
export async function fetchMyBookings(token) {
  const res = await fetch(`${API_URL}/bookings/mine`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to load bookings (HTTP ${res.status}).`);
  }

  return res.json();
}

/** POST /borrow-requests — requires a Bearer token. bookIds from localStorage reading list. */
export async function submitBorrowRequests(token, bookIds) {
  const res = await fetch(`${API_URL}/borrow-requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ bookIds }),
  });

  if (!res.ok) {
    throw new Error(
      await extractErrorMessage(res, 'Failed to submit borrow requests.'),
    );
  }

  return res.json();
}

/** GET /borrow-requests/mine — the patron's own requests. */
export async function fetchMyBorrowRequests(token) {
  const res = await fetch(`${API_URL}/borrow-requests/mine`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(`Failed to load borrow requests (HTTP ${res.status}).`);
  }

  return res.json();
}
export async function fetchProfile(token) {
  const res = await fetch(`${API_URL}/users/profile`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!res.ok) {
    throw new Error(
      await extractErrorMessage(res, 'Failed to load profile (HTTP ' + res.status + ').'),
    );
  }

  return res.json();
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * NestJS error bodies are either { message: string } (HTTP exceptions) or
 * { message: string[] } (ValidationPipe). Flatten both into one message.
 */
async function extractErrorMessage(res, fallback) {
  try {
    const body = await res.json();
    if (Array.isArray(body.message)) {
      return body.message.join(' ');
    }
    if (typeof body.message === 'string') {
      return body.message;
    }
  } catch {
    // body was not JSON — fall through to the fallback.
  }
  return fallback;
}
