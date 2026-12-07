import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  fetchAllBorrowRequests,
  updateBorrowStatus,
  fetchAllBookings,
} from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

// ─────────────────────────────────────────────────────────────────────────────
// Status helpers (reuse existing CSS classes from styles.css)
// ─────────────────────────────────────────────────────────────────────────────

const BORROW_STATUS_META = {
  PENDING:  { label: 'Pending',   css: 'status--pending'  },
  APPROVED: { label: 'Approved',  css: 'status--approved' },
  REJECTED: { label: 'Rejected',  css: 'status--rejected' },
  RETURNED: { label: 'Returned',  css: 'status--returned' },
  OVERDUE:  { label: 'Overdue',   css: 'status--overdue'  },
};

const BOOKING_STATUS_META = {
  CONFIRMED:  { label: 'Confirmed',  css: 'status--approved' },
  CANCELLED:  { label: 'Cancelled',  css: 'status--rejected' },
};

function StatusBadge({ status, meta }) {
  const m = meta[status] ?? { label: status, css: '' };
  return <span className={`status-badge ${m.css}`}>{m.label}</span>;
}

function fmt(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function fmtDate(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// BorrowRequestsSection
// ─────────────────────────────────────────────────────────────────────────────

function BorrowRequestsSection({ token }) {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Per-row action state: { [id]: { submitting, error, dueDate } }
  const [rowState, setRowState] = useState({});

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAllBorrowRequests(token)
      .then(data => { if (!cancelled) setRequests(data); })
      .catch(err => { if (!cancelled) setError(err.message || 'Could not load requests.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  function setRow(id, patch) {
    setRowState(prev => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  async function doAction(req, status) {
    const dueDate = rowState[req.id]?.dueDate;
    if (status === 'APPROVED' && !dueDate) {
      setRow(req.id, { error: 'Please enter a due date before approving.' });
      return;
    }
    setRow(req.id, { submitting: true, error: null });
    try {
      const body = { status };
      if (status === 'APPROVED' && dueDate) body.dueDate = new Date(dueDate).toISOString();
      await updateBorrowStatus(token, req.id, body);
      setRow(req.id, { submitting: false, dueDate: '', error: null });
      load(); // refresh the full list
    } catch (err) {
      setRow(req.id, { submitting: false, error: err.message || 'Action failed.' });
    }
  }

  // ── render ────────────────────────────────────────────────────────────────
  if (loading) return <p className="hint" aria-busy="true">Loading requests…</p>;
  if (error) return (
    <div className="state-box error" role="alert">
      <p>{error}</p>
      <button className="btn" onClick={load}>Retry</button>
    </div>
  );
  if (requests.length === 0) return (
    <div className="state-box">
      <h3>No borrow requests yet</h3>
      <p>Patron requests will appear here when patrons submit them from their reading lists.</p>
    </div>
  );

  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead>
          <tr>
            <th>Patron</th>
            <th>Book</th>
            <th>Status</th>
            <th>Requested</th>
            <th>Due date</th>
            <th>Fine</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {requests.map(req => {
            const rs = rowState[req.id] ?? {};
            const isBusy = Boolean(rs.submitting);
            return (
              <tr key={req.id}>
                <td>
                  <div className="dash-cell-primary">{req.user.name}</div>
                  <div className="dash-cell-sub">{req.user.email}</div>
                </td>
                <td>
                  <Link to={`/books/${req.book.id}`} className="dash-link">
                    {req.book.title}
                  </Link>
                  <div className="dash-cell-sub">{req.book.author}</div>
                </td>
                <td>
                  <StatusBadge status={req.status} meta={BORROW_STATUS_META} />
                  {req.returnedAt && (
                    <div className="dash-cell-sub">↩ {fmtDate(req.returnedAt)}</div>
                  )}
                </td>
                <td>{fmtDate(req.createdAt)}</td>
                <td>
                  {req.dueDate
                    ? <span className={new Date(req.dueDate) < new Date() && req.status !== 'RETURNED' ? 'text-danger' : ''}>{fmtDate(req.dueDate)}</span>
                    : '—'}
                </td>
                <td>
                  {req.fineAmount > 0
                    ? <span className="text-danger">£{req.fineAmount.toFixed(2)}</span>
                    : '—'}
                </td>
                <td>
                  <div className="dash-actions">
                    {/* PENDING: approve (needs due-date) or reject */}
                    {req.status === 'PENDING' && (
                      <>
                        <input
                          type="date"
                          className="dash-date-input"
                          aria-label="Due date"
                          min={new Date().toISOString().slice(0, 10)}
                          value={rs.dueDate ?? ''}
                          disabled={isBusy}
                          onChange={e => setRow(req.id, { dueDate: e.target.value })}
                        />
                        <button
                          className="btn btn-sm"
                          disabled={isBusy}
                          onClick={() => doAction(req, 'APPROVED')}
                        >
                          {isBusy ? '…' : 'Approve'}
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          disabled={isBusy}
                          onClick={() => doAction(req, 'REJECTED')}
                        >
                          Reject
                        </button>
                      </>
                    )}

                    {/* APPROVED: return or mark overdue */}
                    {req.status === 'APPROVED' && (
                      <>
                        <button
                          className="btn btn-sm"
                          disabled={isBusy}
                          onClick={() => doAction(req, 'RETURNED')}
                        >
                          {isBusy ? '…' : 'Mark Returned'}
                        </button>
                        <button
                          className="btn btn-ghost btn-sm"
                          disabled={isBusy}
                          onClick={() => doAction(req, 'OVERDUE')}
                        >
                          Mark Overdue
                        </button>
                      </>
                    )}

                    {/* OVERDUE: return only */}
                    {req.status === 'OVERDUE' && (
                      <button
                        className="btn btn-sm"
                        disabled={isBusy}
                        onClick={() => doAction(req, 'RETURNED')}
                      >
                        {isBusy ? '…' : 'Mark Returned'}
                      </button>
                    )}

                    {/* Terminal states: show nothing */}
                    {(req.status === 'REJECTED' || req.status === 'RETURNED') && (
                      <span className="dash-cell-sub">—</span>
                    )}

                    {rs.error && (
                      <p className="form-error dash-row-error" role="alert">{rs.error}</p>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// BookingsSection
// ─────────────────────────────────────────────────────────────────────────────

function BookingsSection({ token }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchAllBookings(token)
      .then(data => { if (!cancelled) setBookings(data); })
      .catch(err => { if (!cancelled) setError(err.message || 'Could not load bookings.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    const cancel = load();
    return cancel;
  }, [load]);

  if (loading) return <p className="hint" aria-busy="true">Loading bookings…</p>;
  if (error) return (
    <div className="state-box error" role="alert">
      <p>{error}</p>
      <button className="btn" onClick={load}>Retry</button>
    </div>
  );
  if (bookings.length === 0) return (
    <div className="state-box">
      <h3>No space bookings yet</h3>
      <p>Patron bookings will appear here.</p>
    </div>
  );

  return (
    <div className="dash-table-wrap">
      <table className="dash-table">
        <thead>
          <tr>
            <th>Patron</th>
            <th>Space</th>
            <th>Start</th>
            <th>End</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {bookings.map(b => (
            <tr key={b.id}>
              <td>
                <div className="dash-cell-primary">{b.user.name}</div>
                <div className="dash-cell-sub">{b.user.email}</div>
              </td>
              <td>
                <div className="dash-cell-primary">{b.space.name}</div>
                <div className="dash-cell-sub">Cap. {b.space.capacity}</div>
              </td>
              <td>{fmt(b.startAt)}</td>
              <td>{fmt(b.endAt)}</td>
              <td>
                <StatusBadge status={b.status} meta={BOOKING_STATUS_META} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Page
// ─────────────────────────────────────────────────────────────────────────────

const TABS = [
  { id: 'requests', label: 'Borrow Requests' },
  { id: 'bookings', label: 'Space Bookings' },
];

export default function LibrarianDashboardPage() {
  const { token } = useAuth();
  const [activeTab, setActiveTab] = useState('requests');

  return (
    <section>
      <h1 className="page-title">Librarian Dashboard</h1>

      {/* Tab bar */}
      <div className="dash-tabs" role="tablist">
        {TABS.map(tab => (
          <button
            key={tab.id}
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`dash-tab ${activeTab === tab.id ? 'dash-tab--active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab panels */}
      <div className="dash-panel">
        {activeTab === 'requests' && <BorrowRequestsSection token={token} />}
        {activeTab === 'bookings' && <BookingsSection token={token} />}
      </div>
    </section>
  );
}
