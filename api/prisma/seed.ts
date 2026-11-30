/**
 * Prisma seed script.
 *
 * Run with:
 *   npx prisma db seed
 * or directly:
 *   npx ts-node prisma/seed.ts
 *
 * The script is idempotent: running it multiple times will not create
 * duplicate records. It uses `upsert` with a unique field as the
 * conflict key so rows are created on the first run and simply updated
 * on subsequent runs.
 */

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Seed data
// ---------------------------------------------------------------------------

const genres = [
  { name: 'Science Fiction' },
  { name: 'Classic Literature' },
  { name: 'Biography & Memoir' },
  { name: 'History' },
  { name: 'Fantasy' },
];

/**
 * Books seeded into the library.
 * Each entry carries a `genreName` that is resolved to a `genreId` at runtime
 * so we do not need to hard-code database IDs.
 */
const books = [
  // Science Fiction (5 books)
  {
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '978-0-441-01359-7',
    genreName: 'Science Fiction',
  },
  {
    title: 'Neuromancer',
    author: 'William Gibson',
    isbn: '978-0-441-56956-4',
    genreName: 'Science Fiction',
  },
  {
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    isbn: '978-0-441-47812-5',
    genreName: 'Science Fiction',
  },
  {
    title: 'Foundation',
    author: 'Isaac Asimov',
    isbn: '978-0-553-80371-0',
    genreName: 'Science Fiction',
  },
  {
    title: "The Hitchhiker's Guide to the Galaxy",
    author: 'Douglas Adams',
    isbn: '978-0-345-39180-3',
    genreName: 'Science Fiction',
  },

  // Classic Literature (4 books)
  {
    title: 'Crime and Punishment',
    author: 'Fyodor Dostoevsky',
    isbn: '978-0-14-044913-6',
    genreName: 'Classic Literature',
  },
  {
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    isbn: '978-0-14-143951-8',
    genreName: 'Classic Literature',
  },
  {
    title: 'Moby-Dick',
    author: 'Herman Melville',
    isbn: '978-0-14-243723-7',
    genreName: 'Classic Literature',
  },
  {
    title: 'To Kill a Mockingbird',
    author: 'Harper Lee',
    isbn: '978-0-06-112008-4',
    genreName: 'Classic Literature',
  },

  // Biography & Memoir (2 books)
  {
    title: 'The Diary of a Young Girl',
    author: 'Anne Frank',
    isbn: '978-0-553-57712-5',
    genreName: 'Biography & Memoir',
  },
  {
    title: 'Long Walk to Freedom',
    author: 'Nelson Mandela',
    isbn: '978-0-316-54818-3',
    genreName: 'Biography & Memoir',
  },

  // History (2 books)
  {
    title: 'Sapiens: A Brief History of Humankind',
    author: 'Yuval Noah Harari',
    isbn: '978-0-06-231609-7',
    genreName: 'History',
  },
  {
    title: 'The Guns of August',
    author: 'Barbara W. Tuchman',
    isbn: '978-0-345-47609-8',
    genreName: 'History',
  },

  // Fantasy (3 books)
  {
    title: 'The Name of the Wind',
    author: 'Patrick Rothfuss',
    isbn: '978-0-756-40407-7',
    genreName: 'Fantasy',
  },
  {
    title: 'The Fellowship of the Ring',
    author: 'J.R.R. Tolkien',
    isbn: '978-0-547-92822-7',
    genreName: 'Fantasy',
  },
  {
    title: "The Wizard of Earthsea",
    author: 'Ursula K. Le Guin',
    isbn: '978-0-547-73378-4',
    genreName: 'Fantasy',
  },
];

// ---------------------------------------------------------------------------
// Main seed function
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log('🌱  Starting database seed…');

  // 1. Upsert genres --------------------------------------------------------
  console.log(`   Upserting ${genres.length} genres…`);

  for (const genre of genres) {
    await prisma.genre.upsert({
      where: { name: genre.name },
      update: {},        // Nothing to update — name is already the unique key.
      create: { name: genre.name },
    });
  }

  // Build a lookup map of genre name → database id.
  const genreRecords = await prisma.genre.findMany();
  const genreMap = new Map(genreRecords.map((g) => [g.name, g.id]));

  // 2. Upsert books ---------------------------------------------------------
  console.log(`   Upserting ${books.length} books…`);

  for (const book of books) {
    const genreId = genreMap.get(book.genreName);

    if (!genreId) {
      throw new Error(
        `Genre "${book.genreName}" not found in the database. ` +
          'Make sure all genres were seeded first.',
      );
    }

    // ISBN is our natural unique key for books.
    await prisma.book.upsert({
      where: { isbn: book.isbn },
      update: {
        title: book.title,
        author: book.author,
        genreId,
      },
      create: {
        title: book.title,
        author: book.author,
        isbn: book.isbn,
        genreId,
      },
    });
  }

  // 3. Summary --------------------------------------------------------------
  const [genreCount, bookCount] = await Promise.all([
    prisma.genre.count(),
    prisma.book.count(),
  ]);

  console.log('✅  Seed complete.');
  console.log(`   Genres in database : ${genreCount}`);
  console.log(`   Books  in database : ${bookCount}`);
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

main()
  .catch((err) => {
    console.error('❌  Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
