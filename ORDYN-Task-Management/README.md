# ORDYN — Intelligent Task & Productivity Management Platform

ORDYN is a full-stack task, productivity and collaboration application developed by Shivank. The React/Vite frontend uses the Orbit × Prism identity; the Express backend uses PostgreSQL, Prisma, cookie sessions, CSRF protection and workspace-scoped authorization.

**Release status: not ready for public deployment.** The repository contains working source for authentication, workspaces, tasks, board, calendar, planning, focus, collaboration, notifications and settings, but important requirements and integration verification remain incomplete. See `docs/IMPLEMENTATION_STATUS.md` for the current release checklist and actual test results.

## Local development

From this directory, install dependencies with `npm ci`. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`, set local values without committing credentials, and configure an authorized PostgreSQL database. In separate terminals run:

```powershell
npm run dev -w @ordyn/backend
npm run dev -w @ordyn/frontend
```

Use the backend workspace environment for Prisma commands; the single schema is `database/prisma/schema.prisma`. Do not reset the application database. See `docs/DATABASE_SCHEMA.md` for migration steps and `docs/TEST_PLAN.md` for isolated test database requirements. SMTP is required for real verification and password-reset mail. Recurrence and reminder processing require explicitly enabled workers. Attachments require a private durable storage mount in production; see `docs/DEPLOYMENT.md`.

## Verification

```powershell
npm run build -w @ordyn/backend
npm test -w @ordyn/backend
npm run typecheck -w @ordyn/frontend
npm test -w @ordyn/frontend
npm run build -w @ordyn/frontend
```

Backend integration tests must use a separately authorized test database. Unit tests and public-page inspection do not establish production readiness. See `docs/DEPLOYMENT.md` for staging configuration, cookie/origin constraints and release blockers; do not deploy without explicit approval.
