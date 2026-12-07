import { Link, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { fetchBookById, fetchBookReviews, createReview, updateReview, deleteReview } from '../api.js';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function Stars({ rating, max = 5 }) {
  return (
    <span className="review-stars" aria-label={`${rating} out of ${max} stars`}>
      {'★'.repeat(rating)}{'☆'.repeat(max - rating)}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// ReviewsSection — rendered below the book detail card
// ─────────────────────────────────────────────────────────────────────────────

function ReviewsSection({ bookId }) {
  const { token, user, isAuthenticated } = useAuth();

  // ── reviews state ─────────────────────────────────────────────────────────
  const [reviewData, setReviewData] = useState(null); // { avgRating, total, reviews }
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [reviewsError, setReviewsError] = useState(null);

  // ── form state ────────────────────────────────────────────────────────────
  const [editingId, setEditingId] = useState(null);    // null = create mode
  const [formRating, setFormRating] = useState(5);
  const [formComment, setFormComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [formSuccess, setFormSuccess] = useState(null);
  const [deletingId, setDeletingId] = useState(null);  // which review is being deleted

  // ── fetch ─────────────────────────────────────────────────────────────────
  const loadReviews = () => {
    setReviewsLoading(true);
    setReviewsError(null);
    return fetchBookReviews(bookId)
      .then(setReviewData)
      .catch((err) => setReviewsError(err.message || 'Could not load reviews.'))
      .finally(() => setReviewsLoading(false));
  };

  useEffect(() => {
    let cancelled = false;
    setReviewsLoading(true);
    setReviewsError(null);

    fetchBookReviews(bookId)
      .then((data) => { if (!cancelled) setReviewData(data); })
      .catch((err) => { if (!cancelled) setReviewsError(err.message || 'Could not load reviews.'); })
      .finally(() => { if (!cancelled) setReviewsLoading(false); });

    return () => { cancelled = true; };
  }, [bookId]);

  // ── derived values ────────────────────────────────────────────────────────
  const reviews = reviewData?.reviews ?? [];
  const ownReview = isAuthenticated
    ? reviews.find((r) => r.user.id === user?.id)
    : null;

  // ── handlers ──────────────────────────────────────────────────────────────
  function startEdit(review) {
    setEditingId(review.id);
    setFormRating(review.rating);
    setFormComment(review.comment ?? '');
    setFormError(null);
    setFormSuccess(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setFormRating(5);
    setFormComment('');
    setFormError(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setSubmitting(true);
    try {
      if (editingId) {
        await updateReview(token, editingId, { rating: formRating, comment: formComment });
        setFormSuccess('Review updated.');
        setEditingId(null);
      } else {
        await createReview(token, bookId, { rating: formRating, comment: formComment });
        setFormSuccess('Review submitted. Thank you!');
      }
      setFormRating(5);
      setFormComment('');
      await loadReviews();
    } catch (err) {
      setFormError(err.message || 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(reviewId) {
    if (!window.confirm('Delete this review?')) return;
    setDeletingId(reviewId);
    try {
      await deleteReview(token, reviewId);
      await loadReviews();
    } catch (err) {
      // Surface the error inline without blocking the whole section
      setReviewsError(err.message || 'Could not delete review.');
    } finally {
      setDeletingId(null);
    }
  }

  // ── render ────────────────────────────────────────────────────────────────
  const isLibrarian = user?.role === 'LIBRARIAN';
  const canSubmitNew = isAuthenticated && !ownReview && !editingId;

  return (
    <section className="reviews-section" aria-label="Reader reviews">
      <h2 className="reviews-heading">
        Reviews
        {reviewData && (
          <span className="reviews-summary">
            {reviewData.avgRating !== null
              ? ` · ★ ${reviewData.avgRating} · ${reviewData.total} review${reviewData.total !== 1 ? 's' : ''}`
              : ` · ${reviewData.total} review${reviewData.total !== 1 ? 's' : ''}`}
          </span>
        )}
      </h2>

      {/* Loading */}
      {reviewsLoading && <p className="hint">Loading reviews…</p>}

      {/* Error */}
      {reviewsError && !reviewsLoading && (
        <p className="form-error" role="alert">{reviewsError}</p>
      )}

      {/* Review list */}
      {!reviewsLoading && !reviewsError && (
        <>
          {reviews.length === 0 ? (
            <p className="hint">
              {isAuthenticated
                ? 'No reviews yet. Be the first to leave one below.'
                : 'No reviews yet.'}
            </p>
          ) : (
            <ul className="review-list">
              {reviews.map((review) => {
                const isOwn = user?.id === review.user.id;
                const isDeleting = deletingId === review.id;
                return (
                  <li key={review.id} className="review-item">
                    <div className="review-item-header">
                      <Stars rating={review.rating} />
                      <span className="review-item-name">{review.user.name}</span>
                      <span className="review-item-date">
                        {new Date(review.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {review.comment && (
                      <p className="review-item-comment">{review.comment}</p>
                    )}
                    <div className="review-item-actions">
                      {/* Owner can edit their own review */}
                      {isOwn && !editingId && (
                        <button
                          className="btn btn-ghost btn-sm"
                          onClick={() => startEdit(review)}
                        >
                          Edit
                        </button>
                      )}
                      {/* Owner or librarian can delete */}
                      {(isOwn || isLibrarian) && (
                        <button
                          className="btn btn-danger-ghost btn-sm"
                          disabled={isDeleting}
                          onClick={() => handleDelete(review.id)}
                        >
                          {isDeleting ? 'Deleting…' : 'Delete'}
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Review form — create or edit */}
          {isAuthenticated ? (
            (canSubmitNew || editingId) ? (
              <form className="review-form" onSubmit={handleSubmit} noValidate>
                <h3 className="review-form-heading">
                  {editingId ? 'Edit your review' : 'Leave a review'}
                </h3>

                {/* Star selector */}
                <div className="star-select" role="group" aria-label="Rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      className={`star-btn ${n <= formRating ? 'star-btn--on' : ''}`}
                      onClick={() => setFormRating(n)}
                      aria-label={`${n} star${n !== 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="star-label">{formRating}/5</span>
                </div>

                <div className="form-field">
                  <label htmlFor="review-comment">
                    Comment <span className="hint">(optional, max 1000 chars)</span>
                  </label>
                  <textarea
                    id="review-comment"
                    className="review-textarea"
                    rows={3}
                    maxLength={1000}
                    placeholder="Share your thoughts…"
                    value={formComment}
                    onChange={(e) => setFormComment(e.target.value)}
                    disabled={submitting}
                  />
                </div>

                {formError && (
                  <p className="form-error" role="alert">{formError}</p>
                )}
                {formSuccess && (
                  <p className="form-success" role="status">{formSuccess}</p>
                )}

                <div className="review-form-actions">
                  <button className="btn" type="submit" disabled={submitting}>
                    {submitting
                      ? 'Submitting…'
                      : editingId ? 'Save changes' : 'Submit review'}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={submitting}
                      onClick={cancelEdit}
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            ) : (
              /* Already has a review and not editing — show success message */
              formSuccess && (
                <p className="form-success" role="status">{formSuccess}</p>
              )
            )
          ) : (
            <p className="hint">
              <Link to="/login">Sign in</Link> to leave a review.
            </p>
          )}
        </>
      )}
    </section>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BookDetail page
// ─────────────────────────────────────────────────────────────────────────────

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

    fetchBookById(id)
      .then((result) => {
        if (cancelled) return;
        setBook(result ?? null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.message || 'Could not load the book.');
      })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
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
          <Link className="btn" to="/">← Back to catalog</Link>
        </div>
      </section>
    );
  }

  if (!book) {
    return (
      <section className="detail">
        <div className="state-box">
          <h2>Book not found</h2>
          <p>No book with id <code>{id}</code> exists in the catalog.</p>
          <Link className="btn" to="/">← Back to catalog</Link>
        </div>
      </section>
    );
  }

  const published = book.publishedAt
    ? new Date(book.publishedAt).toLocaleDateString(undefined, {
        year: 'numeric', month: 'long', day: 'numeric',
      })
    : null;

  return (
    <section className="detail">
      <p><Link className="back-link" to="/">← Back to catalog</Link></p>

      <article className="detail-card">
        <span className="genre-tag">{book.genre?.name ?? 'No genre'}</span>
        <h1 className="detail-title">{book.title}</h1>
        <p className="detail-author">by {book.author}</p>

        <dl className="detail-facts">
          <div><dt>Genre</dt><dd>{book.genre?.name ?? '—'}</dd></div>
          <div><dt>Author</dt><dd>{book.author}</dd></div>
          <div><dt>ISBN</dt><dd>{book.isbn ?? '—'}</dd></div>
          <div><dt>Copies available</dt><dd>{book.totalCopies}</dd></div>
          <div><dt>Published</dt><dd>{published ?? 'Unknown'}</dd></div>
          <div><dt>Added to catalog</dt><dd>{new Date(book.createdAt).toLocaleDateString()}</dd></div>
        </dl>

        <button
          className={`btn ${saved ? 'btn-ghost' : ''}`}
          onClick={() => (saved ? removeBook(book.id) : addBook(book))}
        >
          {saved ? '− Remove from reading list' : '+ Add to reading list'}
        </button>
      </article>

      {/* Reviews section — passes numeric id from the fetched book */}
      <ReviewsSection bookId={book.id} />
    </section>
  );
}
