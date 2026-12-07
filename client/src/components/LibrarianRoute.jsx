import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard that allows only authenticated LIBRARIAN users.
 * - Unauthenticated → /login (preserving the return URL)
 * - Authenticated PATRON (or any non-LIBRARIAN) → /
 */
export default function LibrarianRoute({ children }) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (user?.role !== 'LIBRARIAN') {
    return <Navigate to="/" replace />;
  }

  return children;
}
