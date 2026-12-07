import { Link } from 'react-router-dom';
import { useCallback, useEffect, useState } from 'react';
import { fetchMyBorrowRequests } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Status helpers
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_META = {
  PENDING:  { label: 'Pending review',      css: 'status--pending'  },
  APPROVED: { label: 'Approved – collect',   css: 'status--approved' },
  REJECTED: { label: 'Rejected',             css: 'status--rejected' },
  RETURNED: { label: 'Returned',             css: 'status--returned' },
  OVERDUE:  { label: 'Overdue',              css: 'status--overdue'  },
};

/** Format an ISO date-time string as a short locale date. */
function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

/**
 * Returns true when a request is APPROVED and its due date is in the past.
 * This is a client-side display hint only — the backend status is authoritative.
 */
function isLocallyOverdue(request) {
  if (request.status !== 'APPROVED') return false;
  if (!request.dueDate) return false;
  return new Date(request.dueDate) < new Date();
}

// ─────────────────────────────────────────────────────────────────────────────
// Row component
// ─────────────────────────────────────────────────────────────────────────────

function RequestRow({ req }) {
  const meta = STATUS_META[req.status] ?? { label: req.status, css: '' };
  const locallyOverdue = isLocallyOverdue(req);

  return (
    <li className="request-row">
      <div className="request-row-top">
        <div className="request-book">
          <Link to={`/books/${req.book.id}`} className="request-book-title">
            {req.book.title}
          </Link>
          <span className="request-book-author">{req.book.author}</span>
        </div>

        <span className={`status-badge ${meta.css}`}>
          {meta.label}
        </span>
      </div>

      {/* Locally-detected overdue warning (backend status not yet changed) */}
      {locallyOverdue && (
        <p className="request-overdue-hint" role="alert">
          ⚠ Your due date has passed. Please return the book or contact the library.
        </p>
      )}

      <dl className="request-details">
        <div>
          <dt>Requested</dt>
          <dd>{fmt(req.createdAt)}</dd>
        </div>

        {req.dueDate && (
          <div>
            <dt>Due</dt>
            <dd className={locallyOverdue ? 'text-danger' : ''}>
              {fmt(req.dueDate)}
            </dd>
          </div>
        )}

        {req.returnedAt && (
          <div>
            <dt>Returned</dt>
            <dd>{fmt(req.returnedAt)}</dd>
          </div>
        )}

        {req.fineAmount > 0 && (
          <div>
            <dt>Fine</dt>
            <dd className="text-danger">£{req.fineAmount.toFixed(2)}</dd>
          </div>
        )}
      </dl>
    </li>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

export default function MyRequestsPage() {
  const { token } = useAuth();

  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetchMyBorrowRequests(token)
      .then((data) => { if (!cancelled) setRequests(data); })
      .catch((err) => { if (!cancelled) setError(err.message || 'Could not load requests.'); })
      .finally(() => { if (!cancelled) setLoading(false); });

    return () => { cancelled = true; };
  }, [token]);

  // Fetch on mount and whenever token changes.
  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  return (
    <section>
      <h1 className="page-title">My Borrow Requests</h1>
      <p className="hint">
        Requests you have submitted to the library. A librarian reviews each
        one and updates the status. <strong>Approved</strong> means you may
        collect the book from the library — it does not confirm physical handover.
      </p>

      {/* Loading */}
      {loading && <p className="hint" aria-busy="true">Loading requests…</p>}

      {/* Error + retry */}
      {error && !loading && (
        <div className="state-box error" role="alert">
          <h2>Could not load requests</h2>
          <p>{error}</p>
          <button className="btn" onClick={load}>Retry</button>
        </div>
      )}

      {/* Empty state */}
      {!loading && !error && requests.length === 0 && (
        <div className="state-box">
          <h2>No requests yet</h2>
          <p>
            Add books to your <Link to="/reading-list">Reading List</Link> and
            submit a borrow request to get started.
          </p>
        </div>
      )}

      {/* Request list */}
      {!loading && !error && requests.length > 0 && (
        <ul className="request-list">
          {requests.map((req) => (
            <RequestRow key={req.id} req={req} />
          ))}
        </ul>
      )}
    </section>
  );
}
