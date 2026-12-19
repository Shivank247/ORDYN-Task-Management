# AXION — Task Management Application

A planned full-stack task management and productivity platform.

## About this ZIP

This is the final proposed **folder structure only**, not a runnable application. Source files and documentation marked “Implementation pending” are placeholders. Package manifests intentionally have no dependencies or scripts yet. No real credentials, user data, demo records or dependencies are bundled.

## Planned stack
React, Vite, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, Node.js, Express, PostgreSQL (Neon), Prisma, JWT with secure HTTP-only cookies, Socket.IO, Zustand, TanStack Query, Axios, Recharts, dnd-kit, Zod, Vitest, Supertest and Playwright. Optional AI API, browser push and voice input are separate modules. Planned deployment: Vercel (frontend), Render (backend), Neon (database); confirm hosting limits before deployment.

## Layout
- `frontend/`: responsive client, layouts, shared UI, feature-based pages, API clients and local state.
- `backend/`: API, domain services, authorization, validation, real-time events and background jobs.
- `database/`: single Prisma schema and migration history.
- `docs/`: architecture, requirements, contracts, security, testing and deployment plan.
- `tests/`: end-to-end tests and test-only fixtures.
- `scripts/`: future setup and maintenance utilities.
- `.github/workflows/`: future CI checks.

## Build order
1. Finalize requirements, database schema, API contract and UI design.
2. Set up the two npm workspaces, environment validation and database.
3. Implement authentication, workspace authorization and task CRUD.
4. Build list, board, calendar and timeline views.
5. Add collaboration, assignments, notifications and real-time updates.
6. Implement prioritization, planning, deadline collision, dependency and health engines; extend with optional AI and voice.
7. Implement focus sessions, analytics, responsive layouts and accessibility.
8. Test, audit, document and deploy.

Never treat scaffolding as a completed app. Configure environment variables locally and do not commit secrets.
