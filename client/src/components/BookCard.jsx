import { useNavigate } from 'react-router-dom';

/**
 * One book in the catalog grid.
 * Clicking anywhere on the card navigates to /books/:id.
 */
export default function BookCard({ book }) {
  const navigate = useNavigate();

  return (
    <article
      className="book-card"
      role="button"
      tabIndex={0}
      onClick={() => navigate(`/books/${book.id}`)}
      onKeyDown={(e) => {
        // Keyboard accessibility for the "button" role.
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          navigate(`/books/${book.id}`);
        }
      }}
      aria-label={`View details for ${book.title} by ${book.author}`}
    >
      <span className="genre-tag">{book.genre?.name ?? 'No genre'}</span>
      <h3 className="book-title">{book.title}</h3>
      <p className="book-author">{book.author}</p>
      <p className="book-meta">
        {book.totalCopies} cop{book.totalCopies === 1 ? 'y' : 'ies'} available
      </p>
    </article>
  );
}
