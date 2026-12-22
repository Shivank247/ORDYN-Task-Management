# ORDYN implementation status

## Browser and socket coverage continuation — NOT READY FOR DEPLOYMENT

- Expanded intercepted Playwright smoke tests to check unauthenticated access to tasks, board, calendar and settings at desktop and mobile widths. All 12 browser tests passed in Microsoft Edge. These routes use mocked API responses and do not establish authenticated integration or full accessibility coverage.
- Added a local Socket.IO transport test confirming that a session revoked after connection cannot subscribe to a workspace. The full backend suite passed **87 tests, 8 skipped**; persistence is mocked for socket transport tests and database-backed behavior remains unverified. Backend build passed.
- No application data or migrations were modified. Frontend unit tests, frontend production build and dependency audits were not rerun in this continuation; previous results appear below. The Prisma dependency findings, isolated database testing, authenticated browser journeys, persistent storage verification and other release gaps remain open.

## Release verification continuation — NOT READY FOR DEPLOYMENT

- Added a real local Socket.IO transport test confirming that an already-connected client whose session is revoked is disconnected before a private notification is delivered. Persistence is mocked; the targeted socket suite passed all 3 tests. Database-backed socket and authenticated browser journeys remain unverified until an isolated test database and test accounts are configured.
- Backend build and the existing full backend suite passed (85 passed, 8 skipped; this run preceded the added socket test). The updated socket test file passed separately. Frontend typecheck, 42 unit tests and production build passed. The initial sandboxed frontend test/build attempts failed because Vite could not read its configuration; both passed when rerun outside the sandbox. Browser smoke tests were not rerun in this continuation.
- No application data or migrations were changed. Release blockers listed in the following checkpoint, including the four previously reported Prisma-chain audit findings, isolated database and browser verification, persistent storage validation and remaining product gaps, remain open. Dependency audits were not rerun in this continuation.

## Browser and socket verification continuation — NOT READY FOR DEPLOYMENT

- Added real local Socket.IO transport tests with mocked persistence. They exercise cookie JWT authentication, origin rejection, workspace authorization, private notification delivery, membership revocation and immediate session disconnection. Both tests passed; these tests do not verify real database transactions, concurrent delivery, multi-process behavior or durable publication.
- Prepared an additional guarded database-backed socket scenario in `backend/tests/api.integration.test.ts`: it connects with an actual test session, joins a workspace, observes a committed task creation and checks logout disconnection. It was not run: `TEST_DATABASE_URL` is not configured. The isolated database guard and fixture cleanup restrictions remain in force.
- Added Playwright public-route smoke tests with API responses intercepted and the API endpoint pinned to localhost. Desktop (1440 px) and mobile (360 px) tests cover landing navigation, registration validation, login failure/input preservation and protected-route redirect. **6 tests passed** using installed Microsoft Edge. They do not verify an authenticated user journey, real backend integration, all routes or full accessibility.
- Verification: backend build passed; **85 backend tests passed and 8 skipped** (seven require isolated PostgreSQL, one POSIX-only permission check is skipped on Windows). Frontend typecheck and build passed; **42 frontend tests passed**. Full and production audits each reported **four high findings** in the Prisma tooling chain; no breaking Prisma upgrade was performed. No application database operations or migrations were performed.
- Release blockers remain: the unresolved audit findings; execution of isolated database, authenticated browser and real socket integration tests; complete responsive/accessibility review and remaining product gaps; real durable storage and recovery validation; and staging verification of SMTP, workers, cookie behavior and multi-instance realtime. `TEST_PLAN.md` provides the safe test setup and distinguishes simulated from real service coverage.

## Release safety and isolated testing continuation — NOT READY FOR DEPLOYMENT

- Added production startup checks for a sufficiently long JWT secret, PostgreSQL connection URLs and an exact HTTPS client origin. Unexpected server errors no longer print the underlying error object. These checks do not replace a staging security review.
- Added browser Web Locks coordination for session refresh where supported, with an authenticated session recheck before rotation. Same-tab refresh remains coordinated; browsers without Web Locks retain the existing same-tab fallback. Multi-tab behavior is unit-tested with simulated locks, not verified in real browsers.
- Added a read-only attachment inventory command, `npm run attachments:audit -w @ordyn/backend`, after the backend build. It compares database attachment keys with configured private filesystem entries and reports counts only; it neither repairs nor deletes anything. Run on an authorized, quiescent environment: concurrent uploads/deletions can make the result inconsistent. Actual mounts and application data were not inspected by this command in this continuation.
- Prepared guarded HTTP/database integration tests for registration, authentication, CSRF and refresh rotation, workspace isolation and invitations, attachments, comment idempotency and notifications, dependency cycles, concurrent schedule writes and focus transitions. They use disposable identities and a checked temporary directory. Existing isolated idempotency and recovery tests remain available. These database tests were **not executed**; no separately authorized `TEST_DATABASE_URL` is configured. Socket delivery and complete browser journeys still need dedicated integration coverage. See `TEST_PLAN.md` for setup and guard limitations.
- Current verification: backend build passed; backend tests **83 passed, 7 skipped** across 32 files (six require an isolated database, one POSIX permission check is skipped on Windows). Frontend typecheck and build passed; **42 frontend tests passed**. Unit and mocked tests do not establish production transaction, delivery or storage behavior. No database writes or migrations were performed in this continuation.
- Full and production npm audits each reported **four high findings** along `@prisma/client@6.19.3` → `prisma@6.19.3` → `@prisma/config@6.19.3` → `deepmerge-ts@7.1.5` / `effect@3.21.0`. The production dependency tree includes this tooling chain through the client optional peer. Prisma 6.19.3 pins the affected dependencies; npm recommends the breaking Prisma 7.10.1 upgrade. A controlled upgrade and staging validation, or a separately verified and accepted mitigation, remain a public-release security gate. No forced upgrade or dependency override was applied.
- Remaining gates include an authorized isolated database and test SMTP, full real-browser and socket tests, confirmed private durable storage with backup/reconciliation, deployed worker and multi-instance behavior, persisted time-zone coverage and other open product gaps. Historical checkpoint sections below describe the state at their date; this section supersedes conflicting earlier release conclusions.

## Attachment storage and recovery continuation — NOT READY FOR DEPLOYMENT

- The existing private filesystem attachment and Recovery Mode source was present despite the earlier checkpoint. It has been preserved and hardened. Attachments support scoped listing/pagination, signature/size checks, authenticated download, removal and retry-safe upload using persisted idempotency keys. The default development directory is ignored; production requires an explicitly configured private durable filesystem mount. Public/build paths, symbolic-link directory paths and loose POSIX directory permissions are rejected. Windows ACLs and mount durability must be verified by the operator.
- Uploads, attachment removal and destructive task/workspace operations share a workspace advisory lock. Task/workspace deletion returns `409 ATTACHMENTS_EXIST` until attachments are removed; storage-removal failure keeps metadata for retry. A successful upload followed by an ambiguous database commit, or a process crash between filesystem and database operations, can still leave a missing file or orphan. The filesystem and PostgreSQL are not a distributed transaction; staging validation, monitoring and reconciliation are required.
- Recovery Mode exposes eligible past blocks, an explicit future interval, capacity/conflict and replacement previews, cancellation and explicit acceptance. Acceptance rechecks workspace membership, serializes schedule writes, locks the workspace dependency graph and relevant task rows, revalidates original timestamps, ownership, deadlines, effort, prerequisites and overlaps, and replaces selected blocks in one database transaction. Dependency deletion now uses the same graph advisory lock. Deadlines are never changed automatically. Times currently use browser local time.
- Verification: backend production build passed; backend tests **79 passed, 3 skipped** across 30 files. Two skips require an isolated database; the third is a POSIX-permission test skipped on Windows. Frontend typecheck, production build and **40 frontend tests** passed. Added mocked route tests for upload cleanup, scoped cursor rejection, idempotent replay, recovery membership/staleness and post-commit publication; frontend tests cover binary retry headers and recovery selection/mapping. Filesystem tests use temporary directories only.
- No dedicated `TEST_DATABASE_URL` is configured. The prepared isolated recovery concurrency test and existing idempotency integration test were not run; real authorization, concurrent locks, storage durability, browser uploads/downloads, and socket behavior remain unverified. No application data or migrations were changed.
- Release remains blocked by the earlier four high dependency audit findings, unverified isolated database/browser flows, real persistent mount/backup/cleanup procedures, SMTP where required, single-process realtime delivery, and remaining product gaps such as persisted time-zone handling and full assistant/release QA. See `DEPLOYMENT.md` and `TEST_PLAN.md` for setup and safety boundaries.


## Release completion checkpoint — NOT READY FOR DEPLOYMENT

### Implemented in this continuation

- Orbit Network now renders actual task nodes and directed dependency edges in a zoomable graph, with blocked/completed indications and the existing accessible relationship list and editor. The graph is lazy-loaded.
- Planner displays overdue tasks and lets users discard a preview. Proposals remain explicit previews until accepted. **Incomplete:** atomically replacing missed existing blocks and a complete recovery flow.
- Task details expose recurrence rule configuration and task-linked reminder creation/removal. The reminder routes scope operations to the authenticated user and authorized workspace, validate future times and use the existing unique constraint. Worker enablement and actual delivery are not verified; first-occurrence/reminder inputs use browser-local time.
- Notification history uses an owner-validated cursor and a load-more control. The assistant supports an explicitly confirmed idempotent task-preview creation and user-initiated browser speech input with a text fallback. Breakdown suggestions are still preview-only; planning, recovery and focus assistant flows are incomplete.
- Added best-effort post-write dependency, label, personal schedule and membership events, immediate local room removal for membership loss, and a client reconnect helper that rechecks the session. Event delivery and multi-client behavior have not been integration-tested; multiple instances need shared delivery/revocation infrastructure. Not every event source or view has been audited to completion.
- Added a normalized isolated database guard, mocked reminder/notification route tests, graph/speech/realtime unit tests, deployment and test documentation, and root Vercel/Render configuration. Removed unused `@hookform/resolvers`; no Prisma major upgrade or forced audit fix was performed.

### Actual checks and evidence

- Backend production build passed; backend tests passed **62**, with **one isolated database integration test skipped**. Frontend typecheck and production build passed in the current source cycle; frontend tests passed **37**. A parallel run was interrupted after resource contention and a timeout; the backend suite passed on a subsequent sequential run. Tests are unit/mocked tests, not proof of real database transactions or socket delivery.
- Prisma schema validation and Client 6.19.3 generation passed. Read-only database connectivity passed. Direct inspection of the migration table confirmed all three local migrations applied; `prisma migrate status` itself failed with a schema-engine error, so CLI migration status is not verified. No migration or application data was changed.
- Full and production npm audits both reported **four high findings**: `prisma@6.19.3 → @prisma/config@6.19.3 → deepmerge-ts@7.1.5 / effect@3.21.0`. `npm ls --omit=dev` still includes Prisma via the client optional peer in this workspace. The removed frontend resolver no longer contributes the separate effect path. The actual deployed artifact and exploitability have not been verified. npm recommends Prisma 7.10.1, a breaking change; review Prisma configuration, driver adapters, Client/CLI alignment, migration compatibility and an isolated staging upgrade before adopting it. Treat the unresolved findings as a public-release security gate.
- A local backend started with workers disabled returned `/api/health` = `ok` and `/api/health/ready` = `ready` when network access was allowed. A sandboxed readiness attempt failed. No application writes were performed.
- Read-only browser inspection covered the public landing/registration pages and required-field validation, with document-level overflow checked at 768px and 1920px; a 360px illustration overlap was corrected but the correction has not been rechecked. Authenticated browser E2E, 360–1920px application-route checks, keyboard/accessibility review, real-time two-client and multi-tab testing remain pending. No Playwright suite is configured.

### Release blockers / next tasks

1. Implement private attachment upload, listing, authorized download/deletion, validation, cleanup and a genuine persistent production storage adapter; no attachment service is currently available.
2. Complete recovery replacement/acceptance, assistant breakdown/planning/focus actions, role-aware controls, persisted user-time-zone handling and remaining interface gaps. Do not claim these are complete.
3. Provision a separately authorized disposable test database/branch and test SMTP. Add and run real integration tests for authentication, isolation, idempotency, invitations, notification atomicity, dependencies, scheduling, focus, attachments and sockets; add full browser E2E. The test guard cannot prove arbitrary DNS aliases are different.
4. Investigate and resolve/accept the four high audit findings using a reviewed Prisma upgrade or verified runtime isolation. Verify actual deployment artifacts and same-site cookies/CORS/CSRF/socket behavior in staging. Validate worker reliability, storage, proxy trust and deployment configuration before explicit deployment approval.
5. Re-run `prisma migrate status` successfully and investigate the schema-engine error. Continue responsive/accessibility review with isolated test accounts. Configure SMTP and an approved persistent storage provider before enabling those features.


## Authentication, sessions and workspace continuation

- Added account recovery pages and actual SMTP-backed reset delivery. Unconfigured SMTP returns a generic availability error before account lookup; configured delivery responds generically regardless of account existence or delivery result. Reset links use URL fragments, expire after one hour and are single-use. Reset consumption, password update, other reset-token invalidation and session revocation occur transactionally; local sockets are disconnected after commit. Failed delivery removes the unused token.
- Added authenticated active-session listing and individual revocation, including current-session sign-out; responses contain no token hashes. Refresh rotation now disconnects old local sockets. Login verifies that the previously checked password hash still matches under a database user-row lock before creating a session; password changes use a conditional update and revoke sessions in the same transaction.
- The centralized frontend API client coordinates overlapping refresh requests in one tab, retries after an explicit CSRF-invalid response with a renewed token, and redirects protected views on confirmed session expiration. Login and registration use this client. Workspace switching is remembered across connected pages only if the selected workspace is present in the current authorized workspace list. Workspace owners can delete a workspace only after typing its exact name; this action permanently deletes associated data.
- Verification: backend production build passed; backend tests passed 54 with one isolated-database test skipped. Frontend typecheck and production build passed; frontend tests passed 31 across 13 files. Added mocked route tests for session scoping and token-hash exclusion, frontend tests for same-tab concurrent refresh, CSRF renewal and authorized workspace selection, and SMTP-unavailable coverage. Tests did not exercise database concurrency, recovery email delivery, actual sockets, workspace deletion or browser end-to-end flows. No application data or migrations were changed.
- Remaining limitations: configure real SMTP for recovery and verification; recovery delivery is not guaranteed by the generic response. Cross-tab refresh coordination is not implemented. Isolated PostgreSQL integration tests are still required for token consumption, session and password-change concurrency, session revocation and workspace authorization/deletion. Device metadata is not stored, so session entries show only dates. Real-time disconnection remains local to a single backend instance.


## Collaboration, notifications and settings continuation

- Team page now loads authorized workspaces, members, activity, assigned workload and project progress. It supports workspace creation/renaming, role-aware invitations and cancellation, member role changes/removal, ownership transfer and leaving. Invitation creation retains an idempotency key across retries; SMTP-unavailable manual links stay in component memory and a replay explicitly cannot recover the original secret. Task comments now support explicit member-ID mentions.
- Notification center reads the authenticated user's newest 100 notifications and unread count, marks one/all read, deletes with confirmation, and refreshes on authorized personal socket events. Stale response guards prevent older fetches from overwriting newer ones. Browser push and email delivery are not simulated.
- Settings page retrieves and updates display name, saved theme/time zone and notification opt-in; supports verification-email requests, password changes, logout and logout-all. Added authenticated, CSRF-protected profile/preference endpoints with strict field and IANA time-zone validation, and an ADMIN-scoped invitation-list endpoint that excludes token material. No schema changes or migrations were required.
- Verification: backend production build passed; backend tests passed 51 with one isolated-database test skipped. Frontend typecheck and production build passed; frontend tests passed 27 across 11 files. New tests cover settings validation, membership control policy, invitation retry/delivery handling and notification list/count loading. Database-backed authorization, email delivery, socket behavior, component/browser and end-to-end tests were not verified; no application data was modified.
- Remaining: individual-session listing/revocation, workspace deletion UI, administrator deletion of other users' comments, richer real-time collaboration events, notification pagination beyond 100, and end-to-end invitation/settings flows. The persisted time zone is not yet applied to calendar/planner formatting. Socket delivery remains single-instance and best-effort; SMTP and push require real configuration. A separately authorized isolated database is still required for integration tests.


## Dashboard and productivity continuation

- Dashboard now switches workspaces and reads task analytics, task titles, Priority Pulse, health warnings, upcoming deadlines, today's task-linked schedule blocks, recent activity and focus statistics from existing endpoints. Focus statistics are explicitly all-workspace because that endpoint is user-scoped. Per-section failures are reported instead of replacing missing data with invented values.
- Time Canvas now reads and creates, edits and deletes persisted blocks; takes user-provided local working hours; displays capacity, conflicts, proposed and unscheduled tasks; and requires explicit confirmation before submitting proposed blocks. Focus Orbit now starts task-linked persistent sessions, pauses/resumes/completes/cancels, and displays history plus daily/weekly completed-session totals. The elapsed clock is only an estimate; the backend remains authoritative.
- Productivity Lab displays actual task/status/priority distributions, project progress, assigned workload, focus totals and comparable recorded versus estimated effort. It exposes the backend's lack of completion timestamps instead of inventing trends. Orbit Network now provides a workspace-scoped accessible dependency list, blocked tasks and prerequisite editing; it is not yet a graphical network. The assistant uses deterministic ask, parse and breakdown endpoints and presents previews without creating tasks or schedules.
- Verification: backend production build passed; backend tests passed 49 with one isolated-database test skipped. Frontend typecheck and production build passed; frontend tests passed 21 across 8 files. New pure tests cover local day/week intervals, duration display, plan interval validation and acceptance payloads, and focus clock behavior. UI components, real database persistence, browser interaction, and concurrent requests are not integration-tested.
- Remaining: full recovery/rescheduling UX for missed commitments, graphical dependency visualization, assistant creation/acceptance and voice input, workspace-scoped focus statistics, persisted-user-time-zone handling, comprehensive component/browser/accessibility tests, and an isolated integration database. Some activity types depend on whether backend mutations write activity records. Focus session start has no retry idempotency. Times currently use the browser time zone; paginated task loading can be expensive for large workspaces. No application database was changed.


## Task, board and calendar continuation

- Task management now supports project, assignee and inclusive deadline filters and server-side sorting by created date, deadline, title or priority. The task list supports selecting up to 100 tasks and applying a bulk status update. The corresponding `GET /api/tasks` filter and sort parameters were added to the existing workspace-scoped backend route.
- Board and calendar now fetch all available task pages with duplicate-ID suppression instead of stopping at 100. Board supports project, assignee and priority filters, lane-specific task creation with retry keys, existing drag and keyboard status changes, and a workspace-scoped task editor. Calendar supports deadline creation on a chosen date and explicitly chosen time, task detail editing, existing block display and local browser time formatting. The shared editor supports task fields, project/assignee, archive/restore, duplicate/delete, subtasks, labels, comments and dependencies.
- Verification: backend production build passed; backend tests passed 49 with one isolated-database test skipped. Frontend typecheck and production build passed; frontend tests passed 13 across 5 files, including paginated retrieval/deduplication and optimistic board move success/rollback. Tests use mocked data and do not verify real browser interaction, backend filters against a database, real-time sockets or persisted mutations.
- Remaining limitations: full responsive and accessibility/browser verification, role-specific UI, task form and mutation component tests, isolated database and end-to-end tests, and real-time integration testing remain pending. Calendar currently uses the browser time zone rather than a persisted preference, and paginated board/calendar retrieval may be costly in large workspaces. No application database was modified.


## Current task-detail checkpoint

- Task detail is fetched from the workspace-scoped task endpoint before editing; responses from an earlier task selection or workspace are ignored. The editor exposes title, description, status, priority, project, assignee, start, deadline and estimated effort, plus confirmed deletion, archive/restore and duplication.
- Task detail now connects checklist creation, title editing, completion, deletion and reordering; workspace label creation, renaming and deletion plus task assignment/removal; comment creation and editing/deletion by the author; and prerequisite dependency addition/removal. Comment creation reuses an idempotency key for retries with the same text. Backend authorization and cycle detection remain authoritative.
- Verification for this checkpoint: backend production build passed; backend tests passed 49 with one isolated-database test skipped; frontend typecheck and production build passed; frontend tests passed 9 across 3 files. The added dependency-option test covers excluding the current task and existing prerequisites. These tests do not exercise the new components in a browser or against a database.
- Still incomplete or unverified: end-to-end task and detail mutations, role-specific controls, admin comment deletion, explicit mention selection, richer dependency graph interactions, and comprehensive UI mutation/error/retry coverage. Task sorting, bulk operations and supported list filters remain outstanding; board and calendar limitations in the previous checkpoint remain. A separate authorized test database and browser test infrastructure are needed for integration verification. No database data or migration was changed in this continuation.


## Frontend task, board and calendar checkpoint

- Task list: workspace-scoped retrieval, stale-response guard, search, status and priority filtering, pagination, keyed create retries, title/description/priority/status/effort editing, confirmed delete, archive/restore and duplication are implemented. Assignment, project, date fields, bulk actions, sorting and task-detail subtasks/labels/comments/dependencies remain incomplete. Backend task listing does not yet support requested project/assignee/date filters or sorting.
- Board: persisted active status lanes, drag movement, accessible status selection, optimistic changes with rollback, workspace switching, deduplicated fetched cards and task-event refetching are implemented. Lane creation, detail editing, complete filtering and test coverage remain incomplete; the first 100 task limit is disclosed.
- Calendar: month/week navigation, local-time deadline indicators, task selection and schedule blocks are implemented. It fetches at most 100 tasks and discloses truncation; date-based task creation and full detail editing are pending. Dashboard now displays real task counts, priority and health information, but upcoming deadlines, schedule, activity and focus summaries remain pending.
- Frontend Zod was updated from 3.25.76 to 4.6.7; source had no direct Zod imports and both frontend and backend builds pass. Full and production npm audits now report four high findings in the Prisma 6.19.3 tooling dependency chain (`@prisma/config` → `deepmerge-ts` and `effect`). npm proposes a breaking Prisma major upgrade; no forced fix was applied.
- Checks: backend build passed; backend tests 49 passed, one isolated database test skipped; frontend typecheck and production build passed; frontend unit tests 6 passed across 3 files. Browser, real database, drag interaction, rollback, mutation form and end-to-end tests remain outstanding. Do not treat these interfaces as fully verified.

## Latest completion checkpoint

- Fixed a project-list isolation defect: queries now require and use the authorized workspace ID. Added a mocked route test for this behavior.
- Dependency creation now takes a workspace-scoped transaction advisory lock before checking for cycles and inserting an edge. Concurrent database behavior remains unverified.
- Hardened CSRF token comparison and added HTTP-level tests. Existing valid CSRF cookies are reused when fetched, reducing token-rotation races.
- Connected the standard login and registration forms to backend sessions, added a session-checked route wrapper and shared single-flight session restoration, and connected the task page to workspace listing, task listing/search, creation and status updates. These frontend changes are not browser- or database-integration tested. Other task operations and advanced pages remain incomplete or placeholders.
- Actual checks: backend build passed; source-only backend tests: 49 passed and one isolated database test skipped; frontend typecheck and production build passed; frontend test command found no tests. Previous counts included compiled duplicate tests in `dist`; the backend test command now restricts discovery to `src` and `tests`.
- Prisma schema validation and Client 6.19.3 generation passed. Read-only Neon migration status reported all three migrations applied; no migration was applied in this pass. Full and production npm audits reported five high findings (Prisma tooling's deepmerge-ts/effect chain and frontend zod); no automatic major upgrade was performed.
- Exact next task: complete and test the frontend task API client (editing, archive, pagination and safe retries), then connect board and calendar. In parallel, add isolated database integration tests for authentication, workspace isolation, dependency locking and idempotency. Attachments, realtime mutation coverage, assistant planning, settings, accessibility/browser review and deployment configuration remain incomplete.
- Do not treat earlier historical entries below as current status when they conflict with this checkpoint. ORDYN is not production-ready.

## Verified

- Frontend TypeScript check and production build have passed in this workspace.
- Backend TypeScript production build passes.
- Prisma schema validation and Prisma Client generation succeed with the backend environment loaded into the command process.
- Authentication routes provide cookie-based sessions, CSRF checks, refresh-token rotation, login, registration, password reset, verification, logout, and current-user access.
- Workspace authorization validates UUID parameters and scopes membership access.

## Implemented but unverified against an isolated database

- Workspace, project, and task route modules.
- CSRF-protected workspace-scoped authorization.
- Kanban status grouping and bulk status update endpoint.

## Pending

- Dedicated isolated database integration-test configuration and integration tests.
- Planning engines, recurrence, focus, notifications, analytics, files, Socket.IO, and frontend API integration.
- Full API/security/deployment/test-plan documentation.

## Blocked

- Integration and end-to-end tests must not use the authorized Neon development database. A dedicated `TEST_DATABASE_URL` or disposable Neon branch is required.

## Optional configuration

- SMTP is required for real email verification, password-reset, and invitation delivery.
- Persistent object storage is required before attachment uploads can be enabled.
- Push credentials are required before web-push delivery can be enabled.

## Next task

Implement domain-event publication and transactional notification generation, mention processing, assistant planning integration, and isolated database integration/concurrency tests.

## Idempotency update

- Added optional 24-hour, user-and-operation-scoped persistent idempotency to task, comment and invitation creation. PostgreSQL transaction locks coordinate concurrent same-key requests; successful safe responses are recorded in the domain transaction. Replays do not repeat side effects. Invitation replay intentionally cannot recover a bearer link.
- Added bounded cleanup, pure policy tests, and an explicitly gated isolated-database concurrency/rollback test. Backend build and 91 tests pass; one database integration test is skipped. Concurrency, rollback and event delivery have not been verified against a database.
- Prepared `20261221000000_idempotency_records`; it is not applied. Prisma Client 6.19.3 was generated and schema validated. After SQL review and database target confirmation, run from `backend`: `npx prisma migrate deploy --schema ../database/prisma/schema.prisma`. Keyed requests require the migration. To run the integration test, configure a separate test-named `TEST_DATABASE_URL`, apply migrations there, and explicitly set `RUN_ISOLATED_DB_TESTS=true`; never use the application database.

## Workspace invitation update

- Follow-up: added invitation acceptance and email-verification frontend pages, authenticated SMTP verification delivery, and atomic verification token consumption plus user update. Backend build, frontend typecheck and frontend production build pass; 82 backend tests pass. SMTP delivery and the full browser/database journey remain unverified. Without SMTP, existing verified users can use manual invitation links; new users cannot verify their email until SMTP is configured.

- Invitation creation stores hashed tokens, notifies eligible registered invitees transactionally, sends through configured SMTP, and returns an authorized manual link if delivery is unavailable. Administrators cannot invite admins or owners.
- Acceptance requires a verified matching email, atomically consumes an unexpired token and creates membership plus owner notifications; personal and workspace events are emitted after commit.
- Earlier checkpoint: backend build and 77 unit tests passed. The frontend and verification-email gaps noted at that point are superseded by the follow-up above; database transaction races, SMTP delivery, sockets and end-to-end acceptance remain unverified.

## Workspace notification and idempotency checkpoint

- Role changes, removals and ownership transfers create preference-aware notifications in the membership transaction; personal events are emitted after commit. Backend build and 73 unit tests pass. Database integration is unverified.
- Invitation creation and acceptance notifications remain incomplete. The existing invitation route generates and discards the token when SMTP is unavailable; a usable delivery/acceptance design must be implemented without exposing tokens.
- Persistent idempotency, schema migration, cleanup, replay handling and concurrent-retry integration tests remain unimplemented. No Prisma schema or database changes were made in this pass.

## Notification engine checkpoint

- Task assignment and reassignment now create preference-aware notifications in the task transaction and publish personal events after commit. Comment/mention and reminder notifications now publish personal events after commit as well.
- Backend build passes; 72 unit tests pass, including assignment recipient policy tests. Database and socket integration remain unverified.
- Incomplete: invitation, invitation acceptance, role, removal and ownership-transfer notifications; persistent request idempotency and its additive migration; duplicate prevention for retried comments; event delivery integration tests. No schema migration was created or applied in this pass.

## Sprint checkpoint

- Implemented post-commit subtask created/updated/deleted/reordered events and dependency removal events. Password changes atomically update the hash and revoke sessions, then disconnect local sockets.
- Assistant planning requests now return a tested structured working-hours clarification. The planning engines are not yet integrated into the assistant response.
- Backend build passes; 65 unit tests in 25 files pass. No new event-delivery integration tests were run.
- Incomplete: dependency creation, scheduling, membership and personal notification-created events; refresh/reset socket disconnection; assignment/invitation/membership notification generation; retry idempotency and its persistence migration; full assistant planning, recovery, focus and dependency integration. Socket delivery remains best-effort and single-process.

## Current continuation

- Added task created/updated/deleted and bulk-status workspace events, and personal notification read/read-all/delete events, with session revalidation before delivery.
- Added deterministic assistant intent classification and workspace-scoped question endpoint. Planning, recovery and conflict intents still require clients to call the existing planner preview endpoint with explicit working hours.
- Backend build and 64 unit tests pass. Database and socket delivery integration tests are not verified.
- Subtask/dependency/schedule/membership and notification-created events, refresh/password socket disconnects, assignment/invitation notifications and retry idempotency remain pending. Realtime is single-process and best-effort; multi-instance delivery needs a shared adapter, cross-instance revocation, and durable publication strategy.

## Latest realtime and notifications work

- Added post-commit comment created/updated/deleted events with per-recipient session and workspace membership revalidation, and immediate socket disconnection for locally processed logout/logout-all.
- Comment creation accepts explicit member UUIDs and creates preference-aware mention/comment notifications in the same transaction. No idempotency key or personal notification socket publication is implemented; retried comment requests can create duplicates.
- Task, subtask, dependency, schedule and membership events; refresh/password-change disconnect handling; assignment and invitation notifications; and assistant planning integration remain pending. Cross-process socket revocation is not implemented.
- Backend build passes and 58 unit tests pass; database-backed and socket delivery integration remain unverified.

## Session and socket update

- Access tokens are session-bound and checked against an unexpired session on HTTP requests; refresh replacement occurs in one transaction. Older tokens without session IDs are rejected and can use the existing refresh flow.
- Socket.IO validates origin, session-bound access cookie and workspace membership on subscription, then periodically rechecks session and membership. Domain events are not yet published; revocation takes effect on the next check (up to 30 seconds). Socket integration tests remain pending.
- Focus migration status was previously confirmed applied. Historical notes below describing it as pending are superseded by that check.
- Notification generation for assignments, comments, mentions and invitations, and assistant planning integration remain pending.

## Reminder update

- Added notification preference endpoints and an opt-in reminder worker (`REMINDERS_ENABLED=true`) that claims each reminder and creates an in-app notification in one transaction. Workspace membership, preferences and completed/archived status are checked. Concurrent-worker database behavior remains unverified.
- Neon migration status checked: both migrations, including `20261220000000_focus_active_since`, are applied. No migration was applied during this check.
- Socket.IO remains unimplemented: existing access JWTs contain a user ID but no database session ID, so per-session revocation cannot yet be enforced. Authentication must be extended and tested before sockets can meet the stated security requirements.
- Assignment, comment, mention and invitation notification generation and assistant planning integration remain pending.

## Collaboration and notifications update

- Added workspace-scoped comment list/create/edit/delete and activity feed; mutations require CSRF and edits are author-only, while deletion additionally permits administrators.
- Added authenticated user-scoped notification listing, unread count, read-one, read-all and deletion.
- Added assistant priority and health explanations using the existing deterministic engines.
- Schedule block creation, update, deletion and plan acceptance share `withScheduleLock` in current source; concurrent behavior has not been verified against an isolated database.
- Focus migration status was checked against Neon: `20261220000000_focus_active_since` is pending. No migration was applied.
- Mention parsing, notification creation and reminder delivery, preferences, real-time Socket.IO and database integration tests remain pending.

## Recurrence, assistant, and analytics review

- Recurrence routes, a compare-and-swap worker, deterministic assistant parsing, and workspace analytics routes are present. The worker requires `RECURRING_TASKS_ENABLED=true`; database-backed behavior has not been verified in this session.
- Assistant planning and conflict explanations remain incomplete; analytics cannot report completion trends without recorded completion timestamps.
- Schedule block mutations do not yet share consistent concurrency controls. Do not treat scheduling as globally conflict-free.
- The focus migration status command could not connect to Neon, so its application status is unverified; no database changes were made.

## Planning and focus update

- Added workspace-authorized task-linked schedule block CRUD, capacity calculations, conflict detection, and a non-persisting plan preview using supplied ISO working intervals.
- Added focus start, pause, resume, complete, cancel, history, individual retrieval and range statistics. These require the locally prepared `20261220000000_focus_active_since` migration, which has not been applied.
- Existing active sessions with previous pauses cannot be accurately reconstructed from the old schema. The reviewed migration starts their new segment at migration time, avoiding double-counting but omitting unrecorded active time. It remains unapplied; inspect actual session state before applying.
- Added explicit atomic plan acceptance with a serializable transaction and revalidation of workspace, ownership, estimates, deadlines, dependencies, and overlapping blocks. Preview scheduling places prerequisites before dependent tasks and reports cycles or unschedulable prerequisites.
- Planning and focus database integration remains unverified. Individual block CRUD does not yet share an explicit concurrency lock with plan acceptance; concurrent edits require integration testing and additional coordination before promising globally conflict-free schedules.

## Priority Pulse and Task Health

- Implemented workspace-scoped intelligence endpoint and deterministic scoring/health tests. Database integration remains unverified without an isolated test database.
- Added pure capacity and overlap calculations, planning CRUD, conflict detection and non-persisting recovery preview.

## Latest implementation

- Workspace invitation creation, secure token acceptance, cancellation, ownership transfer, and leaving a workspace are implemented and compile successfully.
- SMTP delivery remains intentionally unavailable until configured; invitation rows are never represented as delivered email.
- Subtask creation, editing, deletion, completion toggles, and transactional reordering are implemented.
- Workspace label CRUD and task-label assignment/removal are implemented with cross-workspace checks.
- Orbit Network dependency graph creation/removal and cycle prevention are implemented; database integration tests remain pending isolated infrastructure.
