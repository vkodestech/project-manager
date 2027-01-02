# PRD: Project Manager App

**Version:** 1.0 (final)
**Date:** December 31, 2026
**Status:** Final — binding implementation contract
**Product owner:** Owner of `project-man`
**Related documents:** [PRD-UI-UX-REUSE.md](./design_system/PRD-UI-UX-REUSE.md) v1.1, [AUDIT-UI-UX.md](./design_system/AUDIT-UI-UX.md), [DESIGN-GUIDE.md](./design_system/DESIGN-GUIDE.md), [LICENSE-NOTES.md](./design_system/LICENSE-NOTES.md), [LICENSE.md](./LICENSE.md), [vkblue/LICENSE.md](./design_system/vkblue/LICENSE.md)

## 1. Summary and goals

This product is a project manager web application for development teams. One place to record projects, assign tasks, and track progress without having to ask for status over chat.

**MVP goals:**

- Team members know what to work on, who is responsible, and when it is due.
- The status of every task and project progress are visible directly on the board without extra meetings.
- One account can be a member of more than one team, with data isolated between teams.

**MVP success measures:**

- A new project and its first task can be created in less than 5 minutes.
- 80% of team members update tasks every week in the first month.
- No cross-team data leak findings in the required API and UI isolation tests.

## 2. Final decisions

The following decisions are final as of December 31, 2026 and do not need to be asked again:

| Item | Decision |
|---|---|
| Document status | Final v1.0; replaces older drafts |
| Product owner | Owner of `project-man` |
| Stack | Next.js App Router + PostgreSQL + Prisma |
| Package manager | `npm` (lockfile `package-lock.json`) |
| Team scope | Multi-team from the MVP |
| Release target | Day 1: documents and foundation ready. Days 2–3: authentication + project list + Board |
| UI shell | Official VKBlue v1.1 shell (see PRD-UI-UX-REUSE.md §8 and ADR-001 §20.3) |
| License | MIT 2026 for VKBlue, copyright "Project-man Owner"; license gate MET in [LICENSE-NOTES.md](./design_system/LICENSE-NOTES.md) |

## 3. Users and roles

The application uses a **team** as the data ownership boundary. Each user can have membership in one or many teams.

| Role | Scope | Summary |
|---|---|---|
| Team **ADMIN** | One team | Manages the team, members, invitations, and projects; can work on tasks like a MEMBER |
| Team **MEMBER** | One team | Views the team's active projects and works on tasks, checklists, and comments |
| Authenticated user without membership | — | Only sees invitations addressed to them; cannot see other teams' data |

Membership rules:

- Every team has **at least one ADMIN**.
- **The last ADMIN may not leave, be removed, be demoted to MEMBER, or be left out of the team.** The system must reject such actions with a message stating that another ADMIN must exist first (promote another member to ADMIN).
- A user who is not a member of a team must not be able to learn of the existence of that team, its projects, tasks, comments, or invitations.

## 4. Scope

### 4.1 Included in the MVP

- Authentication: register, sign in, sign out, forgot password, reset password.
- Teams: multi-team membership, invitations via email, role changes, leave team.
- Projects: list, create, edit, archive, restore; unique name per team.
- Tasks: create, edit, delete, move status on the Board, persisted position ordering, priority, assignee, due date.
- 4-column Board: TODO, IN_PROGRESS, REVIEW, DONE.
- Checklist items on tasks.
- Comments on tasks.
- Project progress: number of Done tasks divided by total tasks.
- Empty, loading, error, success, and unauthorized states on every main screen.

### 4.2 Out of scope for the MVP

- Cross-project analytics/summary dashboard.
- List or Calendar view as a replacement for the Board.
- Self-service profile settings page (beyond changing password through the forgot password flow).
- In-app notifications or email other than invitation and password reset emails.
- File attachments.
- Native mobile application.
- Time tracking.
- Billing and subscriptions.
- GitHub/GitLab integration: **not yet decided** (see section 12).

## 5. Final architecture and stack

| Layer | Choice |
|---|---|
| Framework | Next.js App Router (React + strict TypeScript) |
| Database | PostgreSQL |
| ORM/migrations | Prisma; schema changes only through migrations |
| Package manager | `npm` |
| Styling | VKBlue CSS tokens (`src/app/globals.css`, `komponen.css`, `overlay.css`, `dasbor.css`, `halaman.css`); no new UI kit |
| Shell | VKBlue `AppShell`/`IsiSamping`: 252 px sidebar + 56 px topbar, ~72 px rail, ≤ 960 px drawer, 64 px dock ≤ 760 px |
| Tests | Unit/integration + Playwright E2E + axe-core; API and UI isolation tests required |
| Language | English; format locale `en-US` |

Implementation principles:

- Validate input at the server boundary (route handler/server action) with shared schemas; do not rely on client-side validation alone.
- Every team data query must be filtered by `teamId` from the user's membership verified on the server.
- Business logic lives in the domain/service layer, not in view components.
- Secrets (session key, email credentials, database URL) live only in server environment variables; never enter the client bundle.

## 6. Data model

All IDs use UUID (or consistent CUIDs); all times are stored in UTC. `createdAt`/`updatedAt` columns exist in all main tables.

| Entity | Required columns | Rules |
|---|---|---|
| **User** | `id`, unique lowercase `email`, `name`, `passwordHash`, `createdAt`, `updatedAt` | Email is stored and compared in lowercase after trimming |
| **Team** | `id`, `name`, `createdAt`, `updatedAt` | Team name must be 1–80 characters |
| **TeamMembership** | `id`, `teamId`, `userId`, `role` (`ADMIN`/`MEMBER`), `createdAt` | Unique (`teamId`, `userId`); at least one `ADMIN` per team enforced in a transaction |
| **TeamInvitation** | `id`, `teamId`, lowercase `email`, `role` (`ADMIN`/`MEMBER`), unique `tokenHash`, `expiresAt`, `acceptedAt`, `revokedAt`, `invitedById`, `createdAt` | Raw token is only sent via email; the DB stores the hash. Effective status: PENDING, ACCEPTED, REVOKED, EXPIRED |
| **Project** | `id`, `teamId`, `name`, `description`, `status` (`ACTIVE`/`ON_HOLD`/`COMPLETED`/`CANCELLED`, default `ACTIVE`), `archivedAt`, `createdById`, `createdAt`, `updatedAt` | Name unique per team case-insensitively (trimmed); archive = `archivedAt` filled and separate from status |
| **Task** | `id`, `projectId`, `title`, `description`, `status` (`TODO`/`IN_PROGRESS`/`REVIEW`/`DONE`), `priority` (`LOW`/`MEDIUM`/`HIGH`/`URGENT`), `assigneeId` (optional), `dueDate` (optional, date), `position`, `version`, `createdById`, `createdAt`, `updatedAt` | `assigneeId` must be a member of the project's team; `position` determines order within a column; `version` for concurrency control |
| **ChecklistItem** | `id`, `taskId`, `content`, `isDone`, `position`, `createdAt`, `updatedAt` | Ordered by `position`; deleted when the task is deleted |
| **Comment** | `id`, `taskId`, `authorId`, `body`, `createdAt`, `updatedAt` | Deleted when the task is deleted; author displayed with name and time |
| **PasswordResetToken** | `id`, `userId`, unique `tokenHash`, `expiresAt`, `usedAt`, `createdAt` | Valid 1 hour, single-use; raw token is only sent via email |
| **Session** | `id`, `userId`, unique `tokenHash`, `expiresAt`, `createdAt`, `revokedAt` | Server-side session; session token stored in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie |

Derived rules:

- **Project progress** = number of tasks with status `DONE` ÷ total project tasks. If total tasks = 0, the displayed text is **"No tasks yet"** (not 0%, not NaN). If total > 0, the percentage is rounded to the nearest integer.
- Deleting a task reduces the total and, if the task was `DONE`, the Done count; progress is recalculated.
- Archiving a project does not delete tasks, checklists, or comments. Archived projects are read-only and only visible to ADMIN.

## 7. Per-team permission matrix

Permissions apply **per team**. Membership in team A grants no access whatsoever to team B. Actions not permitted by role return **403**; resources outside the user's membership return **404** (without leaking existence).

| Action | Team ADMIN | Team MEMBER |
|---|---|---|
| View team, member list, and active projects | Yes | Yes |
| Change team name/settings | Yes | No |
| Invite new members (email + role) | Yes | No |
| Revoke or resend invitations | Yes | No |
| Accept invitation | Yes, if email matches | Yes, if email matches |
| Change another member's role | Yes | No |
| Remove another member | Yes | No |
| Leave team | Yes, except the last ADMIN | Yes |
| Create project | Yes | No |
| Edit project | Yes | No |
| Archive / restore project | Yes | No |
| View archived projects | Yes | No |
| View active project details | Yes | Yes |
| Create, edit, delete tasks in active projects | Yes | Yes |
| Assign task assignee | Yes | Yes |
| Move tasks on the Board and change position | Yes | Yes |
| Add, check, delete checklist items | Yes | Yes |
| Write comments | Yes | Yes |
| Delete comments | Yes (all) | Only their own |
| View archived project activity | Yes | No (404/403) |

Enforcement:

- The last ADMIN attempting to leave, being removed by another ADMIN, or being demoted must be rejected (409/422) until another ADMIN exists. Removing an ADMIN when another ADMIN exists is allowed.
- All permission checks are performed on the server, not just by hiding buttons.
- Every team data endpoint/route verifies membership (`teamId`, `userId`) before fetching any data.

## 8. Functional requirements and acceptance criteria

Every F1–F8 item must be testable automatically or with documented test steps.

### F1 — Register, sign in, sign out

- Register with name, email, and password. Email unique (case-insensitive) and stored lowercase.
- Password minimum **8 characters**; reject on the server with a message stating the minimum.
- Password stored as an **argon2id or bcrypt hash (cost ≥ 12)**; never in plain text or reversible form.
- Wrong credential error messages are **generic** (do not distinguish "email not registered" from "wrong password").
- A session is created after successful register/sign in, with a secure cookie; signing out revokes the session on the server and clears the cookie.
- **Rate limit:** maximum 5 failed sign-in attempts per account+IP within 15 minutes; after that rejected with `429` and `Retry-After`. Registration is limited to 10 attempts per hour per IP. Rate limiting also applies to password reset (see F2).
- Unauthenticated users are redirected to the sign-in page; no team data leaks before authentication.
- After signing out, the browser Back button does not show authenticated data from cache.

### F2 — Forgot and reset password

- A reset request always shows the same generic success message, whether or not the email is registered (prevents account enumeration).
- Reset tokens are cryptographically random (≥ 32 bytes), **only the hash** is stored in `PasswordResetToken.tokenHash`, and the raw token is only sent via email to the registered address.
- Token validity is **1 hour**; token is **single-use** (`usedAt` is filled on success; retries are rejected).
- Expired, already-used, unknown, or another user's tokens are rejected with a message that does not leak details.
- Reset requests are limited to 3 per hour per email+IP.
- After a successful reset, all active sessions of the user are revoked and the user is redirected to the sign-in page.
- Reset emails contain a link with the token; tokens never appear in application logs.

### F3 — Manage projects

- ADMIN can create projects with a name, status (default `ACTIVE`), and optional description. Project statuses: `ACTIVE` (Active), `ON_HOLD` (On hold), `COMPLETED` (Completed), `CANCELLED` (Cancelled); values outside the enum are rejected with `422`. Status is separate from archive. **Project names are unique per team** (case-insensitive, trimmed); duplicates are rejected with `409` and a message pointing at the name field.
- ADMIN can change the project's name/description/status; the uniqueness rule still applies. MEMBER can only view status.
- The project list can be filtered by status (`?status=...` in the API and a status filter in the UI); filters can be combined with the archive filter.
- ADMIN can archive projects (`archivedAt` filled). Archived projects:
  - disappear from the active project list for MEMBER (MEMBER gets 404 when opening the URL directly);
  - are visible to ADMIN under the "Archived" filter and can be restored;
  - are read-only while archived: edit, add task, move card, checklist, and comment buttons/actions are disabled in the UI and rejected on the server.
- The project list shows name, status, task count, progress (or "No tasks yet"), and an archived marker for ADMIN.
- Projects of other team members never appear and return 404 if their URL is guessed.

### F4 — Team members and invitations

- Only ADMIN can invite members via email with role `ADMIN` or `MEMBER`.
- Invitation emails are stored and processed in **lowercase** after trimming.
- Invitations store a **token hash** (not the raw token); the raw token is sent via email. Invitations are valid for 7 days and cannot be reused once `acceptedAt` or `revokedAt` is filled.
- The recipient must sign in with the **exact same** email (lowercase) as the invitation email to accept; other users are rejected.
- Invitations for emails that are already active members are rejected (409) or do not duplicate membership.
- ADMIN can revoke PENDING invitations and resend invitations (the old token becomes invalid).
- ADMIN can change roles MEMBER ↔ ADMIN and remove members, with the last-ADMIN exception (section 7).
- MEMBER can leave the team; the last ADMIN cannot leave before promoting another ADMIN.
- Accepting an invitation adds a `TeamMembership` and immediately grants access according to the role.

### F5 — Manage tasks

- Tasks have a required title (1–200 characters), optional description, status, priority, optional assignee, and optional due date.
- Status: `TODO`, `IN_PROGRESS`, `REVIEW`, `DONE`. Priority: `LOW`, `MEDIUM`, `HIGH`, `URGENT`. Values outside the enum are rejected with `422`.
- The assignee must be a member of the project's team; users outside the team are rejected with `422`.
- Due date is a date (no time); invalid dates are rejected; dates in the past may still be saved but are marked overdue in the UI.
- The Board shows 4 columns by status and counts the tasks per column.
- **Delete task** must use a confirmation dialog that names the task title and its consequences: checklist items and comments are also deleted, and project progress is recalculated. After confirmation:
  - the task, all related `ChecklistItem`s, and all related `Comment`s are deleted (cascade);
  - the positions of other tasks in the same column are compacted;
  - project progress and task count are updated;
  - focus returns to a sensible element and the change is announced.
- Canceling the dialog does not change data.

### F6 — 4-column Board

- Four columns: **TODO**, **IN_PROGRESS**, **REVIEW**, **DONE** in a fixed order.
- Each card shows title, priority, assignee (if any), due date (if any), and a checklist indicator (e.g. 2/4).
- Cards can be moved between columns and reordered; **position ordering is persisted** in the database and remains the same after a page reload.
- Ordering semantics: sort by `position` ascending then `id` as tie-breaker. Moving a card happens in a transaction that assigns new `position` values and compacts the source/destination column positions; the final position must be deterministic.
- **Consistent conflict handling:** every status/position change includes the expected `version`. If the version has already changed (another user was first), the server rejects with `409`, the UI reloads the board and informs the user that the data has been updated; there must never be duplicate positions or missing cards.
- **Non-drag alternative is required** for WCAG 2.2 AA: every card has a keyboard/button action (e.g. "Move to...", "Move up", "Move down") so users can change status or order without dragging. After selecting a card, the move actions can be reached in **≤ 3 focus moves**; focus stays on a sensible card/action after a move and the result is announced to screen readers.
- On narrow screens, the board remains usable (horizontally scrolling columns with an indicator, or a per-stage view) without page-level horizontal scrolling.
- Task counts per column and status are conveyed with text, not color alone.

### F7 — Checklist

- Users can add checklist items (required text), check/uncheck (`isDone`), delete items, and reorder them when the interface provides it.
- Items are ordered by `position`; changes persist after reload.
- A compact indicator (e.g. "2/4") appears on Board cards and in task details.
- Deleting an item does not delete the task; deleting a task deletes all items (F5).
- The empty state explains how to add the first item.

### F8 — Comments

- Users can add comments to tasks in active projects; text is required (1–2000 characters).
- Comments show the **author name** and **time** in `en-US` format (e.g. `Dec 31, 2026, 2:05 PM`), sorted chronologically.
- Authors can delete their own comments; ADMIN can delete any comment in the team (section 7).
- Comments cannot be edited after posting (MVP) and cannot be added on archived projects or by users outside the team (404/403).
- Deleting a task deletes all related comments.

## 9. Main flows

1. **Register/sign in:** the user creates an account, signs in, and creates the first team (the creator automatically becomes team ADMIN).
2. **Invite team:** ADMIN invites members via email; members accept the invitation with a matching email and join the team according to their role.
3. **Create project:** ADMIN creates a project with a unique name; the project appears in the list with the text "No tasks yet".
4. **Create and assign tasks:** members create tasks, choose priority, assignee, and due date; the task appears in the TODO column.
5. **Work on the Board:** members move cards along with progress until DONE (via drag or keyboard alternative); order and status are saved.
6. **Task details:** members add checklist items and comments; project progress and card indicators update.
7. **Archive:** ADMIN archives completed projects; the project disappears from members' lists and remains viewable/restorable by ADMIN.
8. **Sign out:** the user signs out; the session is revoked on the server.

## 10. Non-functional requirements (measurable)

### 10.1 Performance

- **Board with 200 tasks: p95 < 2 seconds** measured on a **production build** (not the dev server), on a 4-core/8 GB RAM laptop, Chrome 120+ or Firefox 120+, 20 Mbps broadband network with 50 ms RTT.
- Measure **5 runs** with Lighthouse or Playwright (e.g. navigation until Board cards are ready/interactive). Report **p50 and p95**; store the results and measurement conditions.
- **Dev server is not evidence.** Numbers from `next dev` must not be used to claim the target is met.
- The project list page and task save operations must not show horizontal scrolling or layout shifts when data loads.

### 10.2 Accessibility

- **WCAG 2.2 Level AA** for all main flows.
- **axe-core: 0 violations** in both themes at 390 and 1280 px viewports; manually review all `incomplete` findings (especially contrast).
- Non-inline touch targets on mobile (≤ 760 px) at least **44 × 44 px**.
- UI text at least **12 px** (no UI text below 12 px).
- Visible focus in both themes, logical focus order, no focus traps, dialogs/drawers return focus to the trigger.
- All functions can be completed with a keyboard, including moving Board cards (F6) and opening/closing menus.
- `prefers-reduced-motion` is respected globally.
- Every page, including 403/404/error, has exactly one `h1`.

### 10.3 Security

- Passwords hashed with argon2id or bcrypt (cost ≥ 12); no secrets in code/client.
- HTTPS required in production; session cookies `HttpOnly`, `Secure`, `SameSite=Lax`.
- CSRF protection for all cookie-based mutations (token/Origin check).
- Rate limiting for sign in, registration, and password reset (F1/F2).
- Sessions have an expiry and can be revoked server-side on sign out/password reset.
- Server-side authorization per team and per role (section 7); no cross-team IDOR.
- Input validated on the server; output escaped according to context; queries use Prisma parameters (no unparameterized raw SQL).
- Error messages do not leak stack traces, SQL, internal paths, or the existence of emails/accounts.

### 10.4 Data availability and backups

- **Daily database backup** to storage separate from the primary database.
- **7-day retention** (at least 7 daily copies).
- Recorded **monthly restore tests** (date, operator, result, restore time); failures are followed up.
- **RPO ≤ 24 hours** and **RTO ≤ 4 hours**.
- Prisma migrations run in a controlled manner and can be rolled back/restored from backup.

### 10.5 Compatibility

- Browsers: Chrome 120+, Firefox 120+, Edge 120+, Safari 16+ (desktop and mobile).
- Responsive from 320 px to 1440 px; the VKBlue shell passes at 1280, 1024, 900, 761, 760, 390 px.
- Date and number formats `en-US`; dates stored in UTC, displayed in the user's time zone (default `Asia/Jakarta`).

### 10.6 Minimal observability

- Structured logs for server requests/errors with correlation IDs; no passwords, tokens, or sensitive personal data in logs.
- Health check endpoint (database + application) for monitoring.
- Server error logging (at least to logs/error sink) and basic metrics (latency, error rate, login failures).
- User-friendly error pages; technical details only in server logs.

### 10.7 Privacy

- Collect minimal data: name, email, hashed password, membership, project/task content.
- Email is only used for invitations, password resets, and necessary operational communication.
- No production/PII data used in test environments or screenshots; test data must be synthetic.
- Users can request account deletion through the product owner; deleted data follows the backup retention policy.
- Database and backup access is restricted to authorized operators.

## 11. Release plan and acceptance

### 11.1 Day 1 — documents and foundation ready

Day 1 acceptance (all must be checked):

**Documents and license**

- [ ] MIT 2026 `LICENSE.md` at the repo root and its copy at `design_system/vkblue/LICENSE.md`.
- [ ] Final product PRD (this document) + `design_system/PRD-UI-UX-REUSE.md` v1.1 + VKBlue shell ADR (§20.3) available.
- [ ] Synced documents: `QUICK-START.md`, `PROMPT-UI-UX.md` (Prompts A/B/D/G/H), `AUDIT-UI-UX.md` (lines 34 and 111 fixed) matching the official VKBlue shell and the `design_system/` path.

**VKBlue shell and accessibility**

- [ ] The sidebar can be collapsed into a persistent ~72 px icon rail (cookie `vk-side` read on the server without a flash; `aria-expanded`/`aria-controls` toggle; the topbar menu button remains available when the rail is active; rail items have `aria-label` + tooltip).
- [ ] Shell re-verification passes at **1280, 1024, 900, 761, 760, 390 px** for focus, overflow, drawer (≤ 960 px), and dock (≤ 760 px, no dock at 761–960 px).
- [ ] **VKBlue accessibility P1** is done after this shell gate and **before the login feature is declared complete**: 108 findings of fonts < 12 px, 44 px touch targets, contrast of `--invmute`/`--inva`, 5 selects, global reduced motion, post-navigation focus, complete listbox, and anti-formula CSV.

**Repo and application foundation**

- [ ] Git init + `.gitignore` (no `node_modules`, `.next`, `.env`, build artifacts/secrets).
- [ ] Next.js App Router + strict TypeScript + PostgreSQL + Prisma (npm) scaffold.
- [ ] Multi-team Prisma schema (User, Team, TeamMembership, TeamInvitation, Project, Task, ChecklistItem, Comment, PasswordResetToken, Session) + first migration.
- [ ] `package-lock.json` committed; `lint`, `typecheck`, `build`, and initial tests pass (actual results recorded).
- [ ] `.env.example` contains safe placeholders; no real secrets in the repo.

### 11.2 Days 2–3 — authentication + project list + Board

- Register, login, logout (F1), forgot/reset password (F2) work and are tested.
- Project list and create/edit/archive project (F3) work and are tested.
- 4-column Board with tasks, card moves, persisted order, and keyboard alternative (F5/F6) work and are tested at least for the main flow.
- API isolation tests and Playwright UI isolation tests pass for the features that exist.
- VKBlue accessibility P1 (11.1) is complete before login is declared complete.

### 11.3 Before MVP release (after days 2–3)

- F4 (members, invitations, last-ADMIN rule), F7 (checklist), F8 (comments) are complete and tested.
- All F1–F8 criteria pass; the required API + Playwright UI isolation tests pass as a **release requirement above** regular Playwright/axe.
- axe audit 0 violations, 44 px targets, text ≥ 12 px, and manual contrast checks pass.
- Board 200-task performance test on a production build (5 runs, p50/p95) meets p95 < 2 seconds.
- Daily backups and monthly restore tests are recorded; minimal observability is active.

## 12. Risks and open questions

### 12.1 Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Cross-team data leak via IDOR | High | `teamId` filter + server-side membership verification; required API and UI isolation tests |
| Last ADMIN lost, orphaning the team | High | Reject leaving/removing/demoting the last ADMIN until another ADMIN exists |
| Simultaneous card move conflict | Medium | `version` + transaction + 409 + board reload |
| Invitation/reset token leak | High | Store hashes, expiry, single-use, rate limiting |
| VKBlue accessibility P1 delayed | Medium | Gate before login is declared complete |
| Performance target measured only in dev | Medium | Production build required, 5 runs, report p50/p95 |
| Backup never restore-tested | High | Recorded monthly restore tests; 24-hour RPO/4-hour RTO |

### 12.2 Open questions

- **GitHub/GitLab integration:** is it needed in a future release? If so, the integration form (repo link, issue sync, or webhook) is not yet determined.
- **Transactional email provider:** not yet chosen; only needed for invitations and password resets.
- **Hosting and backup storage:** the production platform target and separate backup storage location are not yet decided.
- **Data retention policy after account deletion:** how long data may remain in backups before expiring.
- **Team size limits per plan:** no hard limit in the MVP yet.

## 13. Document history

| Version | Date | Changes |
|---|---|---|
| Draft | December 31, 2026 | Initial single-team draft, six tables, open questions |
| 1.0 final | December 31, 2026 | Final implementation contract: multi-team, Next.js App Router + PostgreSQL + Prisma + npm stack, tested F1–F8, permission matrix, measurable NFRs, day 1 and days 2–3 release plans, VKBlue accessibility P1, official VKBlue shell |
