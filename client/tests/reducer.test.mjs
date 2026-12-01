/**
 * Direct reducer-level unit tests for the reading list (review item 1).
 *
 * Imports the pure reducer and exercises it in Node — no React, no browser:
 *   - dispatching ADD_BOOK twice for the SAME book creates no duplicate
 *   - ADD_BOOK for different books appends
 *   - REMOVE_BOOK removes by id
 *   - CLEAR_LIST empties
 *   - unknown actions are no-ops
 *   - buildInitialList handles corrupt / duplicate / invalid storage safely
 *
 * Run with: node tests/reducer.test.mjs
 */
import {
  readingListReducer,
  buildInitialList,
} from '../src/context/readingListReducer.js';

let passed = 0;
let failed = 0;

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`✅ ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed += 1;
    console.log(`❌ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

const dune = { id: 1, title: 'Dune', author: 'Frank Herbert', genreName: 'Science Fiction' };
const neuromancer = { id: 2, title: 'Neuromancer', author: 'William Gibson', genreName: 'Science Fiction' };

// ── ADD_BOOK: duplicate dispatch ──────────────────────────────────────────
let state = [];
state = readingListReducer(state, { type: 'ADD_BOOK', book: dune });
state = readingListReducer(state, { type: 'ADD_BOOK', book: dune }); // same book again
state = readingListReducer(state, { type: 'ADD_BOOK', book: { ...dune } }); // …and once more, fresh object

check(
  'ADD_BOOK twice for the same book → no duplicate',
  state.length === 1 && state[0].id === 1,
  `length=${state.length}`,
);

// A no-op dispatch must return the SAME reference (avoids pointless
// re-renders and pointless localStorage writes).
const before = state;
state = readingListReducer(state, { type: 'ADD_BOOK', book: dune });
check('Duplicate add returns the same state reference', state === before);

// ── ADD_BOOK: different books append ─────────────────────────────────────
state = readingListReducer(state, { type: 'ADD_BOOK', book: neuromancer });
check(
  'ADD_BOOK different book appends',
  state.length === 2 && state[1].id === 2,
);

// ── REMOVE_BOOK ────────────────────────────────────────────────────────────
state = readingListReducer(state, { type: 'REMOVE_BOOK', id: 1 });
check(
  'REMOVE_BOOK removes by stable id',
  state.length === 1 && state[0].id === 2,
);
state = readingListReducer(state, { type: 'REMOVE_BOOK', id: 999 }); // unknown id
check('REMOVE_BOOK with unknown id is a no-op', state.length === 1);

// ── CLEAR_LIST ─────────────────────────────────────────────────────────────
state = readingListReducer(state, { type: 'CLEAR_LIST' });
check('CLEAR_LIST empties the list', state.length === 0);

// Clearing an already-empty list returns the same reference.
const empty = [];
const clearedAgain = readingListReducer(empty, { type: 'CLEAR_LIST' });
check('CLEAR_LIST on empty list returns same reference', clearedAgain === empty);

// ── Unknown action ─────────────────────────────────────────────────────────
const s1 = [dune];
check(
  'Unknown action returns state unchanged',
  readingListReducer(s1, { type: 'WHAT' }) === s1,
);

// ── buildInitialList: safe restore ─────────────────────────────────────────
check('buildInitialList(null) → []', buildInitialList(null).length === 0);
check(
  'buildInitialList(corrupt JSON) → []',
  buildInitialList('{not json!!').length === 0,
);
check(
  'buildInitialList(non-array JSON) → []',
  buildInitialList('{"id":1}').length === 0,
);
const restored = buildInitialList(
  JSON.stringify([
    dune,
    dune,                          // duplicate
    { id: 'x', title: 'Bad' },     // invalid id
    'not an object',               // invalid entry
    null,                          // invalid entry
    neuromancer,
  ]),
);
check(
  'buildInitialList dedupes and filters invalid entries',
  restored.length === 2 && restored[0].id === 1 && restored[1].id === 2,
  `${restored.length} items`,
);

console.log('─'.repeat(60));
console.log(
  `${passed}/${passed + failed} reducer unit checks passed${failed ? ' — FAILED' : ''}`,
);
process.exit(failed ? 1 : 0);
