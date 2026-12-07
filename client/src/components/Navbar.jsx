import { Link, useNavigate } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Site-wide navigation bar.
 *
 * Reading list count is read directly from ReadingListContext so it updates
 * immediately when any component adds or removes a book.
 */
export default function Navbar() {
  const { readingList } = useReadingList();
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const count = readingList.length;

  function handleLogout() {
    logout();
    navigate('/');
  }

  return (
    <header className="site-header">
      <nav className="navbar" aria-label="Main navigation">
        <Link to="/" className="brand">
          📚 Library Catalog
        </Link>

        <ul className="nav-links">
          <li>
            <Link to="/" className="nav-link">
              Catalog
            </Link>
          </li>

          <li>
            <Link to="/reading-list" className="nav-link">
              Reading List
              {count > 0 && (
                <span
                  className="badge"
                  aria-label={`${count} book${count !== 1 ? 's' : ''} in reading list`}
                >
                  {count}
                </span>
              )}
            </Link>
          </li>

          {isAuthenticated && (
            <li>
              <Link to="/my-requests" className="nav-link">
                My Requests
              </Link>
            </li>
          )}

          {/* Dashboard visible only to librarians */}
          {isAuthenticated && user?.role === 'LIBRARIAN' && (
            <li>
              <Link to="/dashboard" className="nav-link">
                Dashboard
              </Link>
            </li>
          )}

          <li>
            <Link to="/book-spaces" className="nav-link">
              Book a Space
            </Link>
          </li>

          {isAuthenticated ? (
            <>
              <li>
                <Link to="/users/profile" className="nav-link">
                  {user?.name ?? 'Profile'}
                </Link>
              </li>
              <li>
                <button className="nav-btn" onClick={handleLogout}>
                  Logout
                </button>
              </li>
            </>
          ) : (
            <>
              <li>
                <Link to="/login" className="nav-link">
                  Login
                </Link>
              </li>
              <li>
                <Link to="/register" className="nav-link nav-link--accent">
                  Register
                </Link>
              </li>
            </>
          )}
        </ul>
      </nav>
    </header>
  );
}
