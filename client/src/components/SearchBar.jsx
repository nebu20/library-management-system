import { useEffect, useState } from 'react';

/**
 * Debounced search input.
 *
 * The component keeps its own `text` state (what the user types) and only
 * calls the parent's `onSearch` callback after typing has been idle for
 * DEBOUNCE_MS. This prevents one API request per keystroke.
 */
const DEBOUNCE_MS = 400;

export default function SearchBar({ value, onSearch }) {
  const [text, setText] = useState(value);

  // Keep the input in sync if the parent resets the value.
  useEffect(() => {
    setText(value);
  }, [value]);

  // Debounce: set a timeout whenever `text` changes, and clear the
  // previous one in the effect's cleanup — this is what makes it safe.
  useEffect(() => {
    const timer = setTimeout(() => {
      onSearch(text);
    }, DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [text, onSearch]);

  return (
    <div className="searchbar">
      <input
        type="search"
        aria-label="Search books by title or author"
        placeholder="Search by title or author…"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
    </div>
  );
}
