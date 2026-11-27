# Changelog

What changed in each version of Petal, newest first. The version is set in
`backend/pyproject.toml` and shown at the bottom of Settings.

## 0.2.0 — 2026-11-27

### Added
- **Rich task notes.** Notes show as a formatted preview; click them (or **Edit notes**) to
  edit with a toolbar for text style (Normal, Heading 1–3), bold, italic, strikethrough,
  code, bulleted and numbered lists, checklists, quotes, links, undo and redo. Shortcuts:
  ⌘B, ⌘I, ⌘K (link), ⌘Z, and ⌘↩ to save. Notes are saved as Markdown, so existing notes
  open as they were.
- **Links in notes.** Links in the preview open in your browser. While editing, a small popup
  under the link lets you open it, edit its title and address right there, or unlink it.
  Pasted addresses become links automatically, and `example.com` gets `https://` added.
- **Subtasks.** Tasks can have their own optional checklist of steps: add, check off, rename
  and delete them right in the task, with a progress bar. Board cards show progress
  (e.g. 1/3).
- **Raindrops**, a new Focus sound: soft, sparse drops on a window, gentler than Rain.
- **Choose your logo** in Settings → Logo: the Flower, a Bunny, a Butterfly or a Bow. Each
  one is drawn in your colour theme and shows in the menu bar and around the app.

### Changed
- **Tasks save as you go.** The title, due date, subtasks and attachments save straight away;
  the notes have their own **Save notes** (and Cancel). The task's button is now just
  **Done**, and closing a task while editing its notes keeps what you typed.
- **Upcoming, redesigned.** The homepage panel leads with how many tasks are due in the next
  7 days, then a strip showing which days they fall on (which you can hide, and Petal
  remembers), then the tasks grouped by day.
- The Today and Upcoming panels share the same size, spacing and text sizes, and fit
  smaller windows without being cut off.
- Hovering over an Upcoming task highlights it with a rounded pill.
- Board cards show notes as plain text (no formatting symbols).
- **Welcome asks your language first**, then a colour theme, then your name, so the whole
  welcome is in your language from the first step. The name is now optional.
- The menu bar shows just the logo, without the word "Petal".

### Fixed
- Dragging a board column no longer flickers when you drop it.
- Closing a task (or any popup) with the mouse no longer leaves an outline around the card
  you opened. Closing with Escape still shows it, so keyboard users can see where they are.

### Security
- **Other websites can no longer change your data.** A web page open in Safari could send
  requests to Petal's local server (for example, resetting everything). Petal now refuses any
  change that doesn't come from Petal itself, and only answers to `127.0.0.1` / `localhost`,
  which also blocks DNS-rebinding tricks that could have read your tasks.
- `scripts/start.sh` now publishes the Docker container on this Mac only (`127.0.0.1`), not to
  everyone on your network.

## 0.1.0 — 2026-11-27

The first shareable version.

- **Home:** a greeting that follows the time of day (in seven languages, rotating daily or
  fixed), today's to-dos and due tasks, and an **Upcoming** panel for the week ahead.
- **To-do:** add, edit, check off and delete; open items carry over to the next day;
  finished items move to **Completed**.
- **Board:** editable columns, drag and drop, due dates, notes and attachments (with viewers
  for images, PDFs, Word documents and text). Tasks in Done move to Completed after 24 hours.
- **Focus:** Pomodoro and count-up timers, ambient sounds, a chime and a mini timer on
  every page.
- **Reminders:** morning and evening notifications, even while Petal is closed.
- **Settings:** name, language, eight colour themes (four light, four dark), light/dark
  mode, darkening with the time of day, cute animations, focus and reminder options, and
  Reset.
- **Updates:** the database is backed up automatically the first time a new version opens.
