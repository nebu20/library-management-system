# Library Management System

A university assignment project that implements the **backend data layer** for a library management system.

Built with **NestJS**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

---

## Project Overview

This project demonstrates:
- Database schema design with PostgreSQL and Prisma ORM.
- A clean NestJS application structure following best practices.
- One-to-many relationships between database models (`Genre` → `Book`).
- An idempotent seed script that populates the database with realistic data.
- Proper separation of concerns through NestJS modules and dependency injection.

The focus is entirely on the **data layer** — schema design, migrations, seeding, and the Prisma service integration with NestJS.

---

## Technology Stack

| Layer        | Technology                  |
|--------------|-----------------------------|
| Runtime      | Node.js 24 LTS              |
| Framework    | NestJS 11                   |
| Language     | TypeScript 5                |
| Database     | PostgreSQL                  |
| ORM          | Prisma 6                    |
| Package mgr  | npm                         |

---

## Prerequisites

- **Node.js 24 LTS** — [https://nodejs.org](https://nodejs.org)
- **npm 10+** (bundled with Node.js 24)
- **A PostgreSQL database** — local (e.g., Postgres.app, Docker) or hosted (e.g., Neon, Supabase, Railway)

---

## Installation

```bash
# 1. Clone the repository (or open the project folder)
cd library-management-system

# 2. Install dependencies
cd api
npm install

# 3. Generate the Prisma Client
npx prisma generate
```

---

## Environment Configuration

Prisma reads the database connection string from the `DATABASE_URL` environment variable.

```bash
# Inside api/
cp .env.example .env
```

Open `api/.env` and replace the placeholder with your real PostgreSQL connection string:

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/DATABASE_NAME?schema=public"
```

> **Never commit `api/.env` to Git.** It is already listed in `.gitignore`.

### Example values

| Placeholder     | Example value           |
|-----------------|-------------------------|
| `USER`          | `postgres`              |
| `PASSWORD`      | `mysecretpassword`      |
| `HOST`          | `localhost`             |
| `DATABASE_NAME` | `library_db`            |

For hosted providers, the full URL is usually provided on their dashboard (Neon, Supabase, Railway, etc.).

---

## Migration Instructions

After setting `DATABASE_URL` in `api/.env`:

```bash
# From api/
npx prisma migrate dev --name init
```

This command will:
1. Connect to your PostgreSQL database.
2. Create the `users`, `genres`, and `books` tables.
3. Record the migration in `prisma/migrations/`.
4. Regenerate the Prisma Client.

For production / CI environments use:

```bash
npx prisma migrate deploy
```

---

## Seed Instructions

After the migration has been applied:

```bash
# From api/
npx prisma db seed
```

The seed script will:
- Upsert **5 genres** (Science Fiction, Classic Literature, Biography & Memoir, History, Fantasy).
- Upsert **16 books** distributed across those genres.
- Print a summary of the total genre and book counts.

The script is **idempotent** — running it multiple times will not create duplicate rows.

---

## Verifying the Database Data

After seeding, you can inspect the data with Prisma Studio:

```bash
# From api/
npx prisma studio
```

Or query directly with psql:

```sql
-- Count genres
SELECT COUNT(*) FROM genres;

-- Count books
SELECT COUNT(*) FROM books;

-- List all books with their genre
SELECT b.title, b.author, g.name AS genre
FROM books b
JOIN genres g ON b."genreId" = g.id
ORDER BY g.name, b.title;
```

---

## API Reference (Assignment 2)

Base URL: `http://localhost:3000` — full request examples live in `docs/postman_collection.json`.

### Authentication

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/auth/register` | Public | Register a new PATRON (role is forced; password bcrypt-hashed) |
| POST | `/auth/login` | Public | Returns `{ accessToken, user }` (rate-limited: 5/min) |

### Users

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/users/profile` | Any authenticated user | Own profile via Bearer token |

### Genres

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/genres` | LIBRARIAN | Create (409 on duplicate name) |
| GET | `/genres` | Public | List all with book counts |
| GET | `/genres/:id` | Public | Get one (404 if missing) |
| PATCH | `/genres/:id` | LIBRARIAN | Update |
| DELETE | `/genres/:id` | LIBRARIAN | Delete (400 if books still reference it) |

### Books

| Method | Endpoint | Access | Description |
|---|---|---|---|
| POST | `/books` | LIBRARIAN | Create (409 on duplicate ISBN) |
| GET | `/books` | Public | List with `genreId`, `search`, `page`, `limit` |
| GET | `/books/:id` | Public | Get one |
| PATCH | `/books/:id` | LIBRARIAN | Update |
| DELETE | `/books/:id` | LIBRARIAN | Delete |

`GET /books` returns:

```json
{
  "data": [ /* books with embedded genre */ ],
  "meta": { "total": 16, "page": 1, "limit": 10, "totalPages": 2, "hasNextPage": true }
}
```

Search matches **title or author, case-insensitively**. Pagination defaults: page 1, limit 10, max limit 100.

### Demo accounts

Seeded by `npx prisma db seed` (local demo credentials only):

- Librarian — `librarian@library.local` / `Librarian#123`
- Patron — `patron@library.local` / `Patron#123`

### Environment variables

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret for signing/verifying JWTs (generate with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `JWT_EXPIRES_IN` | Token lifetime, default `1h` (optional) |

---

## Reading List, Authentication & Space Booking (Assignment 4)

Extends the frontend with a personal reading list, patron authentication, and space booking, backed by new `Space` and `Booking` models in the database.

### New backend endpoints

| Method | Endpoint | Access | Description |
|---|---|---|---|
| GET | `/spaces` | Public | Bookable spaces with booking counts |
| POST | `/bookings` | Any authenticated user | Reserve a space (validated: future, ordered, non-overlapping) |
| GET | `/bookings/mine` | Any authenticated user | The caller's own bookings |

Server-side rules on `POST /bookings`: space must exist, `startAt < endAt`, both in the future, and the interval must not overlap any existing booking for the same space.

### New frontend routes

| Route | Access | Description |
|---|---|---|
| `/login` | Public | Sign in (JWT stored via `AuthContext`) |
| `/register` | Public | Create a PATRON account, auto-login afterwards |
| `/reading-list` | Public (local) | View/remove/clear the localStorage reading list |
| `/book-spaces` | Protected | Space booking form (requires sign-in) |
| `/users/profile` | Protected | Authenticated user's profile |

### Frontend architecture additions

- **`ReadingListContext`** — `useReducer` (ADD_BOOK / REMOVE_BOOK / CLEAR_LIST), localStorage persistence with safe restore, duplicate prevention by book id.
- **`AuthContext`** — JWT + safe user in localStorage, `saveSession` / `logout`, `isAuthenticated`.
- **`Navbar`** — reading-list badge (live count), auth links, logout.
- **`ProtectedRoute`** — redirects to `/login` and preserves the requested path for post-login redirect.

### Stretch goal (guest reading-list merge) — not implemented

The backend has no account-level reading-list storage. To implement the merge, the backend would need a `UserBook`/shelf model (user id, book id, addedAt) plus `GET/PUT /reading-list` endpoints; the client could then merge the local list into the account list on login. Implemented only after that backend support exists.

### Running the Assignment 4 e2e suite

```bash
# Backend on :4000 and frontend dev server on :5173 must be running
cd client && npm run test:e2e4   # 29 checks
```

## Frontend Catalog (Assignment 3)

A patron-facing catalog built with **Vite + React + React Router**, consuming the Assignment 2 backend API.

### Running locally

```bash
# Terminal 1 — backend on port 4000
cd api
PORT=4000 npm run start:dev

# Terminal 2 — frontend
cd client
cp .env.example .env
npm install
npm run dev                # http://localhost:5173
```

`client/.env` must contain `VITE_API_URL=http://localhost:4000`. The URL is read in exactly one place — `src/api.js` — never hardcoded elsewhere.

### Features

- Responsive book grid (`BookGrid` + `BookCard`, stable React keys)
- Book detail page (`/books/:id`) with full information
- Genre filter fed by `GET /genres`
- Debounced live search (400 ms, `setTimeout`/`clearTimeout`) matching **title or author** via the backend
- Loading (skeleton cards), error, and empty states
- Stretch: sort by title / author (client-side on the current page)

### End-to-end tests

`client/tests/e2e.mjs` drives the real app in headless Chrome (via `puppeteer-core`, using your installed Chrome) against the live backend — 16 checks covering every mandatory and stretch requirement:

```bash
# backend on :4000 and dev server on :5173 must be running
npm run test:e2e
```

### Frontend structure

```
client/
├── index.html
├── .env / .env.example    # VITE_API_URL
├── vite.config.js
├── tests/e2e.mjs          # browser E2E suite
└── src/
    ├── main.jsx           # <BrowserRouter> wrapper
    ├── App.jsx            # routes: / and /books/:id
    ├── api.js             # all backend fetches, single URL source
    ├── styles.css
    ├── hooks/useFetch.js
    ├── pages/
    │   ├── HomePage.jsx   # owns shared search/genre/sort state
    │   └── BookDetail.jsx
    └── components/
        ├── BookGrid.jsx   # fetch + states + grid
        ├── BookCard.jsx   # card + navigation
        ├── SearchBar.jsx  # debounced input
        ├── GenreFilter.jsx
        ├── SortControl.jsx
        └── SkeletonCard.jsx
```

## Schema Decisions

### Why does `Book` reference `Genre` with a foreign key and Prisma relation instead of embedding genre information inside every book record?

#### Data Normalization

Storing genre information in a separate `Genre` table and linking to it from `Book` via a `genreId` foreign key follows **Third Normal Form (3NF)** database normalization. Each piece of information is stored exactly once, in the table that owns it. The book table stores facts about books; the genre table stores facts about genres. This separation eliminates redundancy.

If genre were embedded directly into every book record (e.g., a `genreName VARCHAR` column), the same string `"Science Fiction"` would appear in dozens of rows. That is unnecessary duplication that wastes storage and, more importantly, creates opportunities for inconsistency.

#### Avoiding Duplicated Genre Information

With the relational approach, adding a new genre or listing all genres requires touching a single table with a small number of rows. With embedding, every query that needs genre metadata must scan every book row. As the library grows to thousands of books, this becomes increasingly inefficient.

There is also the practical problem of typos and variation: `"Sci-Fi"`, `"SciFi"`, and `"Science Fiction"` would be treated as three different genres if stored as free text in each book. A foreign key to a controlled `Genre` table makes it impossible to introduce such inconsistency.

#### Referential Integrity

The `genreId` foreign key enforces a database-level guarantee: **a book cannot be assigned to a genre that does not exist**. PostgreSQL will reject any `INSERT` or `UPDATE` that would leave a book pointing to a non-existent genre ID.

This means application bugs — like forgetting to create a genre before inserting a book — are caught at the database level rather than producing silent bad data. The integrity constraint is always enforced, regardless of which application, script, or database client is writing the data.

#### Updating Genre Information Consistently

If the name of a genre needs to change (e.g., renaming `"Sci-Fi"` to `"Science Fiction"`), only **one row** in the `Genre` table needs to be updated. Every book that belongs to that genre immediately reflects the new name because they store only the foreign key, not the name itself.

With an embedded approach, that same rename would require an `UPDATE books SET genreName = 'Science Fiction' WHERE genreName = 'Sci-Fi'` that touches potentially thousands of rows, with the risk of missing some if the original values were inconsistently entered.

---

## Relational vs. Document Database Modeling

One key difference between Prisma's relational approach and a document database (like MongoDB) is how related data is stored and retrieved.

In a relational database with Prisma, a `Review` is a separate table that holds a `bookId` and a `userId` as foreign keys. To read a book with its reviews you write an explicit `include: { reviews: true }` in Prisma, which translates to a SQL `JOIN`. The data lives in separate, normalized tables and referential integrity is enforced at the database level — PostgreSQL will reject a review that points to a non-existent book.

In a document database you would typically **embed** the reviews array directly inside the book document: `{ title: "Dune", reviews: [{ rating: 5, comment: "..." }] }`. This makes reading a book with its reviews a single document fetch with no join. However, if you need to query across all reviews (e.g., "find all 1-star reviews") you must scan every book document, and there is no built-in constraint preventing a review from referencing a deleted book.

The relational model is better when data is shared, queried independently, and consistency matters. The document model is better when data is always accessed together and schema flexibility is a priority.

---

## Project Structure

```
library-management-system/
├── .gitignore
├── README.md
└── api/
    ├── .env.example          # Safe placeholder — copy to .env and fill in credentials
    ├── .gitignore
    ├── nest-cli.json
    ├── package.json
    ├── tsconfig.json
    ├── prisma/
    │   ├── schema.prisma     # Role enum, User, Genre, Book, Review models
    │   ├── seed.ts           # Idempotent seed script (5 genres, 16 books)
    │   └── migrations/
    │       ├── 20261130190354_init/           # Initial tables: users, genres, books
    │       └── 20261130190645_add_review_model/ # reviews table (stretch requirement)
    └── src/
        ├── main.ts           # Application entry point
        ├── app.module.ts     # Root NestJS module
        └── prisma/
            ├── prisma.module.ts   # @Global() NestJS module wrapping PrismaService
            └── prisma.service.ts  # Extends PrismaClient, implements OnModuleInit/Destroy
```
