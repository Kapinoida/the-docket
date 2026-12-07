# Docket Roadmap

A living plan for the Docket app. Items are ordered by priority within each time horizon.  
Statuses: `🔴 Not Started` | `🟡 In Progress` | `🟢 Complete` | `⛔ Blocked`

---

## ✅ Recently Completed

- [x] **Fix task edit modal reliability (BUG-026)** 🟢
  Fixed critical reliability issues in task editing. Complete button now works reliably without setTimeout race condition. Modal only closes after save completes successfully, preventing silent failures. Added dirty-field tracking to only send changed fields in PUT requests, preventing accidental nulling of untouched date fields. Date serialization is now safe - invalid dates never sent. Added 12 comprehensive regression tests.
  *Completed: 2026-01-20*

- [x] **Fix slow capture page entry (BUG-025)** 🟢
  Refactored `/capture` to make quick task entry faster. Enter now submits (Shift+Enter for newlines). Multi-line input creates multiple tasks (one per non-empty line) with independent date parsing per line. Removed live date parsing during typing to eliminate lag and false positives. Added 8 new tests for multi-line behavior and keyboard shortcuts.
  *Completed: 2026-11-17*

- [x] **Fix recurring tasks missing from Today view (BUG-024)** 🟢
  Replaced timezone-naive ISO string splitting with shared local-calendar-date handling. Tasks stored at UTC midnight now appear on the correct local day in Today, Dashboard, and Weekly Review; bare date values remain unchanged. Added regression coverage for bare dates and UTC-midnight timestamps.
  *Completed: 2026-11-10*

- [x] **Unified capture service (Phase 1)** 🟢
  Created `src/lib/taskCapture.ts` with a unified `createTaskFromCapture()` service. Refactored three capture surfaces (mobile `/capture`, Sidebar Quick Add, calendar task panel) to use the shared service. Handles natural-language date parsing, API submission, error handling, and `taskCreated` event dispatch. Fixed edge case where `null` dueDate was being re-parsed. All 601 tests pass. No schema changes.
  *Completed: 2026-11-09*

- [x] **Natural-language dates in quick capture** 🟢
  Quick Add, mobile `/capture`, and the calendar task panel now recognize phrases such as `tomorrow`, `next Friday`, `in 3 days`, and times such as `at 3pm`. A visible due-date preview can be edited or removed before submission, while the original task wording remains unchanged. No schema changes were needed.
  *Completed: 2026-11-09*

- [x] **Fix service worker Response conversion error (BUG-023)** 🟢
  Fixed the browser console error `TypeError: Failed to convert value to 'Response'`. The service worker handed `event.respondWith()` an `undefined` whenever a network request failed on a route that was not in the cache, because `caches.match()` resolves to `undefined` on a miss. Every branch of the fetch handler now resolves to a real `Response`: network-first routes (`/capture`, `/page/{id}`) and the stale-while-revalidate app-shell branch fall back to a cached copy when there is one, and otherwise to a minimal plain-text `503` offline response — deliberately non-2xx so an offline failure is never mistaken for a rendered app page that could mask auth failures. A `cacheMatch()` helper guarantees the cache lookup can neither reject nor yield a non-Response value. The cache version was bumped `docket-v5` → `docket-v6` so clients install the corrected worker. Caching semantics, API/asset passthrough, authentication, and push notification handling are unchanged. 8 new regression tests (594 total).
  *Completed: 2026-10-19*

- [x] **Mobile capture page (`/capture`)** 🟢
  Added a low-friction mobile capture surface at `/capture`, intended to be opened from an AIO Launcher shortcut (`https://docket.dcplaskett.com/capture`). The route renders inside the normal app shell and requires the existing session authentication (an unauthenticated request redirects to `/login`). One prominent autofocused textarea, one primary `Capture` action, no page/due date/priority/effort/project fields. Submitting creates a plain Inbox task through the existing authenticated `POST /api/v2/tasks` route, then dispatches the `taskCreated` event so other views refresh. Success clears and refocuses the field with a confirmation; failure preserves the text with an actionable error; empty input is rejected without an API call. The field is a plain textarea so Android keyboard dictation works, and the page links to `/inbox` for later processing. A `Capture` sidebar entry makes the route reachable in-app, and the service worker always fetches `/capture` fresh so a cold launcher open never serves stale HTML. 18 new tests.
  *Completed: 2026-10-19*

- [x] **Repair push notification delivery (BUG-022)** 🟢
  Fixed the Android push reminder pipeline. `/api/push/send` now accepts a dedicated server-to-server trigger credential (`PUSH_TRIGGER_TOKEN` in the `X-Push-Trigger-Token` header) alongside normal session auth — the route is no longer a 401 dead end for the Hermes cron job, and it is still never unauthenticated. The Edge middleware passes the trigger through only when the credential is valid. Push accounting now records a notification only when at least one subscription delivery succeeds (previously a task was marked notified even when every push failed), expired 404/410 subscriptions are still pruned, and failures are reported as counts per status code without logging endpoints or keys. Added a session-authenticated `POST /api/push/test-notification` endpoint with a "Send test notification" button in Settings. 47 new tests (trigger helpers, route auth/accounting, middleware bypass, component).
  *Completed: 2026-10-19*

- [x] **Retire Radio and Recordings surfaces** 🟢
  Removed `/radio` and `/recordings` product surfaces from the Docket UI. Deleted radio page, recordings dashboard, all related components, API routes, types, and database helpers. Removed AzuraCast integration (azuracast.ts, radioStations.ts, useNowPlaying hook) and stream playback logic from sound system. Retained procedural ambience (brown-noise, rain, snow, orbit) and pentatonic music generator in sound player. Kept `recording_schedules` database table intact for Sportarr sync pipeline. Updated AGENTS.md with retirement note. Sound player UI now shows "Sound" instead of "Radio" with only ambience and pentatonic music options.
  *Completed: 2026-10-19*

- [x] **Inline page links with autocomplete + backlinks panel** 🟢
  Added `[[` autocomplete for inline page links and a "Linked from" backlinks panel on page views. Created `PageLinkList.tsx` autocomplete dropdown (shows matching pages + "Create new page" option). Rewrote `PageLinkExtension.tsx` to use TipTap `Suggestion` plugin (replaces old `[[text]]` input rule — now triggers a popup as you type). Added lightweight page search endpoint (`GET /api/v2/pages?search=...`) for autocomplete. Added backlinks query (`GET /api/v2/pages?id=X&backlinks=true`) that finds pages whose content contains a `v2PageLink` pointing to the target page. Page view fetches backlinks on load and displays them in a subtle panel above the editor.
  *Completed: 2026-10-19*

- [x] **Ebook sync: Calibre-Web + KOReader** 🟢
  Recreated ebook synchronization system lost in BUG-019 git history rewrite. Implemented KOReader partial MD5 checksum algorithm (`src/media/lib/koreader.ts`) that samples 1024 bytes at exponentially spaced positions for matching reading progress to Calibre books. Created POST `/api/v2/media/sync/calibre-web` endpoint with full payload validation, transaction-based sync logic that preserves manual status/progress overrides, and proper progress mapping (0→owned, 0<x<1→in_progress, 1→completed). Added GET `/api/v2/media/covers/calibre-web/[id]` cover proxy with path traversal protection and JPG/PNG fallback. Migration 013 changes `series_position` from INTEGER to REAL to support fractional Calibre series indexes. UI updated with Ebooks sync button (green #059669). 17 new tests (9 KOReader checksum, 8 database sync). All 623 tests pass. TypeScript clean.
  *Completed: 2026-10-15*

- [x] **Integration tests for critical flows** 🟢
  Added comprehensive integration test suite covering 40 tests across 3 critical user flows: Task CRUD → sync integration (10 tests verifying create/update/delete mutations dispatch correct custom events), Calendar drag-and-drop integration (12 tests covering task movement, duration preservation, cross-day moves, unscheduling, 15-minute snap validation), and Folder export ZIP integrity (18 tests validating export API, filename sanitization, markdown conversion, ZIP structure, empty/large folder handling). All tests use proper fetch mocking with headers support and focus on real mutation paths rather than isolated helpers.
  *Completed: 2026-10-15*

- [x] **Fix media tracker migration: missing source links and TV completion bug** 🟢
  Fixed three critical bugs in media tracker migration. Added 59 missing Audiobookshelf source links (UI now shows 937 items, matching standalone). Fixed Sonarr sync treating hasFile as watched state (removed logic setting watched_at from hasFile). Cleared 1996 incorrectly set episode watched_at values. Reset database sequences to prevent sync conflicts. TV shows now correctly show as "owned" until watched via Plex.
  *Completed: 2026-10-01*

- [x] **Fix BUG-017: Focus timer fog overlay too bright** 🟢
  Simplified fog overlay in Focus visualizer canvas. Removed light-mode branch (app is dark-only). Reduced outer fade opacity from 0.8 to 0.5 for more subtle glow around timer controls. 3 new tests.
  *Completed: 2026-09-21*

- [x] **Dashboard overhaul round 2** 🟢
  Removed Recent Notes section per Dave's request. Added loading skeleton for initial load state. Added "Updating..." indicator for background sync. Made overdue task previews and Today commitment rows clickable to open task editor. Added Quick Actions section with Process Inbox, Today, Weekly Review, and All Tasks buttons. Improved accessibility with aria-labels and focus-visible rings on all interactive elements. 6 new tests (435 total).
  *Completed: 2026-09-08*

- [x] **Weekly Review polish: BUG-016, actionable loose ends, actionable stale items** 🟢
  Fixed BUG-016 (Next 14 days had no dates, no sort, no labels). Added `getLookaheadItems()` and `groupLookaheadByDay()` pure helpers in `weeklyReview.ts` that merge events and tasks into one chronologically-sorted list, grouped by day with labels (Today / Tomorrow / weekday dates). Replaced passive loose-end text previews with per-item actionable rows (clarify, schedule, mark waiting, move to page, delete) across all four buckets (inbox, undated, no page context, no next action). Added inline actions to stale items (schedule, mark waiting, keep active, delete) with session-local dismissal. Added MoveToPageModal integration. 7 new component tests + 10 new unit tests (429 total).
  *Completed: 2026-09-08*

- [x] **Decision Records Follow-up: Conversion, Criteria Tasks, and Bug Fixes** 🟢
  Fixed three critical bugs: daily journal persistence for decision nodes, per-field debounce to prevent edit conflicts, and timezone-safe date parsing. Added structured criteria with stable IDs and task linkage (DecisionCriterion[] with id, text, task_id). Added convertToDecision command to convert notes into decisions. Added Decision option to BlockTypePopover and GlobalDragHandle. Created POST /api/v2/decisions/create-task endpoint for transactional task creation from criteria. Added "Create Task" action to unresolved criteria in DecisionBlock. Weekly Review now shows unresolved criteria count. 13 new tests (413 total).
  *Completed: 2026-09-04*

- [x] **Decision Records** 🟢
  Added structured decision records as a new TipTap block node, accessible via `/decision` slash command in both page editor and daily journal. Created `DecisionExtension.tsx` (TipTap block node with structured attributes: id, title, status, context, options, criteria, choice, reasoning, revisit_date, outcome, timestamps) and `DecisionBlock.tsx` (React node view with editable fields, status toggle, collapsible UI, revisit date display with overdue/today highlighting). Created `decisionPlanning.ts` with pure extraction functions that recursively walk TipTap JSON to find decision nodes, plus filtering helpers. Added `GET /api/v2/decisions` endpoint that queries all pages, extracts decisions, and returns them sorted/filtered. Weekly Review now shows a "Decision records" section displaying recent decisions with status badges, choice summaries, revisit dates, and overdue/today highlighting. 42 new tests (28 decisionPlanning + 7 API + 13 component).
  *Completed: 2026-09-04*

- [x] **Waiting and Someday task states** 🟢
  Added `waiting` and `someday` status values to tasks. Migration `010_task_waiting_someday.sql` adds `waiting_on`, `waiting_since`, and `follow_up_date` columns. TaskEditor now has a segmented status control (Active / Waiting / Someday / Done) with waiting metadata inputs (waiting on, follow-up date). `someday` tasks are excluded from all active views: Today, Overdue, Inbox, Calendar, Focus, Dashboard, and Weekly Review. All Tasks view has new filter tabs for Waiting and Someday. Weekly Review shows "Waiting for" section (with waiting_on, age, follow-up date) and "Someday" section. API routes accept and validate new fields; auto-set `waiting_since` on transition to waiting; clear waiting metadata on transition away. 11 new tests.
  *Completed: 2026-09-01*

- [x] **Weekly Review screen** 🟢
  Implemented a structured weekly review ritual at `/review`. Five sections: Loose ends (inbox, undated, no context, no next action), Stale items (14+ day threshold with age display), Overdue decisions (keep active/reschedule/clarify/delete actions with session-local dismissal), Next 14 days calendar look-ahead, and Review closeout (three outcome inputs saved to journal). Created `src/lib/weeklyReview.ts` with pure selector functions, `ReviewSection` reusable wrapper, `OverdueReviewItem` with action buttons. Added `POST /api/v2/weekly-review` endpoint for safe journal append. Review added to desktop sidebar and mobile bottom tab bar (replacing Recordings, which remains in sidebar). 45 new tests (18 pure function + 18 component + 6 API).
  *Completed: 2026-09-01*

- [x] **Dashboard redesign / makeover** 🟢
  Replaced passive stat cards with action-oriented decision cards. Dashboard now uses `useSync()` instead of duplicate task fetching. Four action cards: "Needs attention" (overdue tasks with previews), "Needs processing" (inbox items), "Needs planning" (undated active tasks), "Today" (tasks + events with commitment breakdown). Added "Today's commitments" section showing Must/Should/Could breakdown with next_action hints. Greeting header with date. Created `DashboardActionCard` reusable component and `src/lib/dashboardPlanning.ts` with pure selector functions (29 new tests). Updated `RecentNotes` to use `apiFetch()`. Removed passive "Total Notes" and "Active Tasks" counters.
  *Completed: 2026-09-01*

- [x] **Today Commitment View (Must/Should/Could)** 🟢
  Implemented commitment-level system for deliberate daily planning. Added `commitment_level` field (nullable VARCHAR(10): 'must', 'should', 'could') to tasks via migration `009_task_commitment_level.sql`. Updated types/DB/API/recurrence. Created `todayPlanning.ts` with pure grouping/sorting functions. TaskEditor has Must/Should/Could segmented control. TaskItem has optional `showCommitment` prop with flag badge and dropdown menu. TodayView now displays tasks in four commitment sections (Must, Should, Could, Unassigned) with colored headers and backgrounds, sorted by due time then creation date. 28 new tests.
  *Completed: 2026-08-31*

- [x] **Optional next_action field** 🟢
  Added `next_action` (nullable TEXT) to tasks for planning context. Migration `008_task_next_action.sql`, updated types/DB/API/recurrence. TaskEditor has a "Next action" input. TaskItem and EditorTaskItem show it as a secondary muted line. Inbox processing mode displays it to aid decisions. Recurrence copies it to spawned instances. Blank values normalize to NULL. 10 new tests.
  *Completed: 2026-08-31*

- [x] **Inbox processing mode** 🟢
  Added a focused processing workflow to Inbox. "Process" button enters one-task-at-a-time mode with progress tracking ("Needs a decision · 1 of 3"). Six actions: Keep Active (advance without changes), Skip (advance), Schedule (date picker), Move (page selector), Clarify (task editor), Delete (remove task). Each action advances to the next task on success. Session-local queue tracks processed IDs so Do/Skip work without database changes. Keyboard shortcuts (J/K navigate, Enter clarify, D schedule, M move, X delete, Esc exit) with guards for editable elements. Hardened MoveToPageModal with apiFetch. 13 new tests.
  *Completed: 2026-08-27*

- [x] **Calendar Day View UX overhaul** 🟢
  Seven interconnected day view improvements now complete. (a) Full-screen scrollable day container — DayView now scrolls internally (`max-h: calc(100vh - 200/220px)`) instead of pushing whole-page scroll; sidebar scrolls independently. (b) Truncate off-hours — defaults to 6 AM–10 PM with a "24 hours" toggle pill (shows "{n} hidden" badge when clipping items); added `gridYToMinutes`/`minutesToGridY` helpers and fixed click/drop/touch math + current-time indicator to account for non-zero `HOUR_START`. (c) All-day section polish — dedicated "All-day" panel with section label, unified event/task pill cards, and "+N more" collapse/expand. (d) Time-blocking — tasks now carry an optional `end_time` (same-day absolute timestamp) so a task occupies a real time block; DayView renders the duration, drag-drop preserves it, the datepicker has a None/30m/1h/2h/Custom duration picker, and recurrence carries the duration forward. (e) Default to today — calendar always opens to `new Date()`; removed `cal_current_date` localStorage read + persistence. (f) Drag visualization — live 15-min snap ghost (dashed indigo line + time label) renders during `onDragOver` and touch-move; clears on drop/end/leave. (g) Drag to unschedule — floating "Drop here to remove date" zone (fixed bottom-center, `z-50`) on both mobile + desktop that PATCHes `due_date: null` + `end_time: null`; the desktop `UnscheduledTaskPanel` sidebar also accepts drops with a red ring hover state.
  *Completed: 2026-07-22 (Phase 1, items a,b,c,e,f,g) — 2026-08-10 (item d, time-blocking)*

- [x] **Page editor overhaul** 🟢
  Four-area editor polish: (A) Toolbar — visual grouping with separators, inline URL input replacing `window.prompt()`, deduplicated Markdown export, mobile popup repositioned, table controls fade transition. (B) Drag handle & block type switcher — scroll listener to hide on scroll, clears position on drag end, multi-fallback `posAtCoords` projection, aria accessibility attributes, `BlockTypePopover` now portals to `document.body` with viewport boundary detection + active state indicator + Escape dismissal, fixed subpage conversion bug. (C) Padding & spacing — reduced `pb-[80vh]`→`pb-[40vh]`, removed redundant wrapper padding, added focus-visible ring, fixed mobile-invisible date button, fixed edit button background clash. (D) Slash command — renamed `SlashCommand.ts`→`.tsx` with JSX, added groupings/descriptions/types, replaced image URL prompt with file picker upload, `allowSpaces: true`, fixed Toggle Block icon, added keyboard shortcut hints.
  *Completed: 2026-07-20*

- [x] **Persistent ambient audio across pages + floating sound indicator** 🟢
  Moved audio management from the Focus page into a global `SoundContext` provider at the root layout level. Sounds now play immediately on selection (no timer needed) and persist across SPA page navigation — the provider never unmounts. Added a `FloatingSoundIndicator` component (fixed bottom-left, `z-50`) that appears on all pages when audio is active, showing current ambience + music label with a full dropdown popover for quick controls and an X button to stop all. Fixed a bug where ambience persisted but music stopped on navigation (ambience had no cleanup effect, music did). `SoundContext` reads/restores saved selections from localStorage on mount but does not auto-play; cleanup is handled via `beforeunload` (tab close) only.
  *Completed: 2026-07-13*

- [x] **Focus page AzuraCast integration + sound system rework** 🟢
  Replaced binary ambience/music toggles with a `SoundDropdown` popover containing two sections — Ambience (Brown Noise, Rain, Snow, Orbit, Off) and Music (Pentatonic, Runtime Loop, Warm Boot, Off). Added `startStream(url)` / `stopStream()` to `useAmbience` for AzuraCast radio streaming via `<audio>` + Web Audio API `MediaElementSource`. Decoupled ambience from visualization mode — ambience is now an independent selector. Migrated `useFocusPreferences` from booleans (`isAmbienceEnabled`/`isMusicEnabled`) to string selectors (`ambienceMode`/`musicSource`) with backward-compatible localStorage migration. AzuraCast streams at `https://radio.dcplaskett.com/listen/{station}/radio.mp3` (192kbps MP3, discovered via `/api/stations`). 6 new tests added (137 total).
  *Completed: 2026-07-13*

- [x] **Fix BUG-015: flaky task timing + disable CalDAV task sync** 🟢
  Fixed `normalizeDateToNoon` and `parseLocalDateNode` in `dateUtils.ts` — they were normalizing ALL midnight-UTC values (including ISO timestamps with explicit times from the DB/calendar events) to local noon, clobbering intentional times that landed at 00:00 UTC (e.g., 7 PM CT = next-day 00:00 UTC → shifted 7 hours). Added a guard: strings containing `T` are preserved as-is; only bare date strings (`"2026-05-18"`) are noon-normalized. Disabled CalDAV **task** sync in `caldav.ts` (now returns empty `SyncResult`); event sync is retained. No-op'd `createTombstone` in `db.ts` and removed the `task_sync_meta` insert in `recurrence.ts`. DB tables left in place — no migration needed, no data loss. Tasks are now local-only.
  *Completed: 2026-07-09*

- [x] **Fix orphaned v2Task nodes after task deletion (BUG-010)** 🟢  
  Three-part fix: (1) Page deletion now calls `deleteTask()` per orphaned task instead of raw `DELETE FROM tasks`, ensuring CalDAV tombstones + v2Task node cleanup on other pages + `task_sync_meta` cleanup. (2) Removed 500ms debounce from the editor's v2Task creation effect so backing tasks are created immediately when content is typed — eliminates the race with page auto-save that left `taskId: null` ghost checkboxes. (3) PUT handler strips dead v2Task nodes (`taskId: null`, no text content) before persisting. Added `005_clean_orphaned_v2task_nodes.sql` migration to strip existing dead nodes from all pages.
  *Completed: 2026-06-30*

- [x] **Fix DatePickerPopover overflow on mobile + dynamic positioning (BUG-009 + BUG-011)** 🟢  
  Added `max-h-[85vh] overflow-y-auto` so the popover scrolls internally instead of overflowing the viewport. On mobile (`< 768px`), the popover renders as a centered overlay with a click-to-close backdrop. Replaced the hardcoded `380px` flip threshold with dynamic `ResizeObserver`-based height measurement, so the popover flips above/below based on its actual height (including when the recurrence editor expands).  
  *Completed: 2026-06-29*

- [x] **Fix useCalendarEvents re-fetch loop** 🟢  
  Wrapped `getDateRange()` in `useMemo` so `start`/`end` are stable references; changed `useCallback` deps from `.toISOString()` strings to `[start, end]` references. Polling interval no longer tears down/recreates unnecessarily.  
  *Completed: 2026-06-22*

- [x] **JWT secret hardening** 🟢  
  Removed hardcoded `|| 'docket-dev-secret-change-in-production'` fallback from `middleware.ts`, `login/route.ts`, and `me/route.ts`. All three now throw at module init if `JWT_SECRET` env var is missing. Added `JWT_SECRET: ${JWT_SECRET}` to `docker-compose.yml` environment block (interpolated from `.env` file).  
  *Completed: 2026-06-22*

- [x] **Database migrations framework** 🟢  
  Adopted `node-pg-migrate` for dev/CI and a lightweight `scripts/run-migrations.js` runner for production (no devDeps in standalone image). Created `001_baseline.sql` (idempotent full schema), `002_caldav_name_default.sql` (data backfill), `003_notes_to_pages.sql` (conditional legacy data migration). Migrations tracked in `pgmigrations` table. Converted and deleted 6 legacy ad-hoc migration scripts. Updated `update.sh` and `Dockerfile`.  
  *Completed: 2026-06-22*

- [x] **Cross-view task sync & UI bug fixes** 🟢  
  Fixed perpetual loading in TodayView/page\[id\], connected views with custom events for instant sync, fixed CalendarView mobile DayDetailPanel, extended DayView overlap to timed tasks, fixed event color opacity, extracted layout constants.  
  *Completed: 2026-06-15*

- [x] **Recurrence engine bug fixes & test coverage** 🟢  
  Fixed weekly `daysOfWeek` calculation (was ignored), added duplicate-spawn protection, removed unused `RecurrenceRule` fields, extracted pure functions to `recurrenceCalc.ts`, added 35 unit tests.  
  *Completed: 2026-06-15*

- [x] **RRULE sync for CalDAV VTODOs** 🟢  
  Added bidirectional RRULE ↔ RecurrenceRule conversion. `parseVTodo` now extracts RRULE, `createVTodoString` now emits RRULE, sync paths persist `recurrence_rule` to DB. Added 25 tests.  
  *Completed: 2026-06-15*

- [x] **Task widget API endpoint** 🟢  
  Added `/api/widget/today` returning today's tasks in a lightweight JSON format for AIO Launcher widget integration. Added route to public middleware whitelist.  
  *Completed: 2026-06-12*

- [x] **Calendar shared module extraction** 🟢  
  Created `src/lib/calendar.ts` (shared types + utils), `EventCard`, `CalendarTaskCard`, `CalendarTaskBlock` components, `useCalendarEvents` and `useCalendarSources` hooks. Refactored CalendarView, WeeklyCalendar, TodayView to use shared modules.  
  *Completed: 2026-06-11*

- [x] **Interactive task blocks in DayView** 🟢  
  CalendarTaskBlock with checkbox toggle, status colors (todo=purple, in_progress=amber, done=green), drag-to-move, hover states.  
  *Completed: 2026-06-11*

- [x] **Click-to-create tasks on DayView time grid** 🟢  
  Click empty time slot → inline input appears at that position. Enter creates task with due time, Escape dismisses.  
  *Completed: 2026-06-11*

- [x] **CalendarTaskSidebar enhancement** 🟢  
  Added task completion toggles, quick-add input with date selector (today/tomorrow/no date), due date badges, TaskEditModal integration, sorted task list (overdue → today → tomorrow → upcoming → no date), completed tasks section.  
  *Completed: 2026-06-11*

- [x] **Merge CalendarTaskSidebar into UnscheduledTaskPanel** 🟢  
  Replaced standalone `CalendarTaskSidebar` with an integrated panel inside `UnscheduledTaskPanel`. Unified sidebar calendar interaction under one component tree. Deleted 283 lines of standalone sidebar code.  
  *Completed: 2026-06-11*

- [x] **Wire TaskEditModal to all calendar task clicks** 🟢  
  `CalendarView` and `WeeklyCalendar` now pass `openTaskEdit()` to `CalendarTaskCard` and `CalendarTaskBlock` `onClick` props. Clicking a task in week, month, or mobile views opens the edit modal.  
  *Completed: 2026-06-11*

---

## 🏗️ Immediate (Next 1–2 weeks)

### Media Tracking
- [x] **Ebook sync: Calibre-Web + KOReader** 🟢
  *Sync ebook library from Calibre-Web and reading progress from KOReader using KOReader-compatible partial MD5 checksums. Architecture: Hermes-side worker reads Calibre metadata.db, calculates checksums for ebook files, reads KOReader sync database, matches progress via checksums, POSTs normalized data to /api/v2/media/sync/calibre-web. Core implementation was completed but code was lost during BUG-019 git history rewrite — needs to be recreated from DEVLOG.md (2026-10-05 entry) documentation.*
  **Status:** 🟢 Complete
  **Reported:** 2026-10-05 (via Hermes, from Dave)
  *Completed: 2026-10-15*
  **Note:** The `ebook` media_type already exists in the schema (migration 012). Database supports it.

### Radio & Audio
- [x] **Radio mini-player in the app shell + Now Playing** 🟢
  *Dave: "Expand the functionality of the Docket to better make the radio stuff more available and visible (currently have to go to Focus, turn it on, and there's only a small pill showing what is playing)." Persistent bottom-corner player that adapts: idle = slim station selector; playing = mini-player with album art, live track, play/pause, station switch, stop. Polls AzuraCast public `/api/nowplaying` (CORS verified, no auth). Builds on the completed "Persistent ambient audio across pages + floating sound indicator" (2026-07-13). Full brief in `.hermes/OPENCODE-HANDOFF.md`.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-15 (via Hermes, from The Lyre / localhost-radio Matrix room)
  *Completed: 2026-09-15*

- [x] **Radio page** 🟢
  *Dedicated `/radio` page with station cards (album art, on-air status, listeners, now playing), detailed now playing panel with progress bar and upcoming track, song history view. Sidebar entry with RadioTower icon. Reuses `useNowPlaying` data from mini-player. No DB — AzuraCast API is source of truth.*
  **Status:** 🟢 Complete
  *Completed: 2026-09-15*

- [x] **Radio volume control** 🟢
  *Master volume control for all app audio (ambience, radio streams, pentatonic music). Master `GainNode` in `useAmbience.ts` routes all audio through a single gain node. Volume persisted in localStorage alongside ambience/music selections. Volume slider in `SidebarSoundPanel` visible in idle popover, stream mini-player, and non-stream playing states. Volume persists across sessions, source switching, and `stopAll()`.*
  **Status:** 🟢 Complete
  *Completed: 2026-09-16*

- [x] **Calendar improvements: reliability and presentation pass** 🟢
  *Fixed calendar event update persistence (DB helpers now use `uid` instead of nonexistent `id` column, matching composite PK schema). Month view `+N more` is now clickable with expand/collapse. Multi-day events now appear on every day they span (not just start day). Removed forbidden opacity classes from EventCard, replaced with brightness filter per convention. 15 new calendar utility tests.*
  **Status:** 🟢 Complete
  *Completed: 2026-09-16*

### Architectural & Technical Debt
- [x] **Media sync concurrency guard and security hardening (BUG-021)** 🟢
  *Added PostgreSQL advisory lock to prevent concurrent media sync requests with 409 Conflict response. Added explicit JWT authentication to all App Router media routes (don't rely solely on middleware). Unified database pool by removing duplicate pool from `src/media/lib/database.ts` (now imports from `src/lib/db.ts`). Removed redundant double-await in `src/app/api/v2/media/route.ts`. All 569 tests pass. TypeScript clean.*
  **Status:** 🟢 Complete
  **Reported:** 2026-10-15 (via Hermes, from Gemini 4 Argon review)
  *Completed: 2026-10-15*

- [x] **Unify type systems** 🟢  
  *Merged `src/types/index.ts` and `src/types/v2.ts` into a single canonical set. Removed all adapter code and dead code (`api.ts`, unused hooks). The canonical `Task` type uses `status: TaskStatus` (not `completed: boolean`) and string dates matching JSON shapes.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-13*

- [x] **Consolidate API layers** 🟢  
  *Removed `src/lib/api.ts`, added ~20 data access functions to `db.ts` (`getTasks`, `updateTask`, `deleteTask`, `deleteCompletedTasks`, `getFolders`, `createFolder`, `updateFolder`, `deleteFolder`, `getCalendarEvents`, `updateCalendarEvent`, CalDAV config CRUD, push subscription helpers, journal helpers, `searchAll`, `getFolderPages`). Refactored 12 route files to use `db.ts` helpers instead of inline SQL. Removed `mapFolder` camelCase conversions. Removed 4 unused `db.ts` exports. Fixed `pages.ts` dynamic import.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-13*

- [x] **Database migrations framework** 🟢  
  *Adopted `node-pg-migrate` + custom production runner. Converted all legacy scripts to migration files. See Recently Completed for details.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-22*

- [x] **JWT secret handling** 🟢  
  *Removed hardcoded fallback. All auth routes throw at init if `JWT_SECRET` is missing.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-22*

- [x] **Security audit: auth on every endpoint + DDoS/rate limiting** 🟢
  *Comprehensive security hardening completed. Middleware now uses exact route matching instead of prefix matching. Removed sensitive endpoints from public allowlist (caldav/sync, push/send, widget/today). Added shared API auth helper with JWT validation (issuer, audience, algorithm). Added nginx rate limiting (10r/s for API, 1r/s for login) and security headers (X-Frame-Options, X-Content-Type-Options, X-XSS-Protection, Referrer-Policy, Permissions-Policy). Moved uploads out of public directory to authenticated endpoint. Removed runtime migration endpoint. Stopped publishing PostgreSQL port. Upgraded Next.js to 15.5.25 to fix critical vulnerabilities. Sanitized all error responses to prevent information leakage. Added WIDGET_TOKEN for launcher widget authentication.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #628)
  *Completed: 2026-09-10*

### Calendar & Sync Improvements
- [x] **CalDAV multi‑account support** 🟢
  *Multiple CalDAV accounts/calendars already supported. Schema (`caldav_configs` table) stores multiple configs. Settings UI (`CalDAVSettings.tsx`) allows adding/removing accounts, discovering calendars, and selecting resources. Sync loop (`syncCalDAV`) processes all enabled configs in parallel. Events separated by `calendar_id` with composite PK `(uid, calendar_id)`. Task sync disabled; event sync is pull-only (read from remote, no push back).*
  **Status:** 🟢 Complete
  *Completed: 2026-09-21 (verified — already functional)*

- [x] **Calendar improvements: "bigger and better" styling + functions** 🟢
  *Dave: "Really need some bigger and better calendar improvements. Styling functions." Broad styling and functional pass on the calendar views. Event identity fixed (composite PK), validation added, planning utilities extracted, all-day support, multi-day rendering across all days, and event resizing in DayView.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #617)
  *Completed: 2026-09-17*

- [x] **Holidays in the calendar** 🟢
  *Added US holidays to all calendar views (day, week, month) as non-interactive all-day markers. Uses `date-holidays` library for holiday data. Created `HolidayCard` component with red-tinted styling and calendar icon. Integrated into `CalendarView` and `WeeklyCalendar`. 17 new tests (513 total).*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #626)
  *Completed: 2026-09-16*

- [x] **Workday/holiday-aware recurrence** 🟢
  *Recurring tasks scheduled on a workday/holiday conflict should automatically move to the next valid day. E.g., a recurring task due on a holiday shifts to the next business day instead of landing on the conflict. Builds on the holidays-in-calendar work.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #627)
  *Completed: 2026-09-16*

- [~] **Calendar Day View UX overhaul** 🟢  
  *Dave wants the day view to be a proper time-blocking tool, not just a read-only grid. Several interconnected improvements:*  
  **Status:** 🟢 Complete — all 7 items (a–g) shipped. Items a,b,c,e,f,g shipped 2026-07-22; item d (time-blocking) shipped 2026-08-10.
  **Reported:** 2026-07-09 (via Hermes, from Dave)
  
  **a) Full-screen scrollable day container** ✅ — Day grid wraps in `overflow-y-auto` (`max-h: calc(100vh - 200/220px)`); grid uses `minHeight` to preserve absolute positioning; `PullToRefresh` `max-h-[60vh]` removed for day view; sidebar scrolls independently at the same max-height.
  
  **b) Truncate off-hours** ✅ — Defaults to 6 AM–10 PM; "24 hours" toggle pill (with "{n} hidden" amber badge); `gridYToMinutes`/`minutesToGridY` helpers handle the non-zero `HOUR_START`; click/drop/touch math and current-time indicator fixed accordingly.
  
  **c) All-day events & tasks** ✅ — Polished as a dedicated "All-day" panel (rounded border, "ALL-DAY" label, unified pill cards for events + tasks, "+N more" collapse/expand).
  
  **d) Time-blocking for tasks** 🟢 — Tasks now carry an optional `end_time` (same-calendar-day absolute timestamp) so a task can occupy a time block (e.g., "Work on deck — 10:00 AM to 12:00 PM") rather than just a point-in-time deadline. Added migration `006_task_end_time.sql` (nullable `end_time` column + check constraint), plumbed `end_time` through `Task`/`TaskRow` types, `createTask`/`updateTask` DB helpers, both task PUT routes (with same-day + end-after-start validation), `DatePickerPopover` (None/30m/1h/2h/Custom duration picker), `TaskEditor`, `TaskItem`, and `EditorTaskItem`. DayView renders blocks at their actual duration (30-min fallback for point-in-time tasks), drag-drop preserves duration and clamps within the displayed grid, and unscheduling clears both `due_date` and `end_time`. Recurrence spawning preserves the duration offset into the next instance. Drag-resize handles deferred to a follow-up. *Completed: 2026-08-10*
  
  **e) Default to today on open** ✅ — `currentDate` always initializes to `new Date()`; `cal_current_date` localStorage read + persistence effect removed; `viewType` persistence retained.
  
  **f) Drag visualization with 15-min snap** ✅ — Live `dragIndicator` ghost (dashed indigo line + dot + time label at the snap point) renders during `onDragOver` (mouse) and `onTouchMove` (touch); clamps to 15-min in displayed range; clears on drop/leave/end.
  
  **g) Drag to unschedule** ✅ — Floating "Drop here to remove date" zone (`position: fixed` bottom-center, `z-50`) appears when dragging a task and PATCHes `due_date: null`; the desktop `UnscheduledTaskPanel` sidebar is also a drop target with a red ring hover state.
  
  **Affected files (Phase 1):** `src/components/CalendarView.tsx` (DayView function + CalendarViewV2 layout), `src/components/calendar/UnscheduledTaskPanel.tsx` (drop-to-unschedule handlers). **No API/DB/type changes** — all Phase 1 work is frontend-only.
  **Affected files (Phase 2 / time-blocking, pending):** `DatePickerPopover.tsx` (duration/end-time UI), `src/types/index.ts` (optional `end_time` on Task), `src/lib/db.ts` (`updateTask` end_time), API routes (`tasks.ts`, `[id].ts`), new migration `006_task_end_time.sql`.

- [x] **Page editor overhaul** 🔴 → 🟢  
  *The TipTap editor is functional but needs polish across several surfaces. Dave wants a general tightening of the editing experience.*  
  **Status:** 🟢 Complete  
  **Reported:** 2026-07-09 (via Hermes, from Dave)  
  *Completed: 2026-07-20*
  
  **a) Toolbar cleanup** — BUG-013 (double-click required for toolbar buttons) is the most visible issue — all buttons need `onMouseDown` + `preventDefault()` instead of `onClick`. Beyond that: button sizing/hit targets, icon clarity, responsive behavior (mobile toolbar is cramped), and the table controls strip that appears/disappears awkwardly.
  
  **b) Block drag handle & type switcher** — The `GlobalDragHandle` grip icon appears on hover in the left gutter. The positioning can be janky (relies on `posAtCoords` projection). The `BlockTypePopover` (paragraph, heading, list, quote, code, subpage, task) needs visual polish — icon + label alignment, active state indicator, transition smoothness.
  
  **c) Editor padding & spacing** — Review the editor's internal padding (`px-4 py-3` etc.) and the vertical rhythm between blocks. The drag handle's offset from the block, cursor behavior when hovering the gutter, and focus ring / selection styling all need a consistent look.
  
  **d) Slash command menu** — The `/` command palette (`SlashCommandList.tsx`) for inserting blocks. Check positioning, scroll behavior, keyboard navigation, and whether the command list is complete.
  
  **Affected files:** `Editor.tsx`, `EditorToolbar.tsx`, `GlobalDragHandle.tsx`, `BlockTypePopover.tsx`, `SlashCommandList.tsx`, `TagList.tsx`, and related TipTap extensions (`TaskExtension.tsx`, `TagExtension.tsx`, `PageLinkExtension.tsx`, `CollapsibleBlockExtension.tsx`).

- [~] **Disable CalDAV task sync (event sync retained)** 🟢  
  *CalDAV **task** sync is now disabled — `syncCalDAV()` in `caldav.ts` returns an empty result for the task branch instead of calling `syncTasksForConfig`. `createTombstone` in `db.ts` is a no-op; `recurrence.ts` no longer writes `task_sync_meta`. Event/calendar sync is kept intact. The background sync loop (`usePeriodicSync` / `/api/caldav/sync`) remains and now only syncs events. No env flag was needed — tasks are local-only by default. Resolved:**2026-07-09. (Original request was to gate **all** CalDAV sync behind an env flag; partial completion since event sync is intentionally retained.)*  
  **Status:** 🟢 Complete (task sync); event sync kept  
  **Reported:** 2026-07-09 (via Hermes, from Dave)

- [x] **Recurrence COUNT/UNTIL end conditions** 🟢  
  Added `count` and `until` fields to `RecurrenceRule`. `spawnNextRecurrence` terminates on COUNT exhaustion or UNTIL date. RRULE round-trip supports COUNT and UNTIL. DatePickerPopover has "Ends" UI (Never/After/On date). 18 new tests.  
  *Completed: 2026-06-15*

- [x] **Wire TaskEditModal to calendar task clicks** 🟢  
  *CalendarView and WeeklyCalendar now pass `openTaskEdit()` to card `onClick` props. Clicking a task in any view opens the edit modal.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-11*

- [x] **Real-time cross-view task sync** 🟢  
  *Views now communicate via custom DOM events (`taskUpdated`, `taskCreated`, `taskDeleted`). Completed earlier as part of the cross-view sync & UI bug fixes batch. `useTaskSync` was removed in type unification — direct event dispatch replaces it.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-11*

### Performance & Stability
- [x] **Fix useCalendarEvents re-fetch loop** 🟢  
  *Wrapped `getDateRange()` in `useMemo`; deps changed to `[start, end]` references.*  
  **Status:** 🟢 Complete  
  *Completed: 2026-06-22*

- [x] **Consolidate 30s polling intervals** 🟢
  *Created `src/contexts/SyncContext.tsx` — SyncProvider with single 30s interval, parallel fetch of tasks + ±180-day events window, CustomEvent listeners for immediate refetch. All three views (CalendarView, TodayView, WeeklyCalendar) now consume `useSync()` and filter client-side. Removed `useCalendarEvents.ts` entirely. Eliminated 4 independent 30s pollers → 1 shared poller.*
  **Status:** 🟢 Complete  
  *Completed: 2026-06-24*  
  **Context:** Network saturation and battery drain on mobile when multiple views are mounted.

- [x] **Cross-device auto-refresh via visibility API** 🟢
  *When the browser tab regains focus (user switches back from phone to laptop), trigger an immediate delta fetch so task lists auto-update without waiting for the next 30s poll tick. The SyncContext already handles polling, delta merging, and auto-re-rendering of subscribing views — the only missing piece is the `visibilitychange` event listener.*
  **Status:** 🟢 Complete  
  **Completed:** 2026-07-15  
  **What happened:**
  - **a)** Added `visibilitychange` listener to `SyncContext.tsx` — calls `fetchData(true)` when tab becomes visible. ~5-line effect added alongside the existing CustomEvent listener.
  - **b)** Delta endpoint verified — `/api/v2/tasks?since=<ISO>` already filters by `updated_at > $1`, and `updateTask` sets `updated_at = NOW()` on all mutations. No server changes needed.
  - **c)** No banner or user action needed — views re-render automatically from SyncContext state.
  **Affected files:** `src/contexts/SyncContext.tsx`

- [x] **Add error state UI for failed operations** 🟢
  *Created ToastProvider context + useToast() hook with showToast(message, type) API. Toasts auto-dismiss after 4s, render via portal, color-coded (success/error/info). Wired into all 7 CalendarView drag-drop/creation handlers. Reusable — other components can adopt trivially.*
  **Status:** 🟢 Complete  
  *Completed: 2026-06-24*

- [x] **Silent drag-drop failures in CalendarView** 🟢
  *All 7 drag-drop/creation .catch(console.error) handlers now show error toasts via useToast(). Covers handleDropTask, DayView onDrop (dragTask, external drop, dragEvent), onTouchEnd, and inline task creation.*
  **Status:** 🟢 Complete
  *Completed: 2026-06-24*

### Code Quality
- [ ] **Typography overhaul: Bitter for content, Nunito for chrome** 🙅
  *Replace the unused Platypi font with Bitter (a warm, readable serif Dave enjoys). Split typography into two lanes: Bitter for reading/writing surfaces (editor content, task descriptions, journal entries) and Nunito for UI chrome (sidebar, buttons, nav, headers). JetBrains Mono stays for code blocks.*
  **Status:** 🙅 Won't Fix — tried Bitter, didn't hit as expected. Reverted to original Nunito-everywhere setup. Platypi remains dead code.
  **Reported:** 2026-07-15 (via Hermes, from Dave)
  **Attempted:** 2026-07-15 — implemented and deployed, reverted same day after Dave reviewed.

- [x] **Move constants out of component functions** 🟢
  *Moved `HOUR_HEIGHT`, `LEFT_GUTTER`, `COLUMN_GAP`, and `ALL_DAY_LIMIT` to module scope in CalendarView.tsx. `HOUR_START` and `HOUR_END` remain local to DayView since they depend on the `showAllHours` state.*
  **Status:** 🟢 Complete
  *Completed: 2026-08-27*

- [x] **Remove console.log from production code** 🟢
  *Removed all 45 `console.log` statements from production code across 13 files (caldav sync, recurrence, contexts, hooks, components, API routes). Retained `console.error` (117 catch/error handlers) and `console.warn` (7 operational warnings). No functional changes.*
  **Status:** 🟢 Complete
  *Completed: 2026-06-30*

- [x] **Replace `handleDeletePage` / `handleCreatePageSubmit` full page reloads**  
  *Replaced 4 `window.location.href` calls with `useRouter()` across `Sidebar.tsx` and `page/[id]/page.tsx`. Deletions use `router.replace()` (no stale history entries); creation/navigation uses `router.push()` (normal forward nav).*
  **Status:** 🟢 Complete  
  *Completed: 2026-07-08*

### Testing & Stability
- [x] **Re-enable TypeScript & ESLint in builds** 🟢
  *Fixed all blocking TypeScript errors (4 in calibre-web routes) and ESLint errors (8 high-confidence fixes). Disabled `no-explicit-any` rule to defer 213 any-type errors to future cleanup. Re-enabled strict build validation: `ignoreBuildErrors: false` and `ignoreDuringBuilds: false`. All 594 tests pass, TypeScript clean, ESLint 0 errors, build successful.*
  **Status:** 🟢 Complete
  **Completed: 2026-11-02**

- [x] **Add integration tests for critical flows** 🟢
  *Task CRUD → sync, CalendarView drag & drop, folder export ZIP integrity.*  
  **Status:** 🟢 Complete
  **Completed: 2026-10-15**
  Added comprehensive integration test suite covering 40 tests across 3 critical user flows: Task CRUD → sync integration (10 tests), Calendar drag-and-drop integration (12 tests), and Folder export ZIP integrity (18 tests). All tests pass.

---

## 🎯 Near‑term (1–3 months)

### Feature Work
- [ ] **Focus pane in the right sidebar** 🔴
  *A persistent focus/timer panel in the right sidebar that follows you across pages. Instead of navigating to `/focus`, the focus timer, current session status, and ambient sound controls would live in a sidebar panel accessible from any page. The panel needs to persist state across page loads (timer running, time elapsed, active ambience/music) and sync properly when the main content area swaps pages. Builds on the existing `FocusContext`, `SoundContext`, and `RightSidebar` infrastructure. Requires: moving focus state to a shared context that survives SPA navigation, wiring the right sidebar to show/hide the focus panel, and ensuring timer ticks don't reset on page change.*
  **Status:** 🔴 Not Started
  **Reported:** 2026-11-18 (via Hermes, from Dave)

- [x] **Compose mode for pages** 🟢
  *Dave: "a compose mode where it would go full screen, be generally minimal as possible, and allow for the typing to be good." A distraction-free full-screen writing view for pages: hide the sidebar and page chrome, center a comfortable measure, and keep typing responsive. Existing Markdown-style shortcuts (`#` headings, `- ` bullets, and similar TipTap input rules) must keep working. Related to the Bitter reading/writing typography lane. Verify in the live editor after the change.*
  **Status:** 🟢 Complete
  **Reported:** 2026-12-07 (via Hermes, from Dave, Docket Improvements page task #816)
  *Completed: 2026-12-07*

- [x] **Dashboard overhaul round 2** 🟢
  *Dave: "Dashboard cleanup - Need overhaul and better tools on hand. Styling, functions, accessibility. Drag and drop calendaring, etc." The round-1 action-card redesign (2026-09-01) landed; this is the follow-up pass: more tools available directly from the dashboard, styling polish, accessibility, and drag-and-drop calendaring on the dashboard surface.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #578)
  *Completed: 2026-09-08*

- [x] **Dashboard: remove Recent Notes** 🟢
  *Dave: "Dashboard - get rid of Recent Notes." Delete the Recent Notes section from the dashboard. Small, self-contained quick win.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #623)
  *Completed: 2026-09-08*

- [x] **Data-update UX: nicer updates in menus and dashboards** 🟢
  *Dave: "In general, a nicer way to have data update, especially in menus and dashboards." Audit how menus/dashboards reflect data changes — optimistic updates, loading skeletons, stale-data indicators, toast feedback. Improve perceived responsiveness of the most common surfaces.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #618)
  *Completed: 2026-09-16*

- [x] **Review: Loose ends actionable** 🟢
  *Dave: "Review - Loose ends has no way to act on those." Give Loose ends per-item actions: open editor, schedule, mark waiting, move to a page, delete. Covered by the current Weekly Review slice in `.hermes/OPENCODE-HANDOFF.md`.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #621)
  *Completed: 2026-09-08*

- [x] **Review: Stale items process/schedule** 🟢
  *Dave: "Review - Stale Items, should be able to process and schedule out." Add inline actions to Stale items (schedule, mark waiting, keep active, delete). Covered by the current Weekly Review slice in `.hermes/OPENCODE-HANDOFF.md`.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #622)
  *Completed: 2026-09-08*

- [x] **Recording page styling pass** 🟢
  *Dave: "Recording styling - Look at improving the feel of the page." Polish the `/recordings` dashboard — visual hierarchy, status readability, mobile feel. The module is functionally complete (Phases 1-6); this is presentation only.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #579)
  *Completed: 2026-09-17*

- [x] **Recording: pull from Sportarr (new engine)** 🟢
  *Dave: "Recording - Need to pull from Sportarr, as that is the new engine." Wire the recordings module to Sportarr (the current IPTV recording engine) so schedules/recordings flow from Sportarr into The Docket instead of the legacy pipeline. Migration adds `sportarr_id` column and `sportarr` source. API supports upsert by `sportarr_id` for idempotent sync. Full field updates (title, league, channel, times, status, output, error) now supported. External sync script (`sportarr-docket-sync.py`) runs every 30 minutes via cron.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-07 (via Hermes, from Dave's Docket Improvements page, task #624)
  *Completed: 2026-09-17*

- [x] **App icon redesign** 🟢
  *Replaced generic clipboard+checkmark with a distinctive geometric "D" glyph. Dark navy gradient background (#1e293b → #0f172a), blue accent stroke (#3b82f6 → #2563eb), small green dot for task/completion association. Works at all sizes (16px to 512px). Updated manifest theme_color and background_color to #030712 (dark-only app).*
  **Status:**  Complete
  **Reported:** 2026-07-13 (via Hermes, from Dave)
  *Completed: 2026-09-21*

  **What needs to happen:**
  - **a) New icon design** — Create a new icon that's distinct from the clipboard+checkmark trope. The Docket is a dark-mode task+notes+calendar app. The icon should feel premium, minimal, and recognizable at app-icon sizes (not just a smaller version of a detailed illustration). Consider glyphs that suggest planning, time, or structured thought — not just a checklist.
  - **b) All 5 icon files** — Generate consistent versions across all required sizes:
    - `public/icon-192.png` (192×192, PWA)
    - `public/icon-512.png` (512×512, PWA)
    - `public/apple-touch-icon.png` (180×180 preferred, Apple)
    - `public/favicon.png` (32×32 or 64×64, browser tab)
    - `src/app/favicon.ico` (multi-size ICO, legacy browser support)
  - **c) Manifest cleanup** — Update `manifest.json`: `theme_color` to `#030712` (matches the dark-only app's viewport themeColor), `background_color` to `#030712` (currently `#ffffff` — a white flash on dark PWA launch). The `name`, `short_name`, and `description` are fine.
  - **d) Layout metadata** — `src/app/layout.tsx` already references `favicon.png` and `apple-touch-icon.png` in the `icons` metadata. Just replacing the files is sufficient — no code changes needed unless the filenames change.
  - **e) Maskable icon safety** — The manifest declares `"purpose": "any maskable"`. Ensure the new icon has adequate safe zone padding (the central glyph should fit within ~60% of the canvas) so Android adaptive icon masking doesn't clip it. The current icon likely doesn't — the clipboard fills most of the canvas.

  **Design direction options to explore:**
  - A single distinctive glyph (stylized "D", an abstract mark, a geometric composition) on a dark background
  - Something that reads well at 48×48dp (launcher size) — not a detailed illustration
  - Could incorporate subtle gradients or a glow effect since the app is dark-mode — but must still work as a flat PNG
  - The green checkmark is the only color accent in the current icon; consider whether to keep it, shift it, or drop it entirely

  **Affected files:**
  - `public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`, `public/favicon.png` — replace
  - `src/app/favicon.ico` — replace
  - `public/manifest.json` — update `theme_color` and `background_color`
  - `src/app/layout.tsx` — no changes needed (already points to correct filenames) unless filenames change

  **Verification:**
  ```bash
  # Manifest
  curl -s https://docket.dcplaskett.com/manifest.json | python3 -m json.tool
  # Icons
  curl -sI https://docket.dcplaskett.com/icon-192.png
  curl -sI https://docket.dcplaskett.com/apple-touch-icon.png
  # PWA install test on phone — icon should appear correctly in launcher
  ```
- [x] **Recording Schedule Module** 🟢
  *A dedicated sports recording schedule management system bolted onto The Docket (same pattern as Focus Timer). Database table, CRUD API, conflict detection, dashboard UI. Hermes scripts will POST/read schedules via API instead of JSON files. Built as a standalone module in `src/modules/recording-scheduler/` then plugged into the app shell.*
  **Status:** 🟢 Complete (Phases 1-6)
  **Plan:** `.hermes/plans/2026-08-01-recording-schedule-module.md`
  **Reported:** 2026-08-01 (via Hermes, from Dave)
  *Completed: 2026-08-11 (Phases 1-4), 2026-08-12 (Phase 5)*

  **What needs to happen (6 phases):**
  - **Phase 1: Module scaffold + DB** — `src/modules/recording-scheduler/` directory, migration `007_recording_schedules.sql`, types, db helpers ✅
  - **Phase 2: API routes** — CRUD endpoints at `/api/v2/recordings` + conflict detection at `/api/v2/recordings/conflicts` ✅
  - **Phase 3: UI components** — RecordingCard, ConflictPanel, RecordingDashboard (auto-refreshing, 60s polling) ✅
  - **Phase 4: Plug into Docket** — `/recordings` page route, sidebar + BottomTabBar navigation ✅
  - **Phase 5: Hermes script integration** — `smartiflix-fixture-scheduler.py`, `smartiflix-recording-runner.py`, `pl-replay-grabber.py` all switch from JSON file I/O to API calls ✅
  - **Phase 6: Polish** — ROADMAP, AGENTS, deploy ✅

  **Affected files:**
  - `src/modules/recording-scheduler/` — types, db helpers, components (new)
  - `src/pages/api/v2/recordings/` — CRUD + conflict detection API (new)
  - `src/app/recordings/page.tsx` — dashboard page (new)
  - `src/migrations/007_recording_schedules.sql` — DB table + indexes (new)
  - `src/components/v2/Sidebar.tsx` — navigation link (modified)
  - `src/components/v2/BottomTabBar.tsx` — mobile tab (modified)
  - `~/.hermes/scripts/recording_api.py` — shared API client (new)
  - `~/.hermes/scripts/smartiflix-fixture-scheduler.py` — API integration (modified)
  - `~/.hermes/scripts/smartiflix-recording-runner.py` — API integration (modified)
  - `~/.hermes/scripts/pl-replay-grabber.py` — API integration (modified)
  - `~/.hermes/docket_credentials.json` — API credentials (new)
- [x] **Focus page AzuraCast integration + sound system rework** 🟢  
  *Replaced binary toggles with dropdown selectors. Music: Pentatonic (procedural) + AzuraCast streams (Runtime Loop, Warm Boot). Ambience: Brown Noise, Rain, Snow, Orbit, Off — decoupled from visualization mode. Stream URLs discovered via AzuraCast API.*
  **Status:** 🟢 Complete  
  **Reported:** 2026-07-11 (via Hermes, from Dave)  
  *Completed: 2026-07-13*

  **What exists now:**
  - `useAmbience` hook — procedural Web Audio API generator. Ambience modes (brown noise, pink noise/rain, snow, orbit drones) tied to the visualization mode. Music mode is a C Major Pentatonic sine-wave melody generator (random sparse notes). Both are simple on/off toggles in the header.
  - `useSoundEffects` hook — procedural UI click/chime sounds (separate from ambience).
  - AzuraCast running on Ambrosia at `azuracast.dcplaskett.com` with 3 stations: `azuratest_radio`, `runtime_loop`, `warm_boot`. Each has a public stream URL (likely MP3/AAC via Icecast on port 8000 or proxied through NPM).

  **What needs to happen:**
  - **a) Music source dropdown** — Replace the binary Music toggle with a `<select>` or popover that lists:
    - "Pentatonic" (existing procedural generator)
    - "AzuraCast — AzuraTest Radio" (stream URL)
    - "AzuraCast — Runtime Loop" (stream URL)
    - "AzuraCast — Warm Boot" (stream URL)
    Selecting a stream creates an `<audio>` element (or uses the Web Audio API `MediaElementAudioSourceNode`) pointing to the station's public stream URL. Selecting "Pentatonic" uses the existing procedural `startMusic`/`stopMusic`.
  - **b) Ambience dropdown** — Replace the binary Ambience toggle with a dropdown listing the procedural modes: "Brown Noise" (default), "Rain", "Snow", "Orbit", "None / Off". Selecting a mode calls `startAmbience(mode)` with that visualization mode. "None" calls `stopAmbience()`. This decouples ambience from the visualization mode — the user can have rain sounds with the constellation visualizer if they want.
  - **c) UI placement** — The current ambience/music toggle pills in the header become a single "Sound" dropdown or two compact dropdowns. Keep the header compact — this is a phone-first PWA. Consider a small popover with both dropdowns inside, triggered by a speaker/music icon button.
  - **d) Stream URL discovery** — Determine the public stream URLs for the AzuraCast stations. AzuraCast typically exposes streams at `https://azuracast.dcplaskett.com/radio/8000/{station_shortcode}.mp3` or similar. Fetch the station list from AzuraCast's API (`/api/stations`) or hardcode the URLs. Since the stations rarely change, hardcoding is fine for now.
  - **e) Persist user selections** — Use `useFocusPreferences` (localStorage-backed) to remember the user's music source and ambience selection across sessions. Existing `isAmbienceEnabled`/`isMusicEnabled` booleans become `ambienceMode: string | null` and `musicSource: string` (e.g., `'pentatonic' | 'azuratest_radio' | 'runtime_loop' | 'warm_boot'`).

  **Affected files (likely):**
  - `src/app/focus/page.tsx` — replace toggle buttons with dropdown(s)
  - `src/hooks/useAmbience.ts` — add `startStream(url)` / `stopStream()` for AzuraCast audio elements; export `startAmbience` as-is, decouple from viz mode
  - `src/hooks/useFocusPreferences.ts` — migrate from booleans to string selections
  - `src/components/focus/VisualizationDropdown.tsx` — reference for building the new dropdown component (or create `SoundDropdown.tsx`)
  - New: `src/components/focus/SoundDropdown.tsx` — popover with music source selector + ambience selector

  **Pitfalls to watch for:**
  - `<audio>` elements need `crossOrigin="anonymous"` if you want to connect them to the Web Audio API for visualization/volume control.
  - AzuraCast streams may be HTTPS through the NPM proxy. Verify the stream URLs work in a browser before wiring them into the app.
  - Mobile browsers require a user gesture to play audio. The existing timer start button handles this — ensure stream playback is triggered in the same gesture chain.
  - If an AzuraCast station is offline, the `<audio>` element will fail silently. Add `onerror` handling with a toast notification.
  - The procedural music generator (`playNote`) uses `setTimeout` recursion. Make sure `stopMusic()` clears the timeout when switching to a stream source.

- [x] **Dashboard redesign / makeover** 🟢
  *The current dashboard (`DashboardView.tsx`) is a basic single-column scroll: 4 stat cards → WeeklyCalendar → RecentNotes. Dave wants a proper makeover — better layout, more visual polish, smarter use of space. Consider: two-column desktop layout (calendar + tasks on one side, notes/quick actions on the other), ambient/stats widgets, quick-capture input, recent activity feed. Mobile: the current single-column scroll works but could use better visual hierarchy. The dashboard is the landing page — it should feel like a command center, not an afterthought.*  
  **Status:** 🟢 Complete  
  **Reported:** 2026-07-08 (via Hermes, from Dave)  
  *Completed: 2026-09-01*

- [x] **Inline page links in editor** 🟢
  *Add autocomplete and proper back‑linking support via the `PageLinkExtension`; show backlinks panel.*  
  **Status:** 🟢 Complete
  *Completed: 2026-10-19*

- [ ] **Advanced search filters**  
  *Date range, tag intersection, folder scope, content type (page/task). Improve full‑text indexing.*  
  **Status:** 🔴 Not Started

- [ ] **Mobile PWA enhancements**  
  *Offline‑first using Workbox, background sync for tasks, install prompts.*  
  **Status:** 🔴 Not Started

### Integration Work
- [x] **Hermes-Docket integration — Phase 0** 🟢
  *Add a `/api/hermes/` namespace with dedicated endpoints: Hermes API key auth in middleware, task creation with page linking, inbox for unprocessed tasks, pages with task context, task update endpoint. Lets Hermes work alongside the Docket as a local service without JWT login ceremony.*
  **Status:** 🟢 Complete
  **Plan:** `.hermes/plans/2026-11-09-hermes-docket-integration.md`
  **Reported:** 2026-11-09 (via Hermes, from Dave)
  *Completed: 2026-11-17*

- [~] **Hermes-Docket integration — Phase 1 operations** 🟡
  *Hermes now uses the installed `docket-inbox-processing` skill and shared `DocketClient` to process captures one at a time with confirmation-first suggestions for page, date, commitment level, and next action. Daily context includes today, overdue, and unprocessed inbox counts. Observe live use before adding more Docket-side API or UI surface area.*
  **Status:** 🟡 In Progress — operational workflow active
  **Depends on:** Hermes-Docket integration — Phase 0
  **Next:** Capture concrete friction or incorrect suggestions, then queue one focused implementation slice.

- [x] **Rich calendar drag & resize** 🟢
  *DayView drag complete (2026-07-22). Multi-day event rendering across all days they span (2026-09-17). Event resizing with 15-min snap handles in DayView (2026-09-17). All-day toggle support (2026-09-17). Month/Week views show multi-day events on each day they span.*
  **Status:** 🟢 Complete
  *Completed: 2026-09-17*

- [x] **Weekly Review screen** 🟢
  *A recurring decision ritual that surfaces stale, overdue, waiting, undated, and unprocessed items and forces decisions.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-01 (via Hermes, from Dave)
  *Completed: 2026-09-01*

- [x] **Waiting and Someday task states** 🟢
  *Add `waiting` status with `waiting_on`, `waiting_since`, `follow_up_date` metadata. Add `someday` state that excludes tasks from active counts, Today, Overdue, calendar task banks, and Focus selection.*
  **Status:** 🟢 Complete
  **Reported:** 2026-09-01 (via Hermes, from Dave)
  *Completed: 2026-09-01*

### Refactors & Cleanup
- [ ] **Extract TipTap extensions into independent packages**  
  *Make TaskExtension, TagExtension re‑usable; add proper test coverage.*  
  **Status:** 🔴 Not Started

- [ ] **Standardise error handling across routes**  
  *Create a consistent error response shape and logging (avoid raw 500s).*  
  **Status:** 🔴 Not Started

- [ ] **Remove legacy tables & columns**  
  *Drop `completed` and `source_note_id` references, clean up unused indexes.*  
  **Status:** 🔴 Not Started

---

## 🧭 Long‑term (6+ months)

- [ ] **Collaboration & sharing** (multi‑user, shared pages/tasks)
- [ ] **AI‑powered smart scheduling** (analyse task due dates, free time from CalDAV)
- [ ] **Customisable dashboards** (widgets: pomodoro, calendar, task list, journal)
- [ ] **Plugin architecture** to allow community extensions

---

**Notes for Opencode / contributors:**  
- Always update this roadmap when a task is started or completed.  
- Add new items to the appropriate section and mark their status.  
- If a task is blocked, note the dependency and link to an issue or discussion.
