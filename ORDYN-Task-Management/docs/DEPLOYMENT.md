# Deployment preparation

ORDYN is **not approved for public deployment**. The checked-in Vercel and Render files are preparation only; do not deploy until the release blockers in `IMPLEMENTATION_STATUS.md` have been resolved and staging tests pass.

## Architecture and credentials

Use HTTPS hosts under the same registrable domain, for example `app.example.com` (Vercel) and `api.example.com` (Render). Configure `VITE_API_BASE_URL=https://api.example.com/api`, `VITE_SOCKET_URL=https://api.example.com`, and `CLIENT_ORIGIN=https://app.example.com`. The API issues host-only HTTP-only access/refresh cookies with `SameSite=Lax` and a CSRF cookie with `SameSite=Strict`; client requests include credentials. A Vercel default domain plus a different Render default domain is cross-site and can fail under these cookie rules. Do not weaken cookies or CSRF to work around this. Confirm HTTPS, exact origin, cookies, CSRF and websocket behavior in staging. API and Socket.IO must target the same backend host so host-only cookies are sent.

Render terminates TLS before the Node service. `TRUST_PROXY_HOPS=1` is a proposed setting for one trusted ingress proxy; verify the actual topology before use. Never trust arbitrary forwarded headers. The service binds `0.0.0.0:$PORT`; `/api/health` is liveness and `/api/health/ready` checks database access. Liveness does not establish database readiness.

## Build and launch (after approval)

From the repository root, install with `npm ci --include=dev`. Vercel can use the root `vercel.json`: `npm run build -w @ordyn/frontend`, output `frontend/dist`, and SPA fallback. Set only public `VITE_*` values at build time. Verify the root directory in the hosting dashboard points to this project.

Render can use `render.yaml`: `npm ci --include=dev && npm run prisma:generate -w @ordyn/backend && npm run build -w @ordyn/backend`, then `npm run start -w @ordyn/backend`. Supply `DATABASE_URL`, `DIRECT_URL`, `JWT_ACCESS_SECRET`, and `CLIENT_ORIGIN` securely in Render. `JWT_ACCESS_SECRET` must be at least 32 characters. Never put database or JWT values in Vite variables or source control. Use Neon connection settings appropriate for application traffic and migrations. Before applying reviewed migrations, confirm the target and run from the backend workspace:

```powershell
npx prisma migrate deploy --schema ../database/prisma/schema.prisma
npx prisma migrate status --schema ../database/prisma/schema.prisma
```

Prisma CLI 6.19.3 and Client 6.19.3 must remain compatible. Client generation requires Prisma tooling during the build; runtime packaging must be assessed separately. Current audit findings and the controlled upgrade plan are in `IMPLEMENTATION_STATUS.md`.

Production startup validates the JWT secret length, PostgreSQL URLs and exact HTTPS `CLIENT_ORIGIN`; invalid configuration prevents startup without printing the configured values. After building the backend, operators can run `npm run attachments:audit -w @ordyn/backend` against an explicitly authorized environment to compare attachment metadata with the configured private directory. It reports counts only and does not modify records or files. Run while attachment changes are quiescent, investigate discrepancies manually, and verify backups before any remediation; this check cannot prove durability or access-control correctness.

For email, configure `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, and `EMAIL_FROM`; without these, password recovery and email verification are unavailable. Workers are disabled by default: `RECURRING_TASKS_ENABLED=true` and `REMINDERS_ENABLED=true` enable the in-process 60-second loop. Confirm durable operation, retries, monitoring and authorization in staging before enabling. Free instances that spin down are unsuitable for dependable background processing. Socket delivery is single-instance, best-effort; scaling needs a shared adapter, cross-instance revocation and durable publication design. Attachments use a private filesystem adapter. In development the default is ignored `backend/uploads/attachments`; in production set `ATTACHMENT_STORAGE=filesystem` and `ATTACHMENT_DIRECTORY` to an absolute, private, durable mounted directory outside public/build paths and without symbolic-link ancestors. On POSIX the directory must be accessible only to the service user (0700); Windows deployments must configure restrictive ACLs separately. The application cannot verify that a mount is durable or shared across instances. Confirm retention, backup, permissions, capacity and availability in staging; do not treat an ephemeral deployment filesystem as durable storage. Multi-instance use requires a genuinely shared mount or a different storage adapter. Attachment storage/database changes cannot be fully atomic across crashes; monitor and reconcile orphaned files and missing metadata before public release.

## Staging smoke checklist

- Verify health and readiness, migration status, configured origin and production cookies without printing secrets.
- Using an isolated test database and authorized test mail, exercise registration, verification, login, refresh, logout and cross-workspace rejection.
- Exercise task, board, calendar, planner, focus, notification and settings operations; refresh and confirm persistence.
- Verify real-time delivery and revocation with two authorized clients, plus reconnect and multi-tab behavior.
- Verify workers and delivery monitoring with explicitly authorized test records; test storage only after a persistent provider is implemented.
- Review dependency audit, accessibility and mobile results before explicit deployment approval.

Provider documentation: [Render web services](https://render.com/docs/web-services), [Render WebSockets](https://render.com/docs/websocket), [Render free service limitations](https://render.com/docs/free), [Vercel rewrites](https://vercel.com/docs/routing/rewrites), and [Prisma 7 upgrade requirements](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7).
