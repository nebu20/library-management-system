# Library Management System

A full-stack web application for managing a library's book catalog, users, borrowing requests, reviews, and study-space reservations.

**Live application:** https://library-management-frontend-eight-zeta.vercel.app/

**Backend API:** https://library-management-system-6ztd.onrender.com

## Overview

The Library Management System provides two main user roles:

- **Patron:** Browse books, search and filter the catalog, manage a personal reading list, submit borrowing requests, write reviews, and reserve available study spaces.
- **Librarian:** Manage books and genres, review and update borrowing requests, and oversee bookings.

The application uses a React frontend, a NestJS REST API, and a PostgreSQL database managed with Prisma ORM.

## Features

### Book catalog
- Browse and search books.
- Filter books by genre.
- View individual book details.
- Paginated catalog results.

### Authentication and authorization
- Patron registration and login.
- Password hashing with bcrypt.
- JWT-based authentication.
- Role-based access control for librarian operations.

### Reading list
- Add and remove books from a personal reading list.
- Persist the reading list in browser local storage.

### Borrowing requests
- Submit book borrowing requests.
- View personal requests.
- Librarian access to all requests.
- Librarian status management.

### Reviews and ratings
- Submit reviews for books.
- View reviews and ratings for individual books.
- Edit or delete reviews subject to authorization rules.

### Study-space bookings
- Browse available study spaces.
- Create and view personal bookings.
- Cancel bookings.
- Librarian access to booking records.
- Server-side booking validation.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React 19, React Router 7 |
| Frontend tooling | Vite 6 |
| Backend | NestJS 11 |
| Language | TypeScript |
| Database | PostgreSQL |
| ORM | Prisma 6 |
| Authentication | JWT, Passport, bcrypt |
| Validation | class-validator, class-transformer |
| Testing | Jest, Puppeteer |
| Frontend hosting | Vercel |
| Backend hosting | Render |
| Database hosting | Neon |

## Architecture

```text
Browser
   |
   v
React + Vite frontend
   |
   | HTTP requests / JSON
   v
NestJS REST API
   |
   +-- Authentication
   +-- Users
   +-- Books
   +-- Genres
   +-- Borrow Requests
   +-- Reviews
   +-- Bookings
   +-- Spaces
   |
   v
Prisma ORM
   |
   v
PostgreSQL (Neon)
```

## Repository Structure

```text
library-management-system/
├── api/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.ts
│   └── src/
│       ├── auth/
│       ├── books/
│       ├── bookings/
│       ├── borrow-requests/
│       ├── genres/
│       ├── prisma/
│       ├── reviews/
│       ├── roles/
│       ├── spaces/
│       └── users/
├── client/
│   ├── tests/
│   └── src/
│       ├── components/
│       ├── context/
│       ├── hooks/
│       └── pages/
├── docs/
└── README.md
```

## Local Development

### Prerequisites

- Node.js 24 or a compatible supported Node.js version.
- npm.
- PostgreSQL database.
- Git.

### 1. Clone the repository

```bash
git clone https://github.com/nebu20/library-management-system.git
cd library-management-system
```

### 2. Configure the backend

```bash
cd api
npm install
cp .env.example .env
```

Set the following variables in `api/.env`:

```env
DATABASE_URL="your_postgresql_connection_string"
JWT_SECRET="your_long_random_secret"
JWT_EXPIRES_IN="1h"
```

Generate a secure JWT secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 3. Configure the database

From the `api` directory:

```bash
npx prisma generate
npx prisma migrate deploy
npx prisma db seed
```

For a new local development database where you are creating migrations, use `npx prisma migrate dev` instead of `migrate deploy`.

The seed script populates the database with sample genres, books, users, and study spaces. Review `api/prisma/seed.ts` before running it against an existing database.

### 4. Start the backend

```bash
npm run start:dev
```

The backend defaults to port `3000`. To use port `4000`, start it with:

```bash
PORT=4000 npm run start:dev
```

### 5. Configure and start the frontend

Open a second terminal:

```bash
cd client
npm install
cp .env.example .env
```

Set `client/.env`:

```env
VITE_API_URL=http://localhost:4000
```

Start the frontend:

```bash
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`.

## Production Deployment

The project is deployed using:

- **Frontend:** Vercel
- **Backend:** Render
- **Database:** Neon PostgreSQL

See [DEPLOYMENT.md](DEPLOYMENT.md) for deployment configuration, environment variables, migrations, and troubleshooting.

## Documentation

- [Deployment Guide](DEPLOYMENT.md)
- [Contributions](CONTRIBUTIONS.md)

## Testing

Backend unit tests:

```bash
cd api
npm test
```

Backend test coverage:

```bash
npm run test:cov
```

Frontend browser tests:

```bash
cd client
npm run test:e2e
npm run test:e2e4
```

Run the relevant development servers and configure the test environment before executing browser tests. See the test scripts and project configuration for their requirements.

## Security Notes

- Never commit `.env` files or production credentials.
- Use a strong, unique JWT secret in production.
- Passwords are hashed before storage.
- Protected endpoints enforce authentication and role-based permissions.
- Configure production CORS to allow only the intended frontend origin.

## Database Design

The application uses a relational PostgreSQL schema managed through Prisma. Core entities include users, books, genres, reviews, borrow requests, spaces, and bookings.

Foreign keys and relational constraints help maintain data integrity. The Prisma schema and migration history are available in `api/prisma/`.

## Project Status

This project was developed individually as a full-stack library management application and deployed for demonstration.