# Hermes ↔ OpenCode Handoff

## Current State

**Phase 0 — Docket-side Hermes API plumbing: complete (2026-11-17).**

Hermes can use the dedicated `/api/hermes/` namespace with `X-Hermes-Api-Key` authentication. The API supports atomic task creation with page linking, task updates and page reassignment, inbox reads, and page/task context reads. Hermes is now using this through the installed `docket-inbox-processing` skill and the shared `~/.hermes/scripts/docket_client.py` client.

## Current Objective

**Phase 1 — Operate and refine the Hermes-assisted Docket workflow.**

The working behavior is intentionally confirmation-first: Hermes reads unprocessed captures, suggests a page, date, commitment level, and next action, then applies only the changes Dave approves. It also injects today, overdue, and inbox context when Dave asks what needs attention.

This is currently an operational Hermes skill, not a new Docket UI/API implementation. Do not start a new Docket feature slice until a concrete gap is observed in live use.

## Files to read first

1. `AGENTS.md` — identity, conventions, deployment
2. `ROADMAP.md` — product direction and shipped status
3. `BUGS.md` — bug tracker
4. `DEVLOG.md` — recent changes context
5. `.hermes/plans/2026-11-09-hermes-docket-integration.md` — phased integration plan
6. `~/.hermes/skills/docket-inbox-processing/SKILL.md` — live inbox workflow
7. `~/.hermes/skills/productivity/the-docket/SKILL.md` — Hermes operating reference

## Operating contract

- Hermes investigates live behavior and documents focused findings.
- OpenCode implements Docket code changes, verifies them, updates project docs, commits, and deploys when requested.
- The repository is the source of truth for Docket behavior; the installed Hermes skills are the source of truth for Hermes operational behavior.
- Never auto-apply inbox processing changes without Dave's confirmation unless an explicit future policy authorizes it.
- Run `date` before interpreting or assigning any relative date.

## Live API contract

All request field names below are **snake_case**, matching the route implementations:

- `POST /api/hermes/tasks` — `content`, `due_date`, `recurrence_rule`, `page_id`, `commitment_level`, `next_action`, `end_time`
- `PUT /api/hermes/tasks/[id]` — any subset of `content`, `due_date`, `commitment_level`, `next_action`, `status`, `page_id`
- `GET /api/hermes/inbox` — tasks with no page assignment and either no due date or no commitment level; supports `since` and `limit`
- `GET /api/hermes/pages` — pages with task counts and task summaries for project context

Writes go through the Hermes API. Fast today, overdue, search, page-task, and single-task reads may use the direct database helpers in `DocketClient`.

## Phase 1 verification

- `docket-inbox-processing` loads `DocketClient` successfully.
- Inbox processing presents one item at a time and asks before applying changes.
- Approved changes use `DocketClient.update_task()` and are read back or confirmed by the API response.
- Page suggestions come from `DocketClient.list_pages()` rather than guessed page IDs.
- Relative dates are resolved from the current system date.
- “What’s on today?” includes today’s tasks, overdue tasks, and unprocessed inbox count.
- `someday` tasks remain excluded from today and overdue summaries.

## Queued next slices

1. **BUG-026 — Task edit modal fixes.** The Complete button and some field updates don't save. `TaskEditor.tsx` sends all fields every save (risks nulling untouched dates) and the modal closes before the API responds. See `BUGS.md` for full investigation. Approach: dirty-field tracking in TaskEditor, await API response before closing modal, drop `setTimeout` workaround.

2. **BUG-027 — Login page / delete dialog constrained to sidebar.** Two related layout bugs: (a) the delete confirmation modal in `Sidebar.tsx` is nested inside a container with `transform: translateX(0)`, which creates a new CSS containing block and traps the `fixed` modal within the sidebar area instead of the viewport; (b) the login page may render inside the app shell in some edge cases. See `BUGS.md`. Approach: move `ConfirmationModal` to `LayoutWrapper` level, use a softer path check for login bypass.

3. Observe live inbox processing and record concrete friction or incorrect suggestions.

4. Standardize the active and skill-bundled `docket_client.py` copies if their behavior diverges.

5. Align daily reminders and weekly-review automation with Docket's current `someday`, waiting, timezone, and commitment semantics.

6. Consider Trello sync or browser quick capture only after the daily workflow proves useful.

## Out of scope

- Do not modify existing `/api/v2/` routes without a specific bug or feature request.
- Do not expose `HERMES_API_KEY` to browser code.
- Do not rotate existing tokens without explicit approval.
- Do not touch Sportarr, DVR, or the retained `recording_schedules` pipeline.
