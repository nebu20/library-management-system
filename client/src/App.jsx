import { Routes, Route, Link } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';

export default function App() {
  return (
    <div className="app">
      <header className="site-header">
        <Link to="/" className="brand">
          📚 Library Catalog
        </Link>
      </header>

      <main className="site-main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/books/:id" element={<BookDetail />} />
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
        Library Management System — Assignment 3 frontend
      </footer>
    </div>
  );
}
