/**
 * Reading list context (Task A).
 *
 * - useReducer drives the state: ADD_BOOK / REMOVE_BOOK / CLEAR_LIST.
 * - The list persists to localStorage and is restored on startup.
 * - Invalid/corrupt localStorage data is ignored safely.
 * - Duplicate adds are prevented by book id.
 * - A single useEffect writes to localStorage AFTER state changes,
 *   so React state is the source of truth and storage follows it.
 */
import {
  createContext,
  useContext,
  useEffect,
  useReducer,
  useCallback,
  useMemo,
} from 'react';
import {
  readingListReducer,
  buildInitialList,
} from './readingListReducer.js';

const STORAGE_KEY = 'lms_reading_list';

const ReadingListContext = createContext(null);

/** localStorage.getItem that never throws (private mode, quota, etc.). */
function safeGetItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// ── Provider ──────────────────────────────────────────────────────────────

export function ReadingListProvider({ children }) {
  const [list, dispatch] = useReducer(
    readingListReducer,
    null,
    () => buildInitialList(safeGetItem(STORAGE_KEY)),
  );

  // Persist whenever the list changes. Runs after the state update,
  // keeping storage synchronized with React state. Writing the same
  // value twice is avoided because the reducer only produces new state
  // on real changes.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch {
      // Storage full or unavailable (private mode) — the in-memory
      // list still works, persistence is best-effort.
    }
  }, [list]);

  // Stable action functions (never recreated per render).
  const addBook = useCallback(
    (book) => {
      // Store only the fields needed — keep it small and stable.
      dispatch({
        type: 'ADD_BOOK',
        book: {
          id: book.id,
          title: book.title,
          author: book.author,
          genreName: book.genre?.name ?? null,
        },
      });
    },
    [],
  );

  const removeBook = useCallback(
    (id) => dispatch({ type: 'REMOVE_BOOK', id }),
    [],
  );

  const clearList = useCallback(() => dispatch({ type: 'CLEAR_LIST' }), []);

  const isInList = useCallback(
    (id) => list.some((b) => b.id === id),
    [list],
  );

  const value = useMemo(
    () => ({ readingList: list, addBook, removeBook, clearList, isInList }),
    [list, addBook, removeBook, clearList, isInList],
  );

  return (
    <ReadingListContext.Provider value={value}>
      {children}
    </ReadingListContext.Provider>
  );
}

/** Convenience hook — throws if used outside <ReadingListProvider>. */
export function useReadingList() {
  const ctx = useContext(ReadingListContext);
  if (!ctx) {
    throw new Error(
      'useReadingList must be used inside <ReadingListProvider>.',
    );
  }
  return ctx;
}
