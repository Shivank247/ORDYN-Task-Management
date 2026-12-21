# Database schema

`database/prisma/schema.prisma` is the authoritative PostgreSQL schema. Prisma CLI and Client are 6.19.3. The schema validated and the client generated in the latest release check. A read-only query of `_prisma_migrations` found `20261219120653_init`, `20261220000000_focus_active_since`, and `20261221000000_idempotency_records` applied. The Prisma `migrate status` command itself returned a schema-engine error in that check; do not interpret the direct table inspection as a successful CLI status check.

## Relationships and isolation

- `User` owns sessions, password-reset and verification tokens, workspace memberships, task associations, schedules, reminders, focus sessions, comments, notifications, settings, push subscriptions and idempotency records. Authentication secrets are stored as hashes, not returned by API routes.
- `Workspace` contains members, invitations, projects, tasks, labels and activity. Membership is unique on `(workspaceId,userId)`. `WorkspaceRole` contains OWNER, ADMIN, MEMBER and VIEWER. Database foreign keys alone do not enforce cross-workspace authorization: backend services must verify membership, role and every related project, assignee, label and dependency reference.
- `Task` belongs to a workspace and may belong to a project, creator and assignee. Subtasks and attachments point to tasks. `TaskLabel` has a composite task/label primary key, `TaskDependency` has a composite predecessor/successor primary key, and one `TaskRecurrence` belongs to each recurring source task. Services must prevent self-links, cross-workspace links and cycles; the database uniqueness constraint does not prevent graph cycles.
- `ScheduleBlock`, `Reminder` and `FocusSession` are user-bound and task-linked. Reminder uniqueness is `(taskId,userId,remindAt)`; the worker claims and notifies transactionally. `Comment` is task/user-bound; `Notification` is user-owned. Activity and audit logs record workspace activity/security information. `UserSettings` is one-to-one with the user. `TaskAttachment` stores metadata for the private filesystem adapter. Upload and deletion are not a distributed transaction with the filesystem; operational reconciliation is required after crashes or uncertain commits. Managed task/workspace deletions are blocked while attachments remain.
- `IdempotencyRecord` is unique on `(userId,operation,key)`, stores a request fingerprint and safe response, and indexes expiry. Tokens and manual invitation links must never be stored in response bodies.

## Indexing and deletion

Workspace task queries are indexed by status/priority and due date; assignee, project and creator each have indexes. Subtasks use task/position, labels use workspace/name uniqueness, dependencies index successor, recurrence indexes next occurrence, schedules index user/start, reminders index processing state/time and user/time, and notifications index user/read/creation. See the schema for all unique constraints, foreign keys and deletion actions. Cascades make workspace deletion destructive; user-facing deletion requires explicit confirmation. Service-level policy still protects last owners and restricts access.

## Validation and migration

From the backend workspace, with the appropriate environment loaded:

```powershell
npx prisma validate --schema ../database/prisma/schema.prisma
npx prisma generate --schema ../database/prisma/schema.prisma
npx prisma migrate status --schema ../database/prisma/schema.prisma
```

Review migration SQL and verify the target before `npx prisma migrate deploy --schema ../database/prisma/schema.prisma`. Never reset an application database to resolve a migration. Automated database tests require a separately authorized disposable test database; see `TEST_PLAN.md`. No test or demo records were added to the application database in the release check.
