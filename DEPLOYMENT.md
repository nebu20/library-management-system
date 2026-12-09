# Deployment Guide

This document describes how to deploy the Library Management System using **Neon PostgreSQL**, **Render**, and **Vercel**.

## 1. Deployment Architecture

The application uses three hosted services:

| Component | Platform |
|---|---|
| Frontend | Vercel |
| Backend API | Render |
| PostgreSQL Database | Neon |

### Production URLs

- **Frontend:** https://library-management-frontend-eight-zeta.vercel.app/
- **Backend API:** https://library-management-system-6ztd.onrender.com
- **Backend health check:** https://library-management-system-6ztd.onrender.com/

## 2. Database Deployment (Neon)

1. Create a PostgreSQL project in [Neon](https://neon.tech/).
2. Create or select the production database.
3. Obtain the pooled connection string for the application runtime.
4. Obtain the direct connection string for running database migrations when required.
5. Keep both connection strings private.

### Environment variables

The backend requires:

```env
DATABASE_URL="YOUR_NEON_POOLED_CONNECTION_STRING"
JWT_SECRET="YOUR_LONG_RANDOM_SECRET"
JWT_EXPIRES_IN="1h"
FRONTEND_URL="YOUR_VERCEL_FRONTEND_URL"
```

Never commit real credentials or connection strings to GitHub.

## 3. Database Migrations and Seeding

Run these commands from the `api` directory after configuring the database connection.

Install dependencies and generate Prisma Client:

```bash
npm install
npx prisma generate
```

Apply existing migrations:

```bash
npx prisma migrate deploy
```

Seed the database:

```bash
npm run prisma:seed
```

**Important:** Use the direct Neon connection string when running migrations if the pooled connection does not support the required migration operations. Use the pooled connection string for the deployed application's runtime.

The seed script creates or updates the project's sample data. Review its behavior before running it against an existing database.

## 4. Backend Deployment (Render)

The backend is deployed on [Render](https://render.com/).

### Service configuration

| Setting | Value |
|---|---|
| Repository | `nebu20/library-management-system` |
| Branch | `main` |
| Root Directory | `api` |
| Runtime | Node |
| Build Command | `npm install && npx prisma generate && npm run build` |
| Start Command | `npm run start:prod` |
| Health Check Path | `/` |

### Environment variables

Configure these variables in the Render service dashboard:

- `DATABASE_URL` — Neon pooled PostgreSQL connection string.
- `JWT_SECRET` — a strong, private signing secret.
- `JWT_EXPIRES_IN` — token expiration, configured as `1h`.
- `FRONTEND_URL` — deployed Vercel frontend URL.

After configuration, deploy the service and verify the health endpoint:

```text
https://library-management-system-6ztd.onrender.com/
```

A successful response should look like:

```json
{
  "status": "ok",
  "service": "library-management-api"
}
```

## 5. Frontend Deployment (Vercel)

The frontend is deployed on [Vercel](https://vercel.com/).

### Project configuration

| Setting | Value |
|---|---|
| Repository | `nebu20/library-management-system` |
| Branch | `main` |
| Root Directory | `client` |
| Framework | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |

### Environment variable

Configure the following environment variable in Vercel:

```env
VITE_API_URL=https://library-management-system-6ztd.onrender.com
```

Redeploy the frontend after changing environment variables.

## 6. CORS Configuration

The backend uses the `FRONTEND_URL` environment variable to allow requests from the deployed frontend.

If the frontend cannot communicate with the API, verify that:

1. `FRONTEND_URL` in Render matches the deployed Vercel URL.
2. `VITE_API_URL` in Vercel points to the Render backend.
3. Both services have been redeployed after environment changes.

## 7. Deployment Verification

The following checks help verify the deployment:

| Check | Expected result |
|---|---|
| Open frontend URL | Application homepage loads |
| Open backend health endpoint | HTTP 200 response |
| Request `/books` | Book catalog data is returned |
| Search the catalog | Matching books are displayed |

Additional authenticated and role-protected features should be tested using the appropriate patron and librarian accounts.

## 8. Troubleshooting

### Frontend cannot connect to the backend

- Check `VITE_API_URL` in Vercel.
- Check `FRONTEND_URL` in Render.
- Redeploy after changing environment variables.

### Database connection errors

- Verify the Neon connection string.
- Confirm the database is available.
- Check that the deployed backend uses the pooled connection string.

### Prisma migration errors

- Verify the migration files are committed.
- Use the direct database connection for migration operations when necessary.
- Run `npx prisma migrate deploy` from the `api` directory.

### Slow first request

Render's free service may take time to wake after a period of inactivity. Allow the service to start before retrying.

## 9. Security Notes

- Never commit `.env` files or production credentials.
- Use a strong, private `JWT_SECRET`.
- Keep database credentials private.
- Use environment variables for production configuration.
- Do not expose production database connection strings in screenshots or documentation.