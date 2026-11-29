@AGENTS.md

# Petal — Task Manager

## Overview

Petal is a standalone, all-in-one task manager for macOS
built on the frosted-glass look (`.claude/skills/frosted-glass`). It combines a kanban board, a
scratchpad to-do list, a Focus timer and a homepage summary of the day that updates as to-dos
are checked off and board tasks reach Done.

The end goal is an executable macOS application (`dist/Petal.app`, plus `dist/Petal.dmg`).

## Features

Treat this list as the current product. When you add or change a feature, update this list,
the README's feature list and `CHANGELOG.md` together.

- **Welcome** (first launch, and after Reset): a full page in three steps:
  1. **language** (defaulting to the Mac's), so the rest of the welcome is already in it;
  2. **colour theme**: a preset swatch or a custom colour from the in-app picker, previewed live;
  2. **colour theme**: a preset swatch or a custom colour from the in-app picker, previewed live;
  3. **name**, which is optional ("lovely" if left blank).
  "Skip for now" on step 1 finishes with the defaults. The starter columns are renamed into
  the chosen language if they haven't been edited.
- **Homepage**
  - "Good morning/afternoon/evening/night, {name}." at the top. The greeting language rotates
    daily through en → es → ko → tl → it → pt → zh. It can be fixed, or overridden "just for
    today", in Settings.
  - The background is a soft wash of the theme colour. It can darken with the time of day.
  - **Cute touches** (on by default; off with the toggle or Reduce Motion) follow the four
    times of day: a sleepy sun and drifting petals in the morning, a butterfly in the
    afternoon, fireflies in the evening, a dozing moon and stars at night. Ticking something
    off bursts petals. Preview any time of day with `?tod=morning|afternoon|evening|night`.
  - **Today** panel: board tasks due today or overdue, plus open to-dos. Tasks moved to Done
    and to-dos checked off disappear, and there's a quick-add field. Clicking a task opens it
    on the board; clicking a to-do edits its text in place.
  - Lists on Home, To-do and Archived share one hover: a soft full-width pill
    (`--surface` at 60%).
  - **Upcoming** panel (next 7 days): a count, a one-line summary, a collapsible day-by-day
    bar chart (the preference is kept in localStorage), then tasks grouped by day.
- **To-do**: add, edit, reorder, delete and check off items. Open items carry over to the next
  day. Checked items are archived, with an "Archived" link to them.
- **Board** (kanban)
  - Editable columns, starting as "Not Started", "In Progress", "Done". Columns can be added,
    renamed, recoloured (the header dot, via the shared colour picker), deleted (after an
    "are you sure?" that says where its tasks go) and reordered. There is always exactly one
    Done column (the starter "Done"); it can be renamed, recoloured and moved, but not deleted
    or swapped for another (`PATCH /api/columns/{id}` takes only `name` and `color`).
  - Drag and drop for both tasks and columns (dnd-kit). Done tasks move to Archived after
    24 hours in the Done column.
  - **Date order**: in working columns, dated tasks sit on top, soonest (overdue) first;
    undated ones keep their drag order below. Dragging only reorders undated cards. The Done
    column keeps drop order. The server (`ordering.by_due_date`) and the board sort the same way.
  - **Search and Filter** above the board, on one row (always shown, in the panes' Light/Dark colours):
    "Search board" matches titles only; the **Filter** popup ticks tags (any of them, or
    "No tag"), with a tag search that offers to create a missing tag, and is where tags are
    renamed, recoloured and deleted.
    Clears on leaving the board.
  - **Archive now**: tasks in Done can be archived straight away (a button on the card, and
    in the task window), via `POST /api/tasks/{id}/archive`.
  - Card titles wrap and clamp to two lines with "…"; tags go on their own line below.
  - A task has:
    - a title;
    - **rich notes**: a WYSIWYG Tiptap editor saved as Markdown, with a preview and an edit
      view, headings, lists, checklists and inline-editable links;
    - a due date;
    - **tags** (any colour), under the title, added through a "+ Tag" popup (tick existing
      ones or type to create); shown under the title on the card;
    - optional **subtasks**, with progress shown on the card. Each subtask can have its own
      **checklist** (square ticks; subtasks keep round ones), collapsed under it (open state
      remembered in localStorage). A subtask with a checklist is done exactly when all its
      items are;
    - attachments of any file, up to 25 MB each.
  - Saving: everything except the notes saves automatically. The notes have their own
    Save/Cancel, and closing the task keeps a notes draft.
  - The task window can be dragged by the grip along its top (double-click re-centres); it
    opens centred each time.
  - Attachment viewer: images, PDFs, .docx and text/code files open in the app; anything else
    downloads.
- **Focus**
  - Timer modes:
    - Pomodoro: 25/5, with a 15-minute long break every 4 sessions, all adjustable, with
      optional auto-start.
    - Count-up: suggests a break of about 1 minute per 5 minutes of focus.
  - Ambient sounds generated with Web Audio: rain, raindrops, waves, soft noise.
  - A chime and a notification when time is up, and today's total.
  - The timer keeps running across pages (as a mini pill) and survives a relaunch.
- **Archived** (`/archived`; `/completed` redirects): archived to-dos and tasks, which can be
  restored or deleted forever. The tasks list has no buttons: an archived task opens a
  read-only preview (tags under the title, notes, subtasks and checklists, viewable
  attachments), whose Restore to board and Delete forever each need a second tap.
- **Reminders**: at 09:00 and 18:00 (adjustable, or off), but only when something is open.
- **Settings** (a sheet opened from the bottom-right button):
  - name, interface language and greeting language;
  - colour theme: Blush rose, Sage, Navy, Black, or **Custom** (an in-app hue and
    saturation/brightness picker, `components/ui/color-picker.tsx`). Deep custom colours get
    the dark background. Older themes (Lavender, Peach, Plum, Forest) show as their custom colour;
  - **logo**: Flower (the default), Bunny, Butterfly or Bow. It is drawn in the theme accent
    and shown in the nav, which displays the logo only, with no "Petal" wordmark;
  - light, dark or system appearance; darken with the time of day; cute touches;
  - Focus preferences and reminders;
  - Reset, behind an "are you sure?" step; it deletes everything and returns to the welcome;
  - the app version is shown at the bottom.
- **Languages**: the whole interface is translated into en, es, ko, tl, it, pt and zh.

## Technical design

- **Backend** in `backend/`: a uv project using FastAPI with SQLModel on SQLite. It serves
  `/api/*` and the static frontend.
  - **Run it**: `scripts/start.sh` serves the backend at http://localhost:8000.
  - **Packaging**: `backend/src/petal/desktop.py` is the .app shell. It runs uvicorn on a
    private port (it prefers 47326) inside a pywebview window.
  - **Data**:
    - Location: `PETAL_DATA_DIR` (in the .app, `~/Library/Application Support/Petal`).
      Deleting the app keeps the data.
    - Backups: on a version upgrade the database is backed up first
      (`backend/src/petal/versioning.py`).
  - **Schema changes**: `create_all` only creates missing tables. A new column on an existing
    table must also be added to `_ADDED_COLUMNS` in `backend/src/petal/db.py`.
  - **Settings fields**: add them to `Settings`, `SettingsRead` and `SettingsUpdate` (using a
    `Literal` type for choices) in `models.py`, and to `Settings` in `frontend/lib/api.ts`.
- **Frontend** in `frontend/`: Next.js 16 as a static export, Tailwind v4, SWR, dnd-kit and
  Tiptap. Read `AGENTS.md`, since this Next.js differs from older versions.
  - **Strings** live in `frontend/lib/i18n/`. `en.ts` is the typed source of truth, and every
    new key must be added to all 7 languages.
  - **Themes**: a preset is a CSS block in `app/globals.css` plus an entry in `lib/themes.ts`.
    A custom colour (`settings.accent_color`) sets `--pick` on `<html>`, and the
    `[data-theme="custom"]` / `"custom-deep"` blocks derive the accents from it with relative
    colour syntax.
  - **Logos**: `components/petal-mark.tsx`, using `var(--accent)` and `var(--accent-deep)`
    so they follow the theme.
- **Scripts** in `scripts/`:

```bash
scripts/start.sh    # start (Docker, http://localhost:8000)
scripts/stop.sh     # stop
scripts/package.sh  # package to dist/Petal.app (add --dmg for dist/Petal.dmg)
scripts/dev.sh      # hot-reloading dev: API :8000, Next.js :3000
```

- **Docker**: the `Dockerfile` builds the frontend with Node, then serves everything with
  Python on :8000.

## Design rules (frosted glass)

- **Colour**: panes use the glass classes in `globals.css`. Text uses `--ink` and `--ink-2`,
  and the accent is reserved for actions and selection.
- **Type**: text is 15px or larger, with weight 500 or more on glass and at most four text
  sizes per frame. The one exception: board card details (tags, due date, subtask and
  attachment counts) are 13px, a step below the card title.
- **Layout**: pane padding is 32px, and controls are capsules.
- **Menus and popups** inside a pane use `.menu-solid`; never nest a `backdrop-filter`.
- **Focus outline**: closing a popup with the mouse must not leave a focus outline (see
  `lib/use-dismiss.ts`). Closing with the keyboard still shows it.

## Working conventions

- **Versioning**: the version lives in `backend/pyproject.toml`. Every change goes into
  `CHANGELOG.md` under the section for the current version in `pyproject.toml` (a commit or
  build doesn't close a version; the user decides when to bump it, and the new version then
  gets its own section).
- **Tests**:
  - `cd backend && uv run pytest`
  - `cd frontend && npx tsc --noEmit && npx eslint app components lib`
  - UI changes are checked with Playwright against a scratch server.
- **Ports**:
  - 8000 and 3000 may be in use by other projects, so test on another port, such as 8020.
    Always give it a scratch `PETAL_DATA_DIR` and set `PETAL_NO_AGENT=1`.
  - The user runs their real Petal.app on port 47326. Never send write requests there.
  - When testing `dist/Petal.app`, first hold 47326 with a dummy socket if it is free; a copy
    on 47326 would share the real app's WebKit storage. Then find the test copy's own port
    from its PID.
- **Security**: Petal has no login, so its server must stay local. `security.py` (LocalOnly
  middleware) accepts only local `Host` names and refuses state-changing requests whose
  `Origin` is another site; keep new endpoints behind it and never bind to `0.0.0.0` outside
  Docker (which `start.sh` publishes on `127.0.0.1` only). Tests in `tests/test_security.py`.
- **Commits**: only commit when asked.
