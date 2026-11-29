# Petal ✿

A cosy all-in-one task manager: a time-of-day homepage, a scratchpad to-do list and a
kanban board, all on frosted glass over a soft wash of your theme colour, with little touches that follow the
time of day.

## Screenshots

| | |
|---|---|
| ![Welcome screen: a three-step setup asking for your language, colour theme and name](docs/screenshots/welcome.png) | ![Home screen: a greeting in the day's language, today's tasks and to-dos, and the upcoming week](docs/screenshots/home.png) |
| **Welcome**: language, theme and name in three quick steps. | **Home**: today's to-dos and due tasks beside the week ahead. |
| ![Board screen: kanban columns with due dates and subtask progress on each card](docs/screenshots/board.png) | ![Focus screen: a Pomodoro timer with ambient sound choices](docs/screenshots/focus.png) |
| **Board**: drag-and-drop columns with due dates, notes and subtasks. | **Focus**: a Pomodoro or count-up timer with gentle ambient sounds. |

## Run it

| | |
|---|---|
| `scripts/start.sh` | Build and run in Docker at http://localhost:8000 (`PORT=8080` to change). Data persists in the `petal-data` volume. Only reachable from this Mac. |
| `scripts/stop.sh` | Stop the container (data is kept). |
| `scripts/package.sh` | Build **`dist/Petal.app`**, a native macOS app needing no Docker or Node. Add `--dmg` for a disk image. Data lives in `~/Library/Application Support/Petal`. |
| `scripts/dev.sh` | Hot-reloading dev: API on :8000, Next.js on :3000 (`API_PORT` / `WEB_PORT` to change). |

The packaged app is ad-hoc signed, so on first launch right-click → **Open**.

## Sharing updates

Petal keeps its data outside the app, so replacing Petal.app with a newer one keeps every
to-do, task and setting, and the database upgrades itself on launch.

1. Bump `version` in `backend/pyproject.toml` (shown at the bottom of Settings and in Finder).
2. Add a section for it at the top of [CHANGELOG.md](CHANGELOG.md): what was added, changed
   and fixed, in plain words for the people you share it with.
3. `scripts/package.sh --dmg`, then share `dist/Petal.dmg`.
4. Recipients quit Petal, drag the new one into Applications and choose **Replace** (then
   right-click → Open once, as it isn't notarised).

The first launch of a new version copies the database to
`~/Library/Application Support/Petal/backups/` first (the last 5 are kept), so an update can
always be rolled back.

## Uninstalling

Deleting Petal.app leaves its data behind (so reinstalling brings everything back):

| What | Where |
|---|---|
| To-dos, tasks, attachments, focus history, settings, backups | `~/Library/Application Support/Petal/` |
| Remembered theme, language and running timer | `~/Library/WebKit/app.petal.taskmanager/` |
| The background reminder job | `~/Library/LaunchAgents/app.petal.reminders.plist` |

To remove Petal completely: Settings → **Reset**, turn **Reminders** off, quit, then delete
the app (or delete the three locations above).

## Security

Petal has no login: it trusts whoever can reach its server, so it only listens on this Mac
(`127.0.0.1`). `backend/src/petal/security.py` also refuses requests addressed to any other
host name (DNS rebinding) and any data change sent from another website (cross-site requests).
To reach a Docker copy from another device, publish the port yourself and list its host name
in `PETAL_ALLOWED_HOSTS`, knowing anyone who can reach it can read and change everything.

## How it fits together

```
frontend/   Next.js 16 static export (output: "export"), Tailwind v4, dnd-kit, SWR
backend/    uv + FastAPI + SQLModel/SQLite; serves /api/* and the built frontend
  src/petal/desktop.py   the .app: uvicorn on a private port + a pywebview (WebKit) window
packaging/  app icon (SVG source + .icns)
Dockerfile  two stages: Node builds the frontend, Python serves everything on :8000
```

- **Background**: a soft wash of your colour theme on every page, airy in Light and a
  little richer in Dark (where the panels also switch to dark glass).
- **Cute touches** (Settings, on by default): small, slow things that follow the time of
  day: a sleepy sun and drifting petals in the morning, a butterfly in the afternoon,
  fireflies in the evening, a dozing moon and twinkling stars at night, plus a petal burst
  when you tick something off. Off with the toggle or with Reduce Motion. Preview any time
  of day with `/?tod=night`.
- **Focus**: a Pomodoro timer (25/5 with a 15-minute long break every 4 sessions, all
  adjustable in Settings, optional auto-start) and a Count-up stopwatch that offers a break
  of about 1 minute per 5 focused. Set an intention ("I will focus on…") or pick a to-do or
  board task and check it off from there. Today's focus time is tracked; a soft chime and a
  notification mark the end of each session; rain, raindrops, waves or soft noise (generated in the app)
  can play while you focus. The timer keeps running on other pages (a small pill top-right)
  and survives relaunching.
- **Reminders**: at 9:00 and 18:00 (adjustable, or off) Petal sends a gentle notification if
  any to-dos or board tasks are open; one each per day, caught up if Petal opens a little
  later. They need Petal to be running.
- **Notifications** in the Mac app come from Petal itself (macOS asks permission the first
  time). In a browser they use web notifications.
- **Settings** open from the button in the bottom-right corner.
  Preview any of them with `/?tod=night`. The greeting changes language every day, cycling
  English → Spanish → Korean → Tagalog → Italian → Portuguese → Chinese (turn rotation off
  for a fixed language, or pick one just for today in Settings). Languages live in
  `frontend/lib/greetings.ts`.
- **Welcome**: a full-page welcome on first launch asks your language first
  (defaulting to your Mac's), then a colour theme (a preset or any colour you pick), then
  your name (optional).
- **Reset** (Settings): after an "are you sure?" prompt, deletes all to-dos, tasks, columns,
  attachments and settings, and returns to the welcome screen.
- **Languages**: the whole interface is available in English, Español, 한국어, Tagalog,
  Italiano, Português and 中文 (Settings → Language). Strings live in `frontend/lib/i18n/`,
  with `en.ts` as the typed source of truth, so a missing translation is a type error.
- **To-do**: open items persist, so they carry over each day. Checked items go to Archived.
- **Board**: editable columns, each with its own dot colour (deleting one asks first); tasks
  have rich notes (saved as Markdown, with a preview and an editor), a due date, tags,
  optional subtasks (each with an optional, collapsible checklist) and attachments (any file,
  25 MB each). Everything but the notes saves as you go. Dated tasks sit at the top of their
  column, soonest first. Search titles and filter by tags (Filter) above the board. The open
  task's window can be dragged aside by its grip. Tasks move to Archived automatically after
  24 hours in the Done column, or straight away with Archive now.
- **Archived**: finished to-dos and tasks; an archived task opens read-only, to restore or
  delete for good.
- **Attachment viewer**: images, PDFs, Word (.docx) and text files (.txt, .md, .csv, .json,
  code, and .html shown as source) open in-app; ← → steps through a task's files. Everything
  else downloads. Files live in `attachments/` next to `petal.db` in the data folder.
- **Settings**: name, language, greeting language, colour theme (Blush rose, Sage, Navy, Black,
  or a custom colour from the in-app picker; deep colours get a dark background), logo (Flower, Bunny, Butterfly, Bow; drawn in
  `frontend/components/petal-mark.tsx`), light/dark/system, darken with the time of day,
  cute touches, Focus, reminders, and Reset.
  Add a preset theme with one CSS block in `frontend/app/globals.css` plus an entry in
  `frontend/lib/themes.ts`; custom colours use the `[data-theme="custom"]` blocks there.

## Tests

```bash
cd backend && uv run pytest
cd frontend && npx tsc --noEmit && npx eslint app components lib
```

