import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { fetchBookById } from '../api.js';
import { useReadingList } from '../context/ReadingListContext.jsx';

/**
 * Full information page for a single book.
 * Uses useParams() to read :id from the URL (e.g. /books/3).
 */
export default function BookDetail() {
  const { id } = useParams();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const { addBook, removeBook, isInList } = useReadingList();
  const saved = book ? isInList(book.id) : false;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setBook(null);

    // The route param is a string; the backend expects a number.
    // If it isn't numeric, the API returns 404 and we show the
    // "not found" state below.
    fetchBookById(id)
      .then((result) => {
        if (cancelled) return;
        if (result === null) {
          setBook(null); // 404 — stays null
        } else {
          setBook(result);
        }
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not load the book.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return (
      <section className="detail" aria-busy="true">
        <p className="hint">Loading book…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="detail">
        <div className="state-box error" role="alert">
          <h2>Something went wrong</h2>
          <p>{error}</p>
          <Link className="btn" to="/">
            ← Back to catalog
          </Link>
        </div>
      </section>
    );
  }

  if (!book) {
    return (
      <section className="detail">
        <div className="state-box">
          <h2>Book not found</h2>
          <p>
            No book with id <code>{id}</code> exists in the catalog.
          </p>
          <Link className="btn" to="/">
            ← Back to catalog
          </Link>
        </div>
      </section>
    );
  }

  const published = book.publishedAt
    ? new Date(book.publishedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : null;

  return (
    <section className="detail">
      <p>
        <Link className="back-link" to="/">
          ← Back to catalog
        </Link>
      </p>

      <article className="detail-card">
        <span className="genre-tag">{book.genre?.name ?? 'No genre'}</span>
        <h1 className="detail-title">{book.title}</h1>
        <p className="detail-author">by {book.author}</p>

        <dl className="detail-facts">
          <div>
            <dt>Genre</dt>
            <dd>{book.genre?.name ?? '—'}</dd>
          </div>
          <div>
            <dt>Author</dt>
            <dd>{book.author}</dd>
          </div>
          <div>
            <dt>ISBN</dt>
            <dd>{book.isbn ?? '—'}</dd>
          </div>
          <div>
            <dt>Copies available</dt>
            <dd>{book.totalCopies}</dd>
          </div>
          <div>
            <dt>Published</dt>
            <dd>{published ?? 'Unknown'}</dd>
          </div>
          <div>
            <dt>Added to catalog</dt>
            <dd>
              {new Date(book.createdAt).toLocaleDateString()}
            </dd>
          </div>
        </dl>

        <button
          className={`btn ${saved ? 'btn-ghost' : ''}`}
          onClick={() => (saved ? removeBook(book.id) : addBook(book))}
        >
          {saved ? '− Remove from reading list' : '+ Add to reading list'}
        </button>
      </article>
    </section>
  );
}
