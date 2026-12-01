import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

/**
 * The patron's personal reading list.
 * Reads straight from the ReadingListContext; remove/clear dispatch
 * context actions so the Navbar count updates instantly.
 */
export default function ReadingListPage() {
  const { readingList, removeBook, clearList } = useReadingList();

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
          <p>
            Browse the catalog and add books you want to read.
          </p>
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

          <button className="btn btn-ghost" onClick={clearList}>
            Clear entire list
          </button>
        </>
      )}
    </section>
  );
}
