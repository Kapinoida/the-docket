# Known Bugs

## BUG-023 — Service worker threw "Failed to convert value to 'Response'"

**Status:** ✅ Fixed
**Reported:** 2026-10-19 (via Hermes, from Dave)
**Area:** `public/sw.js`, `src/__tests__/service-worker.test.ts`

### User-visible symptom

After the mobile capture deploy, the browser console showed on every page load:

```
sw.js:1 Uncaught (in promise) TypeError: Failed to convert value to 'Response'.
```

The app still rendered (the browser retried the request without the service worker), but the worker was failing its own fetch events, so offline caching and the always-fresh `/capture` rule were unreliable.

### Investigation (Hermes, 2026-10-19)

1. `public/sw.js` handled the network-first routes with `fetch(event.request).catch(() => caches.match(event.request))`. `caches.match()` resolves to `undefined` on a cache miss, so an offline (or otherwise failed) network request on an uncached route handed `event.respondWith()` an `undefined`.
2. `event.respondWith()` requires a `Response` (or a promise resolving to one). Resolving with `undefined` makes the browser reject the fetch event with `TypeError: Failed to convert value to 'Response'`.
3. The stale-while-revalidate branch had the same latent defect: `return cached || fetchPromise` where `fetchPromise` fell back to `.catch(() => cached)` — again `undefined` when both the network and the cache missed.

### Implementation

1. **Never hand `respondWith()` an `undefined`** — a module-scope `offlineResponse()` returns a minimal plain-text `Response` with status `503` (`Content-Type: text/plain; charset=utf-8`). The status is deliberately non-2xx so an offline failure can never be mistaken for a rendered app page (which could mask authentication failures).
2. **`cacheMatch()` helper** wraps `caches.match()` so a cache lookup can neither reject nor yield a non-Response value; every branch ends in `cached || offlineResponse()`.
3. **Behavior preserved** — API and Next.js asset requests are still untouched; `/capture` and `/page/{id}` remain network-first with a cache fallback; app-shell routes remain stale-while-revalidate; the push and notification-click handlers are unchanged.
4. **Cache version bumped** `docket-v5` → `docket-v6` so clients install the corrected worker and re-precache the app shell; stale caches are still removed on activate.

### Acceptance criteria

- [x] `/capture` with a failed network request and no cached copy resolves to a `Response`
- [x] `/page/{id}` with a failed network request and no cached copy resolves to a `Response`
- [x] An app-shell route with a failed network request and no cached copy resolves to a `Response`
- [x] A cached copy is still served when the network fails
- [x] The offline fallback is a non-2xx plain-text response, not a fabricated app page
- [x] The offline fallback is never written into the app-shell cache
- [x] The cache version is bumped and stale caches are deleted on activate
- [x] Push, notification-click, auth, and capture behavior unchanged
- [x] `npm test` (594), `npx tsc --noEmit` (4 pre-existing `.next/types` errors only), and `npm run build` all clean

### Fixed files

- `public/sw.js` (offline fallback, `cacheMatch()` helper, cache version bump)
- `src/__tests__/service-worker.test.ts` (8 new regression tests)

**Commit:** `0ae48e7` — fix: return valid responses from service worker

---

## BUG-022 — Push reminders never reached the phone (cron trigger unauthorized)

**Status:** ✅ Fixed
**Reported:** 2026-10-19 (via Hermes, from Dave)
**Area:** `src/pages/api/push/send.ts`, `src/middleware.ts`, `~/.hermes/scripts/docket_push.sh`

### User-visible symptom

Timed task reminders never arrived on the Android phone. The Hermes cron job `docket-push-reminders` (`d525f7185ca7`) reported `ok` every minute, but nothing was ever pushed.

### Investigation (Hermes, 2026-10-19)

1. `~/.hermes/scripts/docket_push.sh` POSTed to `http://localhost:8088/api/push/send` with no credentials and ignored the HTTP status, so the cron always reported success.
2. `src/pages/api/push/send.ts` was wrapped in `withAuth`, and `/api/push/send` is not in the middleware public allowlist — every live POST returned `401 Unauthorized` (confirmed in the cron output logs).
3. The route recorded a row in `push_notifications` for every task it attempted, even when every `web-push` delivery failed, so a task could be marked as notified without the device ever receiving anything.

### Implementation

1. **Dedicated trigger credential** — new `PUSH_TRIGGER_TOKEN` env var, presented as the `X-Push-Trigger-Token` request header. `src/lib/pushTrigger.ts` (new) holds the pure, unit-tested helpers (constant-time comparison, header extraction). The route accepts either the trigger credential or a normal session cookie; it is never unauthenticated and `/api/push/send` was **not** added to the middleware public allowlist.
2. **Targeted middleware bypass** — `src/middleware.ts` lets `/api/push/send` through only when the trigger header validates. Every other route still requires a session cookie.
3. **Accurate accounting** — `push_notifications` is written only when at least one subscription delivery succeeded for that task; a task that failed to deliver stays eligible for a later retry. Expired subscriptions (404/410) are still deleted. The response reports `sent` (tasks notified), `delivered`, `failed`, `removed`, and `tasks`; the server log reports a per-status-code failure histogram with no endpoints or subscription keys.
4. **Cron script** — `~/.hermes/scripts/docket_push.sh` (outside git) sends the credential, resolves it from `$PUSH_TRIGGER_TOKEN`, `~/.hermes/.docket_push_token` (0600), or the Docket's `.env.local`, and exits non-zero on any non-2xx response. It stays silent on a successful no-op.
5. **Test path** — `POST /api/push/test-notification` (session authenticated) plus a "Send test notification" button in Settings. The endpoint must already be a known subscription, so a session cannot be used to push to arbitrary endpoints.

### Acceptance criteria

- [x] `POST /api/push/send` without the trigger credential returns `401`
- [x] `POST /api/push/send` with the trigger credential is accepted and returns delivery counts
- [x] `/api/push/send` is not in the middleware public allowlist
- [x] A notification is recorded only when at least one delivery succeeds
- [x] Subscriptions returning 404/410 are removed; other failures are counted, not removed
- [x] Failure reports never contain endpoints, `p256dh`, or `auth` values
- [x] Automated tests cover unauthorized trigger, authorized trigger, no subscribers, successful delivery, all-deliveries-failed, expired subscription cleanup, and the middleware bypass
- [x] The cron script exits non-zero for unauthorized requests and zero for authorized no-ops
- [x] No live task created and no real phone notification sent during verification
- [x] `npm test` (568), `npx tsc --noEmit`, and `npm run build` all clean

### Fixed files

- `src/lib/pushTrigger.ts` (new), `src/middleware.ts`, `src/pages/api/push/send.ts`
- `src/pages/api/push/test-notification.ts` (new), `src/lib/db.ts`, `src/components/NotificationToggle.tsx`
- `.env.example` (new), `docker-compose.yml`, `jest.setup.ts`
- External: `~/.hermes/scripts/docket_push.sh`, `~/.hermes/.docket_push_token`

---

## BUG-018 — Media tracker migration missing source links and incorrect TV completion

**Status:** ✅ Fixed  
**Reported:** 2026-10-01  
**Area:** `/media`, `src/media/lib/database.ts`, `src/app/api/v2/media/sync/route.ts`

### User-visible symptom

Media tracker showed 878 items instead of 937 (matching standalone). TV shows appeared as "completed" when they had only been downloaded, not watched.

### Investigation

1. **Missing source links**: 59 Audiobookshelf items had no source links in `media_item_sources` table. The `getAllMedia()` query filters for items with at least one active source link, so these 59 items were hidden from the UI.
2. **TV completion bug**: The Sonarr sync in `src/app/api/v2/media/sync/route.ts:79` was treating `hasFile` (downloaded/owned) as watched state, setting `watched_at` and `progress = 1.0` for all downloaded episodes. This caused 1996 episodes to appear watched when they were only downloaded.
3. **Database sequence issues**: `sync_log` and other sequences were out of sync, causing "duplicate key value violates unique constraint" errors during syncs.

### Implementation

1. **Fixed missing source links**: Inserted 59 missing source links for Audiobookshelf items:
   ```sql
   INSERT INTO media_item_sources (media_item_id, source, source_id, metadata, created_at, updated_at)
   SELECT mi.id, 'audiobookshelf', mi.external_id, COALESCE(mi.metadata, '{}'::jsonb), NOW(), NOW()
   FROM media_items mi
   WHERE mi.external_source = 'audiobookshelf'
     AND NOT EXISTS (SELECT 1 FROM media_item_sources mis WHERE mis.media_item_id = mi.id AND mis.source = 'audiobookshelf')
   ```

2. **Fixed Sonarr sync**: Removed the logic that set `watched_at` and `progress` based on `hasFile` in `src/app/api/v2/media/sync/route.ts:78-102`. Episodes now only track download status via metadata, not watched state.

3. **Cleared incorrect watched state**: Reset all 1996 episodes that had incorrectly set `watched_at`:
   ```sql
   UPDATE episodes SET watched_at = NULL, progress = 0.0
   WHERE watched_at IS NOT NULL
     AND id NOT IN (SELECT episode_id FROM plex_history WHERE episode_id IS NOT NULL)
   ```

4. **Reset database sequences**: Updated sequences to prevent future conflicts:
   ```sql
   SELECT setval('sync_log_id_seq', (SELECT MAX(id) FROM sync_log));
   SELECT setval('media_item_sources_id_seq', (SELECT MAX(id) FROM media_item_sources));
   SELECT setval('media_items_id_seq', (SELECT MAX(id) FROM media_items));
   SELECT setval('episodes_id_seq', (SELECT MAX(id) FROM episodes));
   ```

### Acceptance criteria

- Media tracker shows 937 active items (matching standalone)
- All 268 Audiobookshelf items have source links
- TV shows show as "owned" until watched via Plex
- No sync_log sequence conflicts
- All 569 tests pass
- TypeScript clean, no new lint errors

### Fixed files

- `src/app/api/v2/media/sync/route.ts` (removed hasFile → watched_at logic)
- Database: inserted 59 missing source links, cleared 1996 incorrect watched_at values, reset sequences

### Related code

- `src/media/lib/database.ts:157` — `getAllMedia()` filters for active source links
- `src/media/lib/database.ts:432` — `getStats()` filters for active source links
- Plex sync properly sets `watched_at` from actual watch history

---

## BUG-020 — TypeScript build failure: test files under `src/pages/api/` treated as route modules

**Status:** ✅ Fixed  
**Reported:** 2026-10-15  
**Area:** Build, TypeScript, `src/pages/api/**/__tests__/`

### User-visible symptom

`npx tsc --noEmit` failed with 9 TypeScript errors. Next.js Pages Router auto-discovered Jest test files placed in `__tests__` directories under `src/pages/api/` and treated them as route handlers. The tests don't export a `default` handler function, so the generated validator rejected them.

### Investigation

1. Next.js Pages Router auto-discovers route modules by scanning `src/pages/api/**/*.ts`. Jest test files placed in `__tests__` directories under that tree were picked up as route handlers.
2. The tests themselves passed fine (`npm test` — 40 suites, 569 tests, all passing). This was purely a type-checking/build-time issue.
3. This blocked `npx tsc --noEmit` as a pre-commit/CI gate.

### Implementation

Moved all test files from `src/pages/api/**/__tests__/` to `src/__tests__/api/` to remove them from the Pages Router tree:

1. Created new test directory structure: `src/__tests__/api/v2/`, `src/__tests__/api/v2/decisions/`, `src/__tests__/api/v2/recordings/`
2. Moved 8 test files:
   - `src/pages/api/v2/__tests__/tasks.test.ts` → `src/__tests__/api/v2/tasks.test.ts`
   - `src/pages/api/v2/__tests__/tasks_cleanup.test.ts` → `src/__tests__/api/v2/tasks_cleanup.test.ts`
   - `src/pages/api/v2/__tests__/weekly-review.test.ts` → `src/__tests__/api/v2/weekly-review.test.ts`
   - `src/pages/api/v2/decisions/__tests__/create-task.test.ts` → `src/__tests__/api/v2/decisions/create-task.test.ts`
   - `src/pages/api/v2/decisions/__tests__/index.test.ts` → `src/__tests__/api/v2/decisions/index.test.ts`
   - `src/pages/api/v2/recordings/__tests__/[id].test.ts` → `src/__tests__/api/v2/recordings/[id].test.ts`
   - `src/pages/api/v2/recordings/__tests__/conflicts.test.ts` → `src/__tests__/api/v2/recordings/conflicts.test.ts`
   - `src/pages/api/v2/recordings/__tests__/index.test.ts` → `src/__tests__/api/v2/recordings/index.test.ts`
3. Updated relative imports to use `@/` prefix paths (e.g., `'../../../../lib/db'` → `'@/lib/db'`)
4. Deleted old `__tests__` directories from `src/pages/api/`
5. Cleared `.next` cache to remove stale validator references

### Acceptance criteria

- [x] `npx tsc --noEmit` returns 0 errors
- [x] `npm test` still passes (569 tests)
- [x] No functional changes to API route behavior
- [x] Test files use `@/` prefix imports for consistency

### Fixed files

- Moved 8 test files from `src/pages/api/**/__tests__/` to `src/__tests__/api/`
- Updated imports in moved files to use `@/` prefix paths

---

## BUG-021 — Media sync route has no concurrency guard and runs synchronously across four remote services

**Status:** ✅ Fixed  
**Priority:** Medium  
**Reported:** 2026-10-15  
**Area:** `src/app/api/v2/media/sync/route.ts`, `src/app/api/v2/media/route.ts`

### User-visible symptom

Calling `POST /api/v2/media/sync` runs Audiobookshelf, Radarr, Sonarr (including per-series episode fetches), and Plex history sequentially in a single request handler. There is no lock, so concurrent invocations (from multiple browser tabs, or from the media page UI being clicked rapidly) all run simultaneously, potentially causing database write contention and redundant upstream API calls. Additionally, media API routes rely solely on middleware for authentication, and there is a duplicate database pool and redundant `await` keywords.

### Investigation (Hermes, 2026-10-15)

1. The sync route at `src/app/api/v2/media/sync/route.ts` has no concurrency guard. It calls all four external services in series in a single POST handler.
2. The aggregate endpoint is also exposed without explicit authentication (relies on middleware).
3. `src/app/api/v2/media/route.ts` lines 13, 14, and 73 use `await await` (redundant double-await).
4. `src/media/lib/database.ts` creates its own `new Pool(...)` despite a comment claiming it uses the shared pool.
5. Low risk in single-user mode, but risk increases if multiple tabs or automated sync scripts hit the endpoint concurrently.

### Required action (Daedalus)

1. **Concurrency guard**: Use PostgreSQL advisory lock to reject concurrent sync requests with `409 Conflict`.
2. **Explicit authentication**: Add explicit auth checks to App Router media routes (don't rely solely on middleware).
3. **Pool unification**: Import pool from `src/lib/db.ts` instead of creating a duplicate.
4. **Remove double-await**: Clean up redundant `await` keywords.
5. **Tests**: Add tests for concurrent rejection and authentication.

### Acceptance criteria

- [x] Concurrent `POST /api/v2/media/sync` requests are rejected with `409 Conflict`
- [x] Single sequential syncs continue to work
- [x] All media API routes have explicit authentication
- [x] Duplicate pool removed from `src/media/lib/database.ts`
- [x] Double-await removed from `src/app/api/v2/media/route.ts`
- [x] Sync log entries still correctly track started/completed boundaries
- [x] All existing tests pass
- [x] TypeScript clean, no new lint errors

---

## BUG-019 — Production database backup committed to source control with plaintext secrets

**Status:** ✅ Fixed  
**Reported:** 2026-10-15  
**Area:** `the_docket_backup.sql`, `schema.v1_backup.sql`, Git history

### User-visible symptom

A full production database dump (`the_docket_backup.sql`, 2,253 lines, committed in `7518e18`) was tracked in the repository. It contained plaintext CalDAV passwords, calendar events with Zoom/Meet meeting links and passcodes, attendee email addresses, and historical work schedule data. `schema.v1_backup.sql` was also tracked in earlier history.

### Implementation

1. **Removed from Git history**: Used `git-filter-repo` to remove both backup files from all historical commits across all branches and tags. The repository history was rewritten and force-pushed to origin.
2. **Added gitignore patterns**: Added patterns to `.gitignore` to prevent future accidental commits of database dumps: `*backup.sql`, `*.dump`, `*.pgdump`, `*.sql.bak`, `pg_*.sql`.
3. **Deleted local copies**: Removed untracked backup files from working directory.

### Acceptance criteria

- [x] `.gitignore` contains `*backup.sql`, `*.dump`, and similar patterns
- [x] `the_docket_backup.sql` and `schema.v1_backup.sql` removed from Git history
- [x] `git log --all -- the_docket_backup.sql` returns no file additions
- [x] History rewrite force-pushed to origin
- [x] Local working copies of backup files deleted

### Fixed file

- `.gitignore` (added database backup/dump patterns)
- Git history (rewritten via `git-filter-repo`, force-pushed)

### Related action items

- **Dave must rotate all CalDAV credentials** that were exposed in the original dump (at minimum the `caldav_configs` table data from commit `7518e18`)
- All other repo users/forks should be notified of the history rewrite

---

## BUG-017 — Focus timer fog overlay too bright

**Status:** ✅ Fixed  
**Reported:** 2026-09-21  
**Area:** `/focus`, `src/components/focus/FocusVisualizer.tsx`

### User-visible symptom

The fog overlay behind the Focus timer controls created a visible glow around the controls, particularly noticeable in the outer region.

### Investigation

Confirmed in the live source:

- `FocusVisualizer.tsx:1064-1089` renders a radial gradient fog overlay for certain visualization modes.
- The outer fade used 0.8 opacity at 20% radius, creating a harsh glow.
- The fog included a light-mode branch, but the app is dark-only.
- The controls semicircle itself (`TimerControls.tsx:41`) uses `bg-bg-secondary` which is correct and should remain solid.

### Implementation

Simplified and reduced the fog overlay opacity:
- Removed the light-mode branch (app is dark-only)
- Reduced outer fade from 0.8 to 0.5 opacity at 20% radius
- Center remains opaque (1.0) to obscure canvas behind controls
- Edge remains transparent (0)

The fog now provides subtle obscuring without creating a harsh glow.

### Acceptance criteria

- The fog overlay is subtle in the outer region.
- No harsh glow around the controls.
- Play/pause, skip, reset, progress ring geometry, element id, and canvas alignment remain unchanged.
- Added 3 focused component tests.
- Ran `npm test`, `npx tsc --noEmit`, and lint before deployment.

### Fixed file

- `src/components/focus/FocusVisualizer.tsx` (fog overlay opacity, removed light-mode branch)

### Related code

- `src/components/focus/TimerControls.tsx` — controls semicircle (unchanged, correctly uses solid `bg-bg-secondary`)

## BUG-024 — Recurring tasks due today don't appear in Today view

**Status:** ✅ Fixed
**Reported:** 2026-11-09 (by Dave)
**Area:** `src/components/v2/TodayView.tsx`

### User-visible symptom

A task that has both a `recurrence_rule` and a `due_date` for today does not appear in the Today view. Dave observes this with his recurring garbage/cleaning tasks — they're due today but the Today section shows fewer or no tasks than expected. The widget endpoint (`/api/widget/today`) *does* return these tasks correctly, confirming the DB query is fine and the issue is in the frontend filtering.

### Investigation (Hermes, 2026-11-09)

**Root cause: Timezone-naive string comparison in `getCalendarDateStr()`**

The TodayView (lines 98-121) filters tasks into `todayTasks` and `overdueTasks` using a local function `getCalendarDateStr()`:

```typescript
const getCalendarDateStr = (dateVal: Date | string) => {
    if (typeof dateVal === 'string') {
        return dateVal.split('T')[0];  // ← BUG: string-splits the UTC date
    }
    const d = new Date(dateVal);
    ...
};
```

When `due_date` is a JSON string from the API (e.g., `"2026-11-10T00:00:00.000Z"`), it just takes the date part before `T` — which is the **UTC** date, not the local date.

**How this manifests:**

| Local (CST) | UTC stored | API returns | `split('T')[0]` | Today view sees |
|---|---|---|---|---|
| Nov 9, 6pm CST | `2026-11-10 00:00:00 UTC` | `"2026-11-10T00:00:00.000Z"` | `"2026-11-10"` | Tomorrow — **filtered out** |
| Nov 9, noon CST | `2026-11-09 18:00:00 UTC` | `"2026-11-09T18:00:00.000Z"` | `"2026-11-09"` | Today ✓ |

Any task with a `due_date` time of 6pm CST or later (i.e., midnight UTC or later) gets shifted to the next day by the string-split. Tasks that happen to have bare date-only storage (noon CST) work fine.

**Live evidence — task 725 "Garbage & Recycling":**

```
DB:       due_date = 2026-11-09 18:00:00-06  (Nov 9, 6pm CST)
UTC:      2026-11-10 00:00:00
API JSON: "2026-11-10T00:00:00.000Z"
Frontend: getCalendarDateStr("2026-11-10T00:00:00.000Z") → "2026-11-10"
todayStr: "2026-11-09"
Match:    "2026-11-10" !== "2026-11-09" → MISSING from Today ✓
```

Same issue affects the `overdueTasks` filter on line 114 — `dueStr < todayStr` also uses the shifted date, so this task doesn't appear in Overdue either. It's completely invisible in the Today view until the UTC date passes.

**Why recurring tasks specifically?** Looking at the 6 recurring todo tasks in the DB, the garbage/cleaning tasks (ids 725, 734) have `due_date` at 18:00 CST (explicit evening time, likely from the task editor or the user setting a "when to do it" time), while date-only tasks store noon CST and are unaffected. The recurring chores tend to carry evening times, so they hit this bug disproportionately.

**Secondary concern — recurring tasks don't auto-advance `due_date`:**

Even after fixing the timezone comparison, a separate pattern exists: when a recurring task's `due_date` passes without completion, the `due_date` stays at its original value. The task only appears in Overdue, never in Today (even though the recurrence rule says it's due again). The `spawnNextRecurrence()` function (recurrence.ts:7) only runs when the current task is completed — there's no mechanism to roll the due_date forward for uncompleted recurring tasks. This is arguably by-design behavior, but exacerbates the visibility issue for recurring tasks that aren't completed on their due date.

### Fix

**Primary fix — Timezone-aware date comparison in `getCalendarDateString()`:**

Added `getCalendarDateString()` to `src/lib/dateUtils.ts`. It preserves bare calendar dates and parses timestamp values before extracting local date parts. Today, Dashboard, and Weekly Review now use this shared helper instead of string-splitting ISO timestamps:

```typescript
getCalendarDateString('2026-11-10T00:00:00.000Z');
```

This converts the UTC ISO string to a JS Date (which respects the server/browser local timezone), then extracts the local date fields. `new Date("2026-11-10T00:00:00.000Z")` in CST gives Nov 9 at 6pm → the helper returns `2026-11-09`, so the task appears in Today.

**Secondary fix (optional, design choice):**

For recurring tasks where `due_date` has passed but `recurrence_rule` is still set, `getFocusTasks()` (db.ts:234) or `spawnNextRecurrence()` could be enhanced to auto-advance the `due_date` by iterating the recurrence rule forward until the due date is >= today, rather than waiting for task completion. This would make recurring tasks show in the correct time bucket without requiring completion first. However, this changes the completion-driven semantics of recurrence — discuss with Dave before implementing.

### Affected files

- `src/lib/dateUtils.ts` (`getCalendarDateString()`)
- `src/components/v2/TodayView.tsx`, `src/lib/dashboardPlanning.ts`, and `src/lib/weeklyReview.ts` date filters
- **Not affected**: `/api/widget/today` endpoint — uses `due_date::date <= CURRENT_DATE` in SQL, which correctly respects the DB session timezone
- **Not affected**: `getFocusTasks()` in `src/lib/db.ts` — does date comparison in JS with `new Date()`, which respects local timezone

**Verification:** Added regression coverage for bare dates and UTC-midnight timestamps. The recurring task remains overdue until completion; this fix addresses the frontend visibility bug only.

**Commit:** `7e9c0db` — fix: show UTC-boundary tasks on local day

### Acceptance criteria

- [ ] Task with `due_date` at 6pm CST today shows in Today section (not shifted to tomorrow)
- [ ] Task with `due_date` at 6pm CST yesterday shows in Overdue section
- [ ] Task with `due_date` at noon CST today still shows in Today section (regression check)
- [ ] Widget endpoint `/api/widget/today` still returns correct results (not affected, but verify)
- [ ] `npm test`, `npx tsc --noEmit`, `npm run build` clean

## BUG-025 — Capture page is too slow for quick task entry

**Status:** ✅ Fixed
**Reported:** 2026-11-09 (by Dave)
**Area:** `src/components/v2/CaptureView.tsx`

### User-visible symptom

The capture page uses a multi-line textarea where Enter adds a newline. To submit you have to move your hand to click "Capture" or use `Cmd+Enter`. For quick brain-dump capture this is two actions too many — you want to type the thought and be done. The textarea also grows tall on mobile and takes up screen space.

Also: date parsing runs on every keystroke in `handleChange`, which is unnecessary and can feel laggy or produce misleading date previews while mid-word.

### Implementation

Implemented Dave's preferred multi-line capture approach:

1. **Enter submits, Shift+Enter for newlines**: Changed keyboard handler so plain Enter triggers submission (no mouse or key chord needed). Shift+Enter inserts a newline for multi-line content. Cmd/Ctrl+Enter still works as a legacy shortcut.

2. **Multi-line batch capture**: When submitting, the text is split on newlines (`/\n+/`), blank lines are filtered out, and each non-empty line becomes a separate task. This turns rapid line-by-line typing into batch task creation.

3. **Per-line date parsing**: Removed live date parsing from `handleChange`. Date parsing now happens at submit time, independently for each line. This eliminates lag during typing and prevents false positives mid-word.

4. **Improved feedback**: Success message now shows task count ("3 tasks captured" for multiple, "Captured to your Inbox" for single). Partial failures preserve the text so users can retry.

5. **Removed live date preview**: The `CaptureDatePreview` component is no longer used on the capture page since dates are parsed at submit time, not during typing.

### Affected files

- `src/components/v2/CaptureView.tsx` — updated submit handler, keyboard behavior, removed live date parsing
- `src/components/__tests__/CaptureView.test.tsx` — added 8 new tests for multi-line behavior, Enter/Shift+Enter, per-line parsing

### Acceptance criteria

- [x] Capturing a single thought requires: focus → type → Enter — no mouse or key chord
- [x] Creating several tasks is: type line → Enter → type line → Enter → type line → Enter
- [x] No date parsing runs during typing — only on submit
- [x] Captured tasks arrive in Inbox correctly with parsed dates
- [x] `npm test`, `npx tsc --noEmit`, `npm run build` clean

**Commit:** `fix: multi-line capture with Enter-to-submit`

---

## BUG-026 — Task edit modal: some updates silently fail + Complete button broken

**Status:** ✅ Fixed
**Reported:** 2026-11-18 (by Dave)
**Commit:** b86a9ea
**Area:** `src/components/TaskEditor.tsx`, `src/components/TaskEditModal.tsx`, `src/contexts/TaskEditContext.tsx`

### User-visible symptoms

1. **Complete button does not mark the task as done** — clicking the blue "Complete" button in the task editor footer has no visible effect. The modal closes, but on refresh the task is still in its previous state.

2. **Some changes do not persist when "Update" is pressed** — editing certain fields (commitment level, next action, etc.) and clicking the "Update" button results in the modal closing, but the changes don't stick when the page is re-opened or refreshed.

### Investigation (Hermes, 2026-11-18)

**Issue 1 — Complete button timing:**

The Complete button handler (`TaskEditor.tsx:421-434`) works in two steps:

```typescript
setStatus(isDone ? 'todo' : 'done');
setTimeout(handleSave, 100);
```

It sets status, waits 100ms for React state to settle, then runs `handleSave`. The problem is that `handleSave` calls `onSave(updates)` which goes through `TaskEditModal.tsx:21-24`:

```typescript
onSave={(updates: any) => {
  onSave(updates);  // calls TaskEditContext's async handleSave
  onClose();        // closes modal IMMEDIATELY — not awaited
}}
```

`onClose()` fires right after `onSave()` is called — it never awaits the API response. The modal closes before the PUT request completes. If the API call fails (500, validation error, network blip), the error is caught by TaskEditor's `catch` block and shows an `alert()`, but the modal is already gone — the user never sees it. The task silently remains unchanged.

Additionally, if the `setTimeout(handleSave, 100)` race is lost (user interaction during the 100ms window, or React render timing), `handleSave` may run with stale state or fail to fire at all.

**Issue 2 — All fields always sent, including potentially bad date values:**

`handleSave` (`TaskEditor.tsx:81-93`) builds a complete `updates` object with every field on every save:

```typescript
const startTime = dueDate ? new Date(`${dueDate}T${dueTime || '00:00'}:00`) : null;
const updates: any = {
  content: content.trim(),
  due_date: startTime,
  end_time: ...,
  recurrence_rule: recurrenceRule || null,
  status,
  next_action: nextAction.trim() || null,
  commitment_level: commitmentLevel,
  waiting_on: status === 'waiting' ? (waitingOn.trim() || null) : null,
  follow_up_date: status === 'waiting' ? parsedFollowUp : null,
};
```

Since there's no dirty-field tracking, editing one field (e.g., commitment_level) sends every field to the API. This means:

- **`due_date` / `end_time` can be accidentally nulled**: if `dueDate` is `''` (empty string from the date input), `startTime = new Date('T00:00:00')` produces an Invalid Date, which JSON-serializes as `null`. The API handler (`[id].ts:55`) treats `due_date: null` as an intentional clear — it nulls the DB column. Same risk applies to `end_time`, `follow_up_date`, and `waiting_on`.

- **`recurrence_rule` force-sent on every save**: if the recurrence picker was never touched, `recurrenceRule` is the value from the useEffect init (line 35: `task?.recurrence_rule`). So `recurrence_rule` is sent every time, even if unchanged. Harmless for most cases, but if RecurrenceRule type shape doesn't match exactly what the DB expects, it could cause validation failures.

- **`waiting_on` / `follow_up_date` cleared on non-waiting saves**: when status is not 'waiting', these are sent as `null` even if the task previously had values. The API handler (`[id].ts:47-53`) does clear `waiting_on`/`waiting_since`/`follow_up_date` when status changes away from waiting, but here it's happening even on unrelated saves.

### Diagnosis summary

| Issue | Root cause | 
|-------|------------|
| Complete button has no effect | `onClose()` fires before API response; error alert is invisible behind closed modal |
| Some edits don't persist | Saving all fields every update risks accidentally clearing untouched fields (especially `due_date` → `null`) |

### Impact

- **Medium** — changes appear to succeed (modal closes normally) but are silently discarded or corrupted
- Affects both the Toggle Complete and the Update button paths

### Next steps

1. Add dirty-field tracking so only changed fields are sent in the PUT payload
2. Fix `onClose()` in TaskEditModal to only fire after the API call completes (or at minimum, catch errors before closing)
3. Fix `dueDate` handling to send `undefined` (not `null`) when the date field wasn't touched
4. Fix Complete button to use `handleSave` directly rather than `setTimeout` workaround

---

## BUG-027 — Login page and delete confirmation constrained to sidebar

**Status:** ✅ Fixed
**Reported:** 2026-11-18 (by Dave)
**Commit:** pending
**Area:** `src/components/ProvidersWrapper.tsx`, `src/components/modals/ConfirmationModal.tsx`

### User-visible symptoms

1. **Login page appears inside the sidebar layout** — instead of a full-screen centered login form, the page renders with the sidebar visible next to the login form, making it look cramped and misplaced.

2. **Delete page confirmation dialog stays within the sidebar** — clicking the trash icon on a page in the sidebar opens a confirmation modal that appears constrained to the sidebar width (~224px) instead of centered over the full page.

### Investigation (Hermes, 2026-11-18)

**Issue 1 — Login page bypass may not cover all cases:**

`ProvidersWrapper.tsx:19` correctly detects `/login` and skips `LayoutWrapper` entirely:

```typescript
if (pathname === '/login') {
  return (
    <ThemeProvider ...>
      {children}
    </ThemeProvider>
  );
}
```

`usePathname()` returns the path without query strings, so `?redirect=...` doesn't affect the match. However:

- Strict equality (`===`) means `/Login`, `/login/`, or any URL-normalization variant would NOT be caught, causing the login page to render inside `LayoutWrapper` with the sidebar present.
- The body element (`layout.tsx:63`) uses `flex h-screen` — when the login form renders as the only child of a flex container, `min-h-screen` on the login form should fill the viewport, but this may produce different results across viewport sizes and orientations.

**Issue 2 — CSS containing block from sidebar `transform`:**

The sidebar container in `LayoutWrapper.tsx:78-87` uses:

```html
className={`fixed inset-y-0 left-0 z-50 transform transition-transform ... md:relative md:translate-x-0 ...`}
```

The `md:translate-x-0` Tailwind class applies `transform: translateX(0)` at desktop breakpoints. In CSS, **any non-none `transform` value on an ancestor creates a new containing block for all `position: fixed` descendants** (per CSS Transforms spec).

`ConfirmationModal` is rendered as a child of `Sidebar` (`Sidebar.tsx:478-485`), which is inside this container. Its `fixed inset-0` positioning is therefore relative to the sidebar container (~224px wide), not the viewport.

**On desktop:** the sidebar is a thin strip on the left → modal appears as a tiny, clipped overlay inside the sidebar.
**On mobile:** the sidebar animates in as a full-screen overlay → modal appears full-screen (masking the issue).

### Root cause summary

| Issue | Root cause | 
|-------|------------|
| Login in sidebar | Strict pathname check or edge cases where login renders inside app shell |
| Delete dialog constrained | `ConfirmationModal` nested inside a container with `transform: translateX(0)`, which changes the positioning context for `fixed` children |

### Impact

- **Medium** — login page looks broken on first visit; delete confirmation is nearly unusable on desktop (users may click outside the modal accidentally, triggering accidental deletes or dismissing without noticing)
- Affects all desktop users of the sidebar delete flow

### Next steps

1. Move `ConfirmationModal` out of `Sidebar.tsx` and into `LayoutWrapper.tsx` so it's rendered at the app-shell level, outside any `transform` container
2. Alternatively, remove `transform` classes from the sidebar container and use `translate` via `style` or a non-transform approach
3. For the login page, use a more robust path check (`pathname.startsWith('/login')` or a middleware-level redirect) and verify no session-expiry edge case bypasses the standalone path

### Implementation (Daedalus, 2026-12-07)

Two focused changes, no API/middleware/auth changes:

1. **Login route normalization** (`ProvidersWrapper.tsx`): The pathname is now normalized by stripping trailing slashes (`pathname.replace(/\/+$/, '') || '/'`) before comparing to `/login`. This catches `/login/` variants that previously fell through the strict-equality check. `usePathname()` already strips query strings, so `/login?redirect=...` continues to work.

2. **ConfirmationModal portal** (`ConfirmationModal.tsx`): The modal is now rendered through `createPortal(..., document.body)`, so it is no longer a DOM child of the sidebar container. This breaks out of the CSS containing block created by the sidebar's `transform: translateX(0)` class, restoring true-viewport `fixed` positioning. A client-mount guard avoids SSR/hydration mismatches. The existing Escape, backdrop-click, and confirm/cancel behavior is unchanged. This fix applies to every use of `ConfirmationModal` across the app, not just the sidebar delete flow.

**Affected files:**
- `src/components/ProvidersWrapper.tsx` — login route normalization
- `src/components/modals/ConfirmationModal.tsx` — portal to document.body
- `src/__tests__/bugfix-027.test.tsx` — 8 new regression tests

**Commit:** Pending


---

## BUG-028 — Sidebar folders render flat: nested folders not shown

**Status:** ✅ Fixed
**Severity:** Medium
**Reported:** 2026-12-07 (via Hermes, from Dave: nested folders seem to have broken)
**Fixed:** 2026-12-07
**Area:** `src/pages/api/v2/folders.ts`, `src/lib/db.ts` (`getFolders`), `src/components/FolderTree.tsx`
**Commit:** `1be42f5`

### User-visible symptoms

Folders that are nested in the database appear as top-level items in the sidebar Files tree. Parent/child structure is not shown, so nesting looks lost.

### Investigation (Hermes, 2026-12-07, live)

- `folders` table has `parent_id` and the FK is intact. Seven rows have a parent set (for example Data Dashboard → Work, Hermes → Self-hosted Server, edIT and Games → Projects). The data is not lost.
- `GET /api/v2/folders` returns `getFolders()` raw rows (`SELECT * FROM folders`). Keys are `id`, `name`, `parent_id`, `created_at`. No `parentId` key is sent.
- `FolderTree.tsx` builds the tree from `parentId` (camelCase): `buildFolderTree` (~line 586), the child filter (~line 66, ~line 381), and the reparent handler (~line 717). Because `parentId` is always undefined, every folder is treated as a root and the tree renders flat.
- POST `/api/v2/folders` and PATCH `/api/v2/folders/[id]` already accept `parentId` and write `parent_id` correctly. Only the read path is broken, so this is a display bug, not a data-loss bug.
- Likely introduced with the Files-section unification (commit `9c15eeb`), but the exact introducing commit is not yet traced.

### Proposed fix

1. Map each row in the GET handler (or in `getFolders`) to the `Folder` shape: `parentId: row.parent_id` alongside `id` and `name`. Keep `parent_id` if anything else still reads it.
2. Normalize id types. `Folder` in `src/types/index.ts` declares `id: string` and `parentId?: string`, but the DB returns numbers. Some comparisons use strict `===` (~line 381) and some use `String(...)` (~line 66). Compare consistently, either by stringifying both sides or by mapping both to strings.
3. Add a regression test that GET `/api/v2/folders` returns `parentId` for a nested folder, and that `buildFolderTree` produces children for it.

### Verification

- Live: the Files tree shows Data Dashboard under Work, Hermes under Self-hosted Server, and edIT and Games under Projects.
- Create a subfolder from the UI, reload, and confirm it stays nested.
- Move a folder under another via the reparent handler, reload, and confirm.

### Impact

Blocks the folder reorganization (the planned nesting for Work, Home, Self-hosted, Career and Writing, and Projects). Until this is fixed, the sidebar can't show the structure we're building.

**Commit:** Pending
