# Hermes-Docket Integration

**Status:** Phase 0 complete; Phase 1 operational
**Owner:** Hermes + Daedalus

## Summary

Hermes runs on the same host (Ambrosia) as The Docket. The integration should feel like a local native extension, not a remote API integration. This document defines the phased delivery of the Docket-side plumbing, the Hermes-side client, and the downstream capabilities that unlock.

---

## Phase 0: Foundation — Docket-side plumbing

### Delivered on the Docket (Phase 0)

**A) `HERMES_API_KEY` in middleware**

One addition to `src/middleware.ts`, following exactly the same pattern as the `PUSH_TRIGGER_TOKEN` check at lines 41-46:

```typescript
if (
  pathname.startsWith('/api/hermes/') &&
  request.headers.get('x-hermes-api-key') === process.env.HERMES_API_KEY
) {
  return NextResponse.next();
}
```

Added `HERMES_API_KEY` to `.env.example`.

**B) New endpoints at `/api/hermes/`**

| File | Endpoint | Purpose |
|---|---|---|
| `src/pages/api/hermes/tasks.ts` | `POST /api/hermes/tasks` | Create a task and optionally link it to a page in a single call. Accepts `content`, `due_date`, `recurrence_rule`, `page_id`, `commitment_level`, `next_action`, `end_time`. Returns the created task with the v2Task node already written into the page content. |
| `src/pages/api/hermes/tasks/[id].ts` | `PUT /api/hermes/tasks/[id]` | Update a task with processed metadata. Accepts `page_id`, `due_date`, `commitment_level`, `next_action`, `status`, `content`. Single atomic update. |
| `src/pages/api/hermes/inbox.ts` | `GET /api/hermes/inbox` | Returns todo tasks that need Hermes attention: no page assignment **and** (no due date **or** no commitment level). |
| `src/pages/api/hermes/pages.ts` | `GET /api/hermes/pages` | Returns all pages with their task counts and task items. Lets Hermes build a project context map. |

**C) Hermes endpoint design principles**

- All accept and return JSON
- All internal — no rate limiting, no pagination limits
- Auth via `X-Hermes-Api-Key` header only (no cookie, no JWT)
- The `/api/hermes/tasks` POST does the **entire** create+link dance atomically: INSERT into tasks, INSERT into page_items, write v2Task node into page TipTap content. The two-step dance in the v2 API was designed for the browser UI; Hermes gets a single op.

### Delivered on the Hermes side

**`~/.hermes/scripts/docket_client.py`** — shared Python module is installed and used by the inbox-processing skill:

```python
class DocketClient:
    def __init__(self, base_url="http://localhost:8088", api_key=None):
        self.base_url = base_url
        self.api_key = api_key or os.environ.get("HERMES_API_KEY")
    
    def create_task(self, content, due_date=None, page_id=None, ...) -> dict
    def update_task(self, task_id, **fields) -> dict
    def get_inbox(self) -> list[dict]
    def list_pages(self) -> list[dict]
    def search(self, query) -> list[dict]
    
    # Fast reads — bypass HTTP, go direct to DB
    def db_query(self, sql, params=None) -> list[dict]
    def get_today_tasks(self) -> list[dict]
    def get_overdue_tasks(self) -> list[dict]
```

Fast reads (`get_today_tasks`, `get_overdue_tasks`, `search`) use `docker exec the-docket-db psql` under the hood for zero-overhead responses. Writes always go through the API.

**`scripts/add_task_to_page.py`** — cleaned up to use `DocketClient` instead of raw urllib.

### Phase 0 delivery

- Daedalus implemented the endpoint files and middleware change.
- Hermes installed the shared client and inbox-processing skill.
- Docket verification completed; see the 2026-11-17 DEVLOG entry.

---

## Phase 1: Hermes daily operations

The current live workflow is confirmation-first and is implemented by the installed Hermes skills:

**A) Hourly inbox sweep** (cron, `docket-inbox-sweep`)

1. GET `/api/hermes/inbox` — tasks with no page AND (no due_date OR no commitment_level)
2. For each task, Hermes applies simple rules:
   - If content mentions a known project → suggest that page
   - If content contains date language → suggest that date
   - If content is past-due or urgent-sounding → suggest `must` commitment
3. Hermes does NOT auto-apply — it presents a suggestion and waits for Dave's confirmation.

**B) Context injection**

When Dave asks "what's on today?" or similar, Hermes reads:
- `GET /api/hermes/inbox` — unprocessed count
- Direct DB: today's tasks, overdue count
- Direct DB: tasks by page (for project context)

**C) Task processing on command**

Dave says "process my inbox" → Hermes reads inbox tasks one by one → makes suggestions → Dave confirms or adjusts.

---

## Phase 2: Trello sync (optional, separate addition)

### Problem

Dave's larger projects live in Trello. Small personal tasks live in the Docket. They're disconnected — project context doesn't flow into the daily view.

### Sync model

Trello **writes to** Docket, not the other way. One-way sync:

```
Trello board → Hermes poll → Docket tasks
```

- Hermes polls key Trello boards/lists periodically
- Cards in "In Progress" or "This Week" lists become Docket tasks
- Cards in "Backlog" become Docket "someday" or "could" tasks
- Card title becomes task content, due date if set, description as next_action
- Link back to Trello card in the task content so Dave can open it
- Poll interval: configurable per board (daily for weekly projects, hourly for active sprints)

### Implementation

- Trello API key + token in `~/.hermes/trello_credentials.json`
- PowerShell or Python script (`trello_to_docket.py`) that:
  1. Fetches cards from configured boards/lists
  2. Compares with existing Docket tasks (by Trello card ID stored in a metadata field)
  3. Creates new Docket tasks for cards that don't exist yet
  4. Updates existing Docket tasks when Trello cards change
- Cron: `docket-trello-sync`

### What it would need from the Docket

- A metadata/tag field on tasks where Hermes can store the Trello card ID (for dedup)
- The existing `/api/hermes/tasks` POST endpoint is sufficient — just add a `hermes_meta` JSON field or similar for tracking

### Alternative: Trello → Docket link page

Could also build a simple Docket page with a "Link Trello card" input and a button that opens Trello. Less automation, more intentional. But the polling approach is more hands-off.

---

## Phase 3: Browser quick-capture (optional, separate addition)

### Problem

Dave works on a Windows work PC with Vivaldi. When he finds something work-related that needs to become a Docket task, the path is: open phone → open Docket → type it. Friction.

### Vivaldi approach

**Option A: Bookmarklet** (simplest, no extension needed)

```javascript
javascript:void(open('https://docket.dcplaskett.com/capture?text='+
  encodeURIComponent(window.getSelection().toString() || document.title)+
  '&url='+encodeURIComponent(location.href)));
```

- Opens the Docket `/capture` page with pre-filled text
- Requires session auth (already logged into Docket in another tab)
- Zero install, works on any browser

**Option B: Vivaldi web panel**

- Add `https://docket.dcplaskett.com/capture` as a web panel
- Opens as a sidebar, always available
- Text still needs to be typed or dictated

**Option C: Dedicated Hermes capture endpoint** (for when you want Hermes to route it)

```
POST docket.dcplaskett.com/api/hermes/capture
X-Hermes-Api-Key: <key>
Content-Type: application/json

{"text": "task content", "source_url": "https://...", "source_title": "..."}
```

- Creates an Inbox task via the Hermes API
- Would need the Hermes API key in the browser — not ideal
- Better as a server-side route through Hermes itself

**Recommendation:** Start with the bookmarklet (Option A). Zero infra, works immediately once Phase 0 is live, and the `/capture` page already exists. If it proves useful but too limited, graduate to Option C.

---

## Delivery sequence

```
Phase 0 (Docket plumbing + Hermes client) ✅
    ↓
Phase 1 (Hermes daily ops — inbox sweep, context, task processing) 🟡 operational
    ↓
Phase 2 (Trello sync) — only if Trello is still active
Phase 3 (Browser capture bookmarklet) — only if needed
```

Phases 2 and 3 are independent and can be done in either order, or not at all.
