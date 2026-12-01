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
