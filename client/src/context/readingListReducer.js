/**
 * Reading list reducer — pure, plain-JS module with no JSX or browser
 * imports so it can be unit-tested directly in Node.
 *
 * State shape: array of { id, title, author, genreName }.
 */

/** Does this state already contain a book with this id? */
function hasId(state, id) {
  return state.some((b) => b.id === id);
}

export function readingListReducer(state, action) {
  switch (action.type) {
    case 'ADD_BOOK': {
      // Prevent duplicates by stable id.
      if (hasId(state, action.book.id)) {
        return state; // same reference — no state change, no re-render
      }
      return [...state, action.book];
    }

    case 'REMOVE_BOOK':
      return state.filter((b) => b.id !== action.id);

    case 'CLEAR_LIST':
      return state.length === 0 ? state : [];

    default:
      return state;
  }
}

/**
 * Build the initial state from a raw localStorage value.
 * Extracted from the provider so it is independently testable.
 *
 * Accepts the raw string (or null) and returns a clean, de-duplicated
 * array. Invalid/corrupt input yields an empty list.
 */
export function buildInitialList(raw) {
  if (!raw) return [];

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return []; // corrupt JSON
  }

  if (!Array.isArray(parsed)) return [];

  const clean = parsed.filter(
    (b) =>
      b &&
      typeof b === 'object' &&
      typeof b.id === 'number' &&
      typeof b.title === 'string',
  );

  // De-duplicate defensively (legacy/corrupt storage could contain dups).
  const seen = new Set();
  return clean.filter((b) => {
    if (seen.has(b.id)) return false;
    seen.add(b.id);
    return true;
  });
}
