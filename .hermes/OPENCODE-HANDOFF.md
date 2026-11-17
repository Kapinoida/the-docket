# Hermes ↔ OpenCode Handoff

## Current Objective

**Phase 0 — Docket-side Hermes API plumbing.** Add a Hermes API key auth bypass in middleware and a small set of Hermes-dedicated API endpoints. These let Hermes (which runs on the same machine) read the inbox, create tasks with page linking, update task metadata, and get page context without going through the JWT login flow.

## Files to read first

1. `AGENTS.md` — identity, conventions, deployment
2. `ROADMAP.md` — product direction
3. `BUGS.md` — bug tracker
4. `DEVLOG.md` — recent changes context
5. `.hermes/plans/2026-11-09-hermes-docket-integration.md` — full plan context
6. `.hermes/OPENCODE-HANDOFF.md` — this file (for operating rhythm)

### Operating Rhythm

Hermes investigates and writes focused handoffs. OpenCode implements, verifies, documents, commits, and deploys.

> Read `AGENTS.md`, `ROADMAP.md`, `BUGS.md`, `DEVLOG.md`, and this handoff. Implement only the current handoff as a complete vertical slice. Inspect the existing code first, add tests, run verification, update docs, commit, and deploy only if verification passes.

## Scope: what to change

### 1. Add `HERMES_API_KEY` to middleware

**File:** `src/middleware.ts`

Add a bypass check after the existing `PUSH_TRIGGER_TOKEN` check (lines 41-46), following the exact same pattern:

```typescript
// Hermes server-to-server API. Hermes runs on the same host and
// authenticates with a dedicated shared secret.
if (
  pathname.startsWith('/api/hermes/') &&
  request.headers.get('x-hermes-api-key') === process.env.HERMES_API_KEY
) {
  return NextResponse.next();
}
```

This lets Hermes call `/api/hermes/*` endpoints with a static key header instead of a JWT session cookie.

### 2. Add `HERMES_API_KEY` to `.env.example`

Add a line documenting the new variable, same style as existing entries:
```
HERMES_API_KEY=change-me-to-a-random-secret
```

### 3. Create new Hermes API endpoints

All follow the existing Pages Router pattern (`src/pages/api/v2/tasks.ts`, `src/pages/api/v2/tasks/[id].ts`). No auth needed in the route handlers — the middleware already gates `/api/hermes/*`.

**a) `POST /api/hermes/tasks`** — Create task with optional page linking in one call

File: `src/pages/api/hermes/tasks.ts`

Creates a task and, if `pageId` is provided, links it to the page in a single atomic write:
1. INSERT into `tasks` with content, due_date, recurrence_rule, commitment_level, next_action, end_time
2. INSERT into `page_items` (page_id, child_task_id) if pageId provided
3. If pageId provided: read the page's TipTap content, append a v2Task node with the new task's id, write it back
4. Return the created task

Accepts JSON body:
```json
{
  "content": "string (required)",
  "dueDate": "ISO 8601 or null",
  "recurrenceRule": "RecurrenceRule object or null",
  "pageId": "number or null",
  "commitmentLevel": "'must' | 'should' | 'could' or null",
  "nextAction": "string or null",
  "endTime": "ISO 8601 or null"
}
```

The key difference from the v2 API (`POST /api/v2/tasks`): this endpoint does the **full** create + addToPage + v2Task node write atomically with no two-step dance. The v2 API creates a task first and requires a separate PUT `addToPageId` to link it, which is fragile (duplicate page_items rows).

**b) `PUT /api/hermes/tasks/[id]`** — Update task metadata (Hermes processing)

File: `src/pages/api/hermes/tasks/[id].ts`

Accepts any subset of fields and applies them. Designed for Hermes to "process" a task by setting its page, date, or commitment level after analysis.

```json
{
  "pageId": "number — reassign to a different page (handles unlink old + link new)",
  "dueDate": "ISO 8601 or null",
  "commitmentLevel": "'must' | 'should' | 'could' or null",
  "nextAction": "string or null",
  "status": "'todo' | 'done' | 'waiting' | 'someday'",
  "content": "string"
}
```

When `pageId` is provided and differs from current:
- Delete existing page_items rows for this task
- INSERT new page_items row
- Read new page content, append v2Task node
- Remove old v2Task node from old page content (optional but good)

**c) `GET /api/hermes/inbox`** — Tasks needing Hermes attention

File: `src/pages/api/hermes/inbox.ts`

Returns todo tasks that:
- Status = 'todo' or null
- content != ''
- **(no page_items row)** AND (due_date IS NULL **OR** commitment_level IS NULL)

This is the set of captures that Hermes should suggest processing for: no project page, and missing a due date or priority.

Returns JSON array, fields: `id, content, due_date, commitment_level, created_at, next_action`.

Optionally accepts query params for refinement:
- `?since=ISO` — only tasks created after this timestamp
- `?limit=10` — max results

**d) `GET /api/hermes/pages`** — Pages with tasks for project context

File: `src/pages/api/hermes/pages.ts`

Returns all pages (id, title, folder_id) with:
- `task_count` — number of todo tasks linked to this page
- `tasks` — array of task summaries (id, content, status, due_date, commitment_level)

This gives Hermes enough context to suggest which page a task belongs to.

## What NOT to change

- Do not touch existing `/api/v2/` routes, middleware auth, widget endpoints, push endpoints, or frontend components
- Do not modify the `recording_schedules` table or Sportarr pipeline
- Do not rotate or expose any existing tokens
- Do not add any frontend code — these are server-only endpoints

## Verification

1. `npm test` — full suite passes
2. `npx tsc --noEmit` — clean
3. `npm run build` — clean
4. Check that `/api/hermes/tasks` returns 401 without `X-Hermes-Api-Key` header
5. Check that `/api/hermes/tasks` returns 200 with correct key
6. Check that creating a task with a pageId actually writes the v2Task node in the page content
7. Check that `GET /api/hermes/inbox` returns the correct unprocessed tasks

## Documentation updates

- Update `AGENTS.md` — add the new Hermes API endpoints to the architecture section
- Update `ROADMAP.md` — add a Hermes-Docket Integration item under "In Progress" or "Active Development"
- Add a `DEVLOG.md` entry after deployment summarizing what was added

## Commit and deploy

After verification:
```bash
git add -A
git commit -m "feat: add Hermes API endpoints and middleware bypass"
git push
bash update.sh
```

## End

Do not touch Sportarr, DVR, or recording pipeline code. Touch only the Docket app surface and its documentation.