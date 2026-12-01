import { useEffect, useMemo, useState } from 'react';
import { fetchBooks } from '../api.js';
import BookCard from './BookCard.jsx';
import SkeletonCard from './SkeletonCard.jsx';

/**
 * Fetches and displays books from GET /books.
 *
 * - Refetches whenever `search` or `genreId` changes.
 * - The backend returns { data, meta } (NOT a plain array) — we read `.data`.
 * - Shows skeleton loading, an error state, and an empty state.
 * - Sorting (stretch) is applied client-side to the current page.
 */
export default function BookGrid({ search, genreId, sortBy = 'default' }) {
  const [books, setBooks] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchBooks({ search, genreId })
      .then((envelope) => {
        if (cancelled) return;
        setBooks(envelope.data ?? []);
        setMeta(envelope.meta ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err.message ||
            'Could not load books. Is the backend running on port 4000?',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    // Re-run when either filter changes; cancel stale responses.
    return () => {
      cancelled = true;
    };
  }, [search, genreId]);

  // Client-side sort of the current page (stretch feature).
  const visibleBooks = useMemo(() => {
    if (sortBy === 'default') return books;
    const key = sortBy; // 'title' | 'author'
    return [...books].sort((a, b) =>
      a[key].localeCompare(b[key], undefined, { sensitivity: 'base' }),
    );
  }, [books, sortBy]);

  // ── Loading state (skeletons) ────────────────────────────────────────────
  if (loading) {
    return (
      <div className="book-grid" aria-busy="true" aria-label="Loading books">
        {Array.from({ length: 8 }).map((_, i) => (
          <SkeletonCard key={i} />
        ))}
      </div>
    );
  }

  // ── Error state ──────────────────────────────────────────────────────────
  if (error) {
    return (
      <div className="state-box error" role="alert">
        <h2>Something went wrong</h2>
        <p>{error}</p>
        <button
          className="btn"
          onClick={() => {
            // Re-run the same effect by nudging the search value.
            window.location.reload();
          }}
        >
          Retry
        </button>
      </div>
    );
  }

  // ── Empty state ─────────────────────────────────────────────────────────
  if (visibleBooks.length === 0) {
    return (
      <div className="state-box">
        <h2>No books found</h2>
        <p>
          {search
            ? `Nothing matches “${search}”${genreId ? ' in this genre' : ''}.`
            : 'The catalog is empty.'}
        </p>
      </div>
    );
  }

  // ── Results ─────────────────────────────────────────────────────────────
  return (
    <>
      <p className="results-count">
        Showing {visibleBooks.length}
        {meta && ` of ${meta.total}`} book{meta && meta.total !== 1 ? 's' : ''}
        {search && ` matching “${search}”`}
      </p>

      <div className="book-grid">
        {visibleBooks.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </>
  );
}
