# ORDYN API contract

## Attachments and Recovery Mode (current continuation)

- `GET /api/attachments/:workspaceId/:taskId?limit=50&cursor=<id>` returns authorized task attachment metadata, `nextCursor`, and whether storage configuration is present. `POST` to the same path accepts an `application/octet-stream` body, a percent-encoded `X-File-Name`, and an optional `Idempotency-Key`. Supported file types are signature-checked PDF, PNG, JPEG and UTF-8 text, 1 byte to 5 MiB. Keyed retries replay the recorded response; reuse with changed contents returns a conflict. No file content or storage key is included in the response.
- `GET /api/attachments/:workspaceId/:taskId/:attachmentId` downloads an authorized file as an attachment with no-store and nosniff headers; `DELETE` requires MEMBER access and CSRF. Storage errors return an unavailable response. Task and workspace deletion return `409 ATTACHMENTS_EXIST` until their attachments have been removed, preventing database cascades from silently orphaning managed files. File/database operations cannot be fully atomic; interrupted processes or uncertain commits require operational reconciliation.
- `GET /api/recovery/:workspaceId/missed?startsAt=<ISO>&endsAt=<ISO>` returns up to 100 past eligible blocks. `POST /api/recovery/:workspaceId/preview` accepts an explicit future interval and selected block IDs, and returns capacity, conflicts, proposed replacements, snapshots and unscheduled reasons without writes. `POST /api/recovery/:workspaceId/accept` accepts matching block/task IDs, old block timestamps and proposed timestamps. It rechecks membership, locks the user's schedule and relevant task/dependency state, validates eligibility, snapshot, conflicts, estimates, dependencies and deadlines, then replaces only accepted blocks in one database transaction. It never changes deadlines. Stale or conflicting plans return 409.
- These routes have unit/mocked coverage; real database concurrency, mounted-storage durability and socket delivery still require isolated integration verification. Use a private durable filesystem mount; configuration alone does not prove a mount is durable or correctly access-controlled.


## Release-candidate changes (supersedes older conflicting notes)

- `GET /api/notifications?limit=50&cursor=<id>` returns `{data,nextCursor}` ordered by creation time and ID; the cursor must belong to the caller. `limit` is 1–100. The unread count remains a separate user-scoped endpoint.
- `GET|POST /api/reminders/:workspaceId/:taskId` lists the caller's reminders or schedules a future ISO-8601 `remindAt`; `DELETE /api/reminders/:workspaceId/:taskId/:reminderId` removes the caller's reminder. Mutations require MEMBER access and CSRF. A unique `(taskId,userId,remindAt)` constraint makes an identical creation idempotent. Delivery requires the enabled in-process reminder worker and opt-in; this does not imply email or push delivery.
- `GET|PUT|DELETE /api/recurrence/:workspaceId/:taskId` retrieves, sets or disables a recurrence. The UI supports `FREQ=DAILY|WEEKLY|MONTHLY;INTERVAL=n`, a rule time zone and a next-occurrence instant. Automatic generation requires the enabled recurring-task worker.
- New best-effort events after successful writes: workspace `dependency:created` (`predecessorId`, `successorId`), `label:changed` (`labelId`), `task:labels-changed` (`taskId`), `workspace:role-changed`, `workspace:member-removed` and `workspace:ownership-transferred` (each `userId`); personal `schedule:changed` has an empty payload. Workspace events recheck session and membership; removed members are locally removed from workspace rooms. Schedule information is not broadcast to the workspace. These changes have not been verified against an isolated database or real sockets; socket delivery is single-process and best-effort.
- The assistant task preview can be explicitly confirmed to create a task with an idempotency key. Date-only previews require a user-provided deadline time. Voice recognition, where supported, starts only after a user action and has a text fallback. Breakdown suggestions remain previews; they are not automatically created.


## Authentication and session continuation

- `GET /api/auth/sessions` returns the authenticated user's unexpired session IDs, creation/expiry times and a `current` flag; it never returns refresh-token hashes. `DELETE /api/auth/sessions/:sessionId` requires authentication and CSRF, scopes deletion to the requesting user, disconnects the local session socket and clears cookies when revoking the current session.
- `POST /api/auth/forgot-password` returns `503 EMAIL_UNAVAILABLE` when SMTP is not configured, independently of whether the account exists. When configured it returns a generic `202`; this does not guarantee delivery. If delivery fails, the unused reset token is removed. The reset link uses a fragment and expires after one hour.
- `POST /api/auth/reset-password` consumes an unexpired token and updates the password, invalidates other reset tokens and revokes sessions in one transaction; subsequent local socket disconnection is best-effort. The frontend clears reset fragments from the address bar. Use `/forgot-password` and `/reset-password` for the user flow.
- Frontend protected requests coordinate refreshes within one browser tab and, when Web Locks are available, across tabs using a shared lock and session recheck. Browsers without Web Locks have only same-tab coordination. Expired CSRF tokens are renewed only after an explicit `CSRF_INVALID` response. Refresh rotates the server session and disconnects old local sockets. Actual multi-tab, transactional, SMTP and browser end-to-end behavior remain unverified.


## Profile, preferences and workspace invitations

- `GET /api/settings` returns the authenticated user's safe profile and settings. `PATCH /api/settings/profile` accepts only `{displayName}`; `PATCH /api/settings/preferences` accepts `theme` (`light`, `dark`, or `system`) and/or a valid IANA `timezone`. Mutations require CSRF; privileged and unknown fields are rejected. Notification opt-in remains available via `GET|PUT /api/notifications/preferences`.
- `GET /api/workspaces/:workspaceId/invitations` requires workspace ADMIN or OWNER and returns invitation ID, email, role and expiry only. It never returns token hashes or raw tokens. `DELETE /api/workspaces/:workspaceId/invitations/:invitationId` cancels an invitation.
- Notification center uses authenticated `GET /api/notifications`, `/unread-count`, `POST /:notificationId/read`, `/read-all`, and `DELETE /:notificationId`. The list is limited to the newest 100. Socket updates are best-effort; refresh is available.


Task list: `GET /api/tasks` requires an authorized `workspaceId` and supports `page`, `limit` (maximum 100), `search`, `status`, `priority`, `projectId`, `assigneeId`, `dueFrom`, `dueTo`, `sort`, and `direction`. Date filters are inclusive ISO-8601 instants; supported sort fields are `createdAt`, `dueAt`, `title`, and `priority`, with `asc` or `desc` direction. The response includes `data` and `meta` pagination. Bulk status updates use `POST /api/tasks/bulk/status?workspaceId=...` with `{ids, status}` (at most 100 IDs). The board and calendar fetch successive task pages; the board filters its fetched tasks locally and refreshes after relevant socket events. Calendar dates are interpreted in the browser's local time zone. Calendar task creation and board lane creation use `POST /api/tasks` with an idempotency key.

## Request idempotency

`POST /api/tasks`, `POST /api/collaboration/:workspaceId/tasks/:taskId/comments`, and `POST /api/workspaces/:workspaceId/invitations` optionally accept `Idempotency-Key`. Use a fresh random 8–128 character key containing only letters, digits, `.`, `_`, `~`, or `-` for each intended operation; reuse the same key and payload for retries. Requests without the header retain their previous behavior and can create duplicates.

Keys are scoped to the authenticated user and operation; the workspace, target and validated request are included in the request fingerprint. A matching request within 24 hours replays the stored success status and safe body with `Idempotency-Replayed: true`. A different payload returns `409 IDEMPOTENCY_CONFLICT`; invalid keys return `400 INVALID_IDEMPOTENCY_KEY`. Replays do not republish notifications, events or email. Expired keys can execute again. Clean up at most 500 expired records per run with `npm run idempotency:cleanup -w @ordyn/backend`.

Invitation bearer tokens and manual links are never stored for replay. A replay instead returns the invitation metadata and `delivery: "unavailable_on_replay"`: the original one-time link cannot be recovered, so a new invitation is needed if it was lost. SMTP delivery is attempted only on the original request and is not guaranteed if the process fails after commit. The pending idempotency migration must be applied before using keyed requests or cleanup.

## Workspace invitations

- `POST /api/workspaces/:workspaceId/invitations` requires an authenticated OWNER or ADMIN and CSRF. Body: `{email, role}`. Administrators can invite MEMBER or VIEWER; only owners can invite privileged roles. A `201` response contains `{data:{id,expiresAt},delivery:"email"}` on SMTP acceptance, or `delivery:"manual"` plus `manualInvitationLink` when SMTP is unavailable or fails. The link is returned only to the authorized inviter, in a non-cacheable response. Treat it as a secret: share it only with the intended recipient. The token is in the URL fragment, not the query string.
- `POST /api/workspaces/invitations/accept` requires authentication and CSRF, with `{token}`. The account's verified email must match the invitation email. Consumption, membership creation and eligible owner notifications occur in one transaction. Invalid, expired or consumed invitations return `400 INVITATION_INVALID`; an unverified or mismatching account returns `403 INVITATION_FORBIDDEN`.
- Invitation notifications are in-app records for registered invitees who have notifications enabled. Acceptance emits `workspace:member-added` (`{userId}`) and personal `notification:created` (`{notificationId}`) after commit. Socket delivery is best-effort and single-process.
- SMTP requires `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `EMAIL_FROM`. The `/invitations/accept` frontend reads the fragment into memory, clears it from the address bar, and offers sign-in, registration, verification-email request and acceptance. Keep the invitation tab open while verifying in another tab: refreshing it discards the in-memory invitation token, requiring the original link again. `/verify-email` requires an explicit confirmation click. `POST /api/auth/resend-verification` sends an expiring, single-use verification link when SMTP is configured; otherwise it returns `503 EMAIL_UNAVAILABLE`. The invitation can be shared manually without SMTP, but new unverified accounts still require configured email verification before acceptance.

Workspace member role updates, removals and ownership transfers now create preference-aware in-app notifications in the same transaction as the membership mutation, excluding self-notifications. Personal `notification:created` events are best-effort after commit. The existing invitation path remains unavailable for delivery without SMTP.

Task creation and assignment changes create `TASK_ASSIGNED` notifications in the task transaction when the new assignee is another current workspace member with notifications enabled. Unchanged assignments and self-assignments do not notify. Committed assignment, comment/mention, and reminder notifications produce a best-effort personal `notification:created` event containing `{notificationId}`. Notification retries are not yet persistently idempotent.

Sprint update: `subtask:created`, `subtask:updated`, and `subtask:deleted` carry `{taskId,subtaskId}`; `subtask:reordered` carries `{taskId}`; `dependency:deleted` carries `{predecessorId,successorId}`. They are best-effort single-process events emitted after successful writes with recipient revalidation. A password change revokes sessions transactionally and disconnects local sockets after commit. Planning-related assistant requests without working hours return a structured `requiredClarification` containing `startsAt` and `endsAt`; they do not generate a plan yet.

Realtime additions: `task:created`, `task:updated`, `task:deleted` carry `{taskId}`; `task:bulk-status` carries `{status}`. Personal `notification:read` and `notification:deleted` carry `{notificationId}`; `notification:read-all` carries `{}`. Delivery is best-effort after writes, with session and membership revalidation. It is single-process only: multi-instance deployment requires a shared adapter, cross-instance revocation, and a durable event/outbox design.

`POST /api/assistant/:workspaceId/ask` accepts `{text}`, requires authentication, workspace membership and CSRF, and returns deterministic intent, workspace-derived information or a clarification. Planning, conflict and recovery intents request an explicit working interval through the existing planner preview endpoint. No task or schedule is changed by this endpoint.

Comment creation accepts optional `mentionUserIds` (up to 50 UUIDs). Eligible mentioned workspace members and the task assignee receive in-app notifications, respecting preferences and excluding the author; mentions override comment notifications for the same recipient. Comment and notification inserts share a transaction. Requests are not idempotent on retry.

Workspace socket events currently published after commit are `comment:created` (`{taskId,commentId}`), `comment:updated` and `comment:deleted` (`{commentId}`). Each recipient's session and workspace membership are checked immediately before emission. Local logout disconnects the associated socket; logout-all disconnects the user's sockets. Other event families and personal notification events are not yet published.

Access JWTs include a database session ID; protected HTTP requests check that the session belongs to the user and has not expired. Old access tokens without a session ID are rejected; clients can use the CSRF-protected refresh endpoint or sign in again. Refresh rotates the database session in a transaction.

Socket.IO checks the configured `CLIENT_ORIGIN`, the access cookie, and the associated session at connection. `workspace:join` takes a workspace UUID and an acknowledgement callback returning `{ok:boolean}`; membership is checked before joining. Sockets join a private user room and recheck sessions and memberships every 30 seconds. Domain-event publishing is not implemented yet; applications must not rely on realtime updates.

Notification preferences: `GET /api/notifications/preferences` and `PUT /api/notifications/preferences` (authenticated; PUT requires CSRF) read and update `notificationsEnabled`. With `REMINDERS_ENABLED=true`, due persisted reminders are transactionally claimed and create in-app due or overdue notifications only for current workspace members with notifications enabled. No email or push delivery is implied. Reminders for disabled notifications or no-longer-eligible users are consumed without sending.

## Collaboration and notifications

- `GET|POST /api/collaboration/:workspaceId/tasks/:taskId/comments`: workspace members may read; MEMBER or above may add comments with a CSRF token. `PATCH|DELETE /api/collaboration/:workspaceId/comments/:commentId` edits the author's comment or deletes it (author or workspace ADMIN/OWNER).
- `GET /api/collaboration/:workspaceId/activity` returns up to 100 recorded activity entries for members.
- `GET /api/notifications` and `/api/notifications/unread-count` return the authenticated user's notifications and unread count. `POST /api/notifications/read-all`, `POST /api/notifications/:notificationId/read`, and `DELETE /api/notifications/:notificationId` require CSRF and operate only on that user's notifications.
- `GET /api/assistant/:workspaceId/explanations` returns deterministic priority and health explanations for authorized workspace tasks. Planning and conflict previews remain available through the planner endpoint; no LLM output is generated.

## Planning and focus

- `GET /api/planner/:workspaceId/blocks?startsAt=<ISO>&endsAt=<ISO>` lists the caller's task-linked blocks in the workspace. `POST` to the same path creates one; `PUT` and `DELETE` at `.../blocks/:blockId` update or remove it. Mutations require CSRF and MEMBER access.
- `POST /api/planner/:workspaceId/preview` takes offset-qualified ISO `startsAt` and `endsAt` supplied by the user, returning capacity, conflicts, proposals, and unscheduled tasks. It does not persist proposals or change deadlines. Instants must be converted from the user's local time with its actual UTC offset, including daylight-saving changes.
- `POST /api/planner/:workspaceId/accept` accepts `{ "blocks": [{ "taskId": "<uuid>", "startsAt": "<ISO>", "endsAt": "<ISO>" }] }` with an explicit user action, authenticated MEMBER access and CSRF token. It rechecks ownership, estimates, starts, deadlines, dependency order, and overlap before inserting all blocks in a serializable transaction. A stale or conflicting plan returns `409 PLAN_CONFLICT`; no deadline is modified. An unfinished dependency must appear earlier in the submitted plan. Scheduling a prerequisite is a forecast, not proof of completion.
- `POST /api/focus/:workspaceId/start` accepts `{taskId,plannedMinutes}`; `GET /api/focus/history`, `GET /api/focus/:sessionId`, and `GET /api/focus/statistics?from=<ISO>&to=<ISO>` read the caller's sessions. `POST /api/focus/:sessionId/:action` accepts pause, resume, complete, or cancel. Mutations require CSRF. Statistics sum completed sessions by end time over a half-open interval.
- Focus endpoints require the pending additive `activeSince` migration; do not deploy the new client until that migration is reviewed and applied.

`GET /api/planner/:workspaceId/intelligence` requires workspace membership and returns actionable priority recommendations and task health warnings based on persisted tasks and dependencies. Scores combine priority (0–30), deadline proximity (0–40), short effort (5), and direct dependent count (up to 20); blocked tasks are sorted after actionable tasks.

## Authentication

All endpoints are under `/api/auth`. Login and registration issue HTTP-only `ordyn_access` (15 minutes) and rotating `ordyn_refresh` (30 days) cookies. Refresh tokens are stored only as SHA-256 hashes.

| Method | Path | Auth | Result |
|---|---|---|---|
| POST | `/register` | No | Validates email/password/display name; atomically creates user, personal workspace, owner membership and settings. |
| POST | `/login` | No | Validates credentials and starts a session. |
| GET | `/me` | Yes | Returns the authenticated user’s safe profile. |
| POST | `/refresh` | Refresh cookie | Rotates the session token atomically. |
| POST | `/logout` | No | Revokes the presented session. |
| POST | `/logout-all` | Yes | Revokes every session for the current user. |
| POST | `/forgot-password` | No | Returns `202` without disclosing account existence; email delivery requires SMTP. |
| POST | `/reset-password` | No | Consumes a single-use reset token and revokes sessions. |
| POST | `/verify-email` | No | Consumes a single-use verification token. |
| POST | `/resend-verification` | Yes | Returns `EMAIL_UNAVAILABLE` until SMTP is configured. |
| POST | `/change-password` | Yes | Verifies current password, updates hash, revokes sessions. |

Errors use `{ "error": { "code": string, "message": string } }`. Authentication endpoints are additionally rate limited. Email reset/verification tokens are never returned, logged, or stored in plaintext.

## Task extensions

Authenticated, CSRF-protected workspace routes require a valid `workspaceId` context. UUID path parameters are validated before database access.

- `POST /api/tasks/:taskId/subtasks`, `PATCH|DELETE /api/tasks/:taskId/subtasks/:subtaskId`, and `PUT /api/tasks/:taskId/subtasks/reorder` manage ordered task checklists.
- `GET|POST|PATCH|DELETE /api/labels` manages workspace labels; label mutations use `/api/labels/:labelId`.
- `POST|DELETE /api/labels/:taskId/labels/:labelId` assigns or removes labels. The task and label must belong to the same authorized workspace.

## Orbit Network

- `GET /api/dependencies/graph/:workspaceId` returns workspace-scoped graph nodes, edges, blocked state, and dependency chains.
- `POST /api/dependencies/:workspaceId` accepts `{ predecessorId, successorId }`; self, duplicate, cross-workspace, and cyclic edges are rejected.
- `DELETE /api/dependencies/:workspaceId/:predecessorId/:successorId` removes an authorized edge.
