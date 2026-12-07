import { Routes, Route, Link } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ReadingListPage from './pages/ReadingListPage.jsx';
import SpaceBookingPage from './pages/SpaceBookingPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import MyRequestsPage from './pages/MyRequestsPage.jsx';
import LibrarianDashboardPage from './pages/LibrarianDashboardPage.jsx';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import LibrarianRoute from './components/LibrarianRoute.jsx';
import { ReadingListProvider } from './context/ReadingListContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

export default function App() {
  return (
    <AuthProvider>
      <ReadingListProvider>
        <div className="app">
          <Navbar />

          <main className="site-main">
            <Routes>
              {/* ── Assignment 3 routes (preserved) ── */}
              <Route path="/" element={<HomePage />} />
              <Route path="/books/:id" element={<BookDetail />} />

              {/* ── Assignment 4 routes ── */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/reading-list" element={<ReadingListPage />} />
              <Route
                path="/book-spaces"
                element={
                  <ProtectedRoute>
                    <SpaceBookingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/users/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-requests"
                element={
                  <ProtectedRoute>
                    <MyRequestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <LibrarianRoute>
                    <LibrarianDashboardPage />
                  </LibrarianRoute>
                }
              />

              {/* Fallback for unknown paths */}
              <Route
                path="*"
                element={
                  <div className="state-box">
                    <h2>Page not found</h2>
                    <p>
                      <Link to="/">← Back to the catalog</Link>
                    </p>
                  </div>
                }
              />
            </Routes>
          </main>

          <footer className="site-footer">
            Library Management System — Assignment 4 frontend
          </footer>
        </div>
      </ReadingListProvider>
    </AuthProvider>
  );
}
