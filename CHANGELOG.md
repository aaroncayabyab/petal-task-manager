# Changelog

What changed in each version of Petal, newest first. The version is set in
`backend/pyproject.toml` and shown at the bottom of Settings.

## 0.3.0 — 2026-11-29

### Added
- **Pick any colour.** Settings → Colour theme now has four presets (Blush rose, Sage, Navy,
  Black) and **Custom**, which opens a colour picker right in Petal: a shade pad, a hue
  slider and a hex field, previewed live. Deep colours give Petal a dark background, like
  Navy. The welcome offers the same choice.
- **Tags.** Give tasks coloured tags from the **+ Tag** button under a task's title: a small
  popup to tick tags on and off, or type a new name to create one. Tags show under the title
  on board cards. Rename, recolour or delete them from the board's **Filter** menu.
- **Search and filter the board.** **Search board** finds tasks by title, and **Filter**
  shows tasks with any of the tags you tick (or with **No tag**), with a search for long tag
  lists that can also create a tag that doesn't exist yet. The filter clears when you leave
  the board, and moving cards between columns still works while it's on.
- **Open Today's items.** On the homepage, click a task in Today to open it on the board, or
  click a to-do to edit it right there.
- **Archive now.** Tasks in Done can skip their day there: use the archive button on the
  card, or **Archive now** in the open task.
- **Checklists inside subtasks.** Each subtask can have its own checklist, tucked under it
  and opened with the arrow (Petal remembers which ones you left open). Ticking the last item
  ticks the subtask, and ticking the subtask ticks its whole checklist. Checklist lines have
  small square ticks, so they read apart from the round subtask ticks.
- **Column colours.** Each column's ⋯ menu has **Colour**, to change the dot in its header
  (or go back to the theme colour).
- **Open archived tasks.** Click a task in Archived to see it as it was (notes, subtasks,
  tags and attachments) without changing it. Restore it to the board, or delete it for good,
  from there (each asks for a second tap); the Archived list itself just lists them.

### Changed
- **Completed is now Archived**, in the menu, the page, the board's hints and the To-do
  page's **Archived** link. Old links to Completed still work.
- **Rows highlight the same way everywhere.** Hovering an item in Today, Upcoming, To-do or
  Archived shows the same soft pill.
- **Dated tasks rise to the top.** In each working column, tasks with a due date sit on top,
  soonest first (overdue ones first of all), and undated tasks keep your order below them.
  Dragging rearranges undated tasks; a dated one settles into its date's place. Done keeps
  the order you dropped tasks in.
- **Move the task window.** Drag the grip at the top of an open task to slide it aside and
  see the board behind it (double-click the grip to centre it again). Each task opens
  centred.
- **Deleting a column asks first**, and says where its tasks will go.
- **One Done column.** "Use as Done column" is gone from the column menu: the Done column is
  always there, and you can rename it like any other. (The API no longer lets a column be made
  the Done column; older clients asking for it are ignored.)
- **Tidier board cards.** Cards no longer show a preview of the notes, just the title, tags,
  due date and progress. Open the task to read its notes.
- **Long titles stay on their card.** Titles wrap (even one very long word) and end in "…"
  after two lines; the open task shows the whole title.
- Lavender, Peach, Plum and Forest are no longer presets. If you used one, Petal keeps the
  same colour as a custom colour, so nothing changes.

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
