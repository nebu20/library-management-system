import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { submitBorrowRequests } from '../api.js';

/**
 * The patron's personal reading list.
 *
 * Assignment 5 addition: logged-in patrons can submit their reading list as
 * borrow requests in one click. The book IDs (from localStorage) are sent to
 * POST /borrow-requests; the backend verifies every ID and creates the records
 * in a Prisma transaction.
 */
export default function ReadingListPage() {
  const { readingList, removeBook, clearList } = useReadingList();
  const { isAuthenticated, token } = useAuth();

  const [submitting, setSubmitting] = useState(false);
  const [submitResult, setSubmitResult] = useState(null); // { success, message }

  async function handleSubmitRequests() {
    if (readingList.length === 0) return;

    setSubmitResult(null);
    setSubmitting(true);

    try {
      const bookIds = readingList.map((b) => b.id);
      const result = await submitBorrowRequests(token, bookIds);
      setSubmitResult({
        success: true,
        message: `${result.created} borrow request${result.created !== 1 ? 's' : ''} submitted — a librarian will review them shortly.`,
      });
    } catch (err) {
      setSubmitResult({
        success: false,
        message: err.message || 'Could not submit borrow requests.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <h1 className="page-title">My Reading List</h1>
      <p className="hint">
        {readingList.length} book{readingList.length !== 1 ? 's' : ''} saved
        on this device.
      </p>

      {readingList.length === 0 ? (
        <div className="state-box">
          <h2>Your reading list is empty</h2>
          <p>Browse the catalog and add books you want to read.</p>
          <Link className="btn" to="/">
            Browse the catalog
          </Link>
        </div>
      ) : (
        <>
          <ul className="reading-list">
            {readingList.map((book) => (
              <li key={book.id} className="reading-list-item">
                <div>
                  <Link to={`/books/${book.id}`} className="reading-list-title">
                    {book.title}
                  </Link>
                  <p className="book-author">
                    {book.author}
                    {book.genreName ? ` · ${book.genreName}` : ''}
                  </p>
                </div>
                <button
                  className="btn btn-ghost"
                  onClick={() => removeBook(book.id)}
                  aria-label={`Remove ${book.title} from reading list`}
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>

          <div className="reading-list-actions">
            {isAuthenticated ? (
              <button
                className="btn"
                onClick={handleSubmitRequests}
                disabled={submitting}
              >
                {submitting
                  ? 'Submitting…'
                  : `Request ${readingList.length} book${readingList.length !== 1 ? 's' : ''} from library`}
              </button>
            ) : (
              <p className="hint">
                <Link to="/login">Sign in</Link> to submit borrow requests to
                the library.
              </p>
            )}

            <button
              className="btn btn-ghost"
              onClick={clearList}
              disabled={submitting}
            >
              Clear entire list
            </button>
          </div>

          {submitResult && (
            <p
              className={submitResult.success ? 'form-success' : 'form-error'}
              role={submitResult.success ? 'status' : 'alert'}
            >
              {submitResult.success ? '✅ ' : ''}
              {submitResult.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
