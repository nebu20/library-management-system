import { useState } from 'react';
import BookGrid from '../components/BookGrid.jsx';
import SearchBar from '../components/SearchBar.jsx';
import GenreFilter from '../components/GenreFilter.jsx';
import SortControl from '../components/SortControl.jsx';
import { fetchGenres } from '../api.js';
import useFetch from '../hooks/useFetch.js';

export default function HomePage() {
  // Shared filter state — HomePage is the single owner, children
  // receive values + callbacks (lifting state up).
  const [search, setSearch] = useState('');
  const [genreId, setGenreId] = useState('');
  const [sortBy, setSortBy] = useState('default');

  // Genres for the filter dropdown (loaded once).
  const { data: genres, error: genresError } = useFetch(fetchGenres, []);

  return (
    <section>
      <h1 className="page-title">Browse the Catalog</h1>

      <div className="toolbar">
        <SearchBar value={search} onSearch={setSearch} />
        <GenreFilter
          genres={genres || []}
          value={genreId}
          onChange={setGenreId}
        />
        <SortControl value={sortBy} onChange={setSortBy} />
      </div>

      {genresError && (
        <p className="hint warning">
          Could not load genres — the genre filter is unavailable.
        </p>
      )}

      {/* BookGrid refetches whenever the search text or genre changes. */}
      <BookGrid
        search={search}
        genreId={genreId}
        sortBy={sortBy}
      />
    </section>
  );
}
