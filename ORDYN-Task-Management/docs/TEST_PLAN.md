# Test plan

Run from the repository root:

```powershell
npm run build -w @ordyn/backend
npm test -w @ordyn/backend
npm run typecheck -w @ordyn/frontend
npm test -w @ordyn/frontend
npm run build -w @ordyn/frontend
```

Backend tests are restricted to `src` and `tests` so compiled tests are not double counted. Unit tests mock external services; they do not prove database transactions, authorization against persisted records, browser behavior or socket delivery.

## Isolated database integration

Provision a separate, explicitly authorized disposable PostgreSQL database or Neon branch with a database name containing a distinct `test` segment (e.g. `ordyn_test`). Never use the application database. Set `TEST_DATABASE_URL` to it, leave `DATABASE_URL` and `DIRECT_URL` identifying the application target for safety comparison, apply the reviewed migrations **only to the test target**, then set `RUN_ISOLATED_DB_TESTS=true` before running backend tests. The guard requires explicit opt-in, a test-named database, and a distinct normalized host/database from both application URLs; it normalizes Neon `-pooler` hostnames. The guard cannot prove that arbitrary DNS aliases are distinct. Independently confirm database/branch identity before enabling it. Never run destructive setup or fixtures against the application database.

After independently confirming the test database/branch, load the normal application URLs and the separate `TEST_DATABASE_URL` into your shell without printing them. From the repository root, the following preserves the application target for the guard and applies migrations only while the Prisma process is pointed at the test database (use a direct test connection for migrations):

```powershell
$ordynAppDatabaseUrl = $env:DATABASE_URL
$ordynAppDirectUrl = $env:DIRECT_URL
try {
  $env:DATABASE_URL = $env:TEST_DATABASE_URL
  $env:DIRECT_URL = $env:TEST_DATABASE_URL
  Push-Location backend
  try { npx prisma migrate deploy --schema ../database/prisma/schema.prisma; if ($LASTEXITCODE -ne 0) { throw "Test migration failed" } } finally { Pop-Location }
} finally {
  $env:DATABASE_URL = $ordynAppDatabaseUrl
  $env:DIRECT_URL = $ordynAppDirectUrl
}
$env:RUN_ISOLATED_DB_TESTS = "true"
npm test -w @ordyn/backend
$env:RUN_ISOLATED_DB_TESTS = "false"
```

If the application URL variables are not already loaded, load them securely first; the guard refuses to run without `DATABASE_URL`. Do not replace the application `.env` file or print any connection strings.

Prepared isolated tests cover idempotent transaction concurrency/rollback, recovery replacement, registration, login and refresh concurrency, CSRF, workspace isolation, invitation acceptance, attachment access, comment/notification deduplication, dependency-cycle races, scheduling races and focus persistence. They remain skipped until an independently authorized test database is configured; their actual execution and assertions have not been verified. The HTTP suite creates uniquely named test records and cleans up its own tracked records and checked temporary directory. Socket delivery and full browser integration still require additional tests. Do not infer database or socket success from unit tests.

## Browser and external services

No Playwright package or dedicated test database/account is currently configured. Public-page read-only inspection is not a complete browser test. A full authenticated browser suite must use the isolated database, disposable users, and configured test SMTP when verification is required. It must cover the full task/board/planner/focus/collaboration workflow, error handling, session expiration, responsive layouts, keyboard use and authorized two-client real-time updates. Never use production credentials or unrelated application records for automation.
