"use client"

import { Markdown } from "@tiptap/markdown"
import { TaskItem, TaskList } from "@tiptap/extension-list"
import { Placeholder } from "@tiptap/extensions"
import {
  EditorContent,
  useEditor,
  useEditorState,
  type Editor,
} from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import {
  Bold,
  ChevronDown,
  Code,
  ExternalLink,
  FileText,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Pencil,
  Quote,
  Redo2,
  Strikethrough,
  Trash2,
  Undo2,
  Unlink,
  type LucideIcon,
} from "lucide-react"
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"

import { useT } from "@/lib/i18n"
import { normaliseUrl } from "@/lib/links"
import { cn } from "@/lib/utils"

/**
 * Task notes: a WYSIWYG editor (Tiptap) that saves Markdown, so notes stay readable plain
 * text and older notes (and their links) load as they were.
 *
 * Frosted glass: the editor sits on the dialog's one pane and is drawn with its solid
 * `.surface` fill, hairlines and ink; menus are solid too. Nothing here blurs, since a
 * backdrop-filter inside a pane renders flat.
 */
export function TaskNotes({
  value,
  onSave,
  onDraft,
  readOnly,
}: {
  value: string
  onSave?: (markdown: string) => Promise<unknown>
  /** The unsaved notes while editing (null otherwise), so closing the task can keep them. */
  onDraft?: (markdown: string | null) => void
  /** Only the formatted preview, with working links (archived tasks). */
  readOnly?: boolean
}) {
  const t = useT()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [linkForm, setLinkForm] = useState<LinkDraft | null>(null)
  const frame = useRef<HTMLDivElement>(null)
  const draft = useRef(onDraft)
  useEffect(() => {
    draft.current = onDraft
  })

  const editor = useEditor({
    immediatelyRender: false, // the page is prerendered; build the editor on the client
    editable: false, // starts as the preview; clicking it switches to editing
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        codeBlock: false,
        horizontalRule: false,
        underline: false, // Markdown has no underline
        link: {
          openOnClick: false,
          autolink: true,
          linkOnPaste: true,
          defaultProtocol: "https",
          HTMLAttributes: { target: "_blank", rel: "noopener noreferrer" },
        },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Placeholder.configure({
        placeholder: t.task.notesPlaceholder,
        showOnlyWhenEditable: false,
      }),
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: {
        class: "notes-prose px-4 py-3 outline-none",
        "aria-labelledby": "notes-label",
      },
    },
    onUpdate: ({ editor }) => {
      if (editor.isEditable) draft.current?.(toMarkdown(editor))
    },
  })

  // Keep the preview in step with the saved notes.
  useEffect(() => {
    if (editor && !editing && toMarkdown(editor) !== value)
      editor.commands.setContent(value, {
        contentType: "markdown",
        emitUpdate: false,
      })
  }, [editor, editing, value])

  const startEditing = (at?: { x: number; y: number }) => {
    if (!editor || readOnly) return
    // Where the click landed, measured before the toolbar appears and shifts the text.
    const pos = at && editor.view.posAtCoords({ left: at.x, top: at.y })?.pos
    editor.setEditable(true)
    setEditing(true)
    // Focus now, not on the next frame (Tiptap's focus() waits one): the button that started
    // editing disappears in this render, and focus must already be in the editor by then.
    editor.view.focus()
    editor.commands.setTextSelection(pos ?? editor.state.doc.content.size)
  }
  const finish = () => {
    editor?.setEditable(false)
    setEditing(false)
    setLinkForm(null)
    draft.current?.(null)
  }
  const save = async () => {
    if (!editor || saving) return
    setSaving(true)
    try {
      await onSave?.(toMarkdown(editor))
      finish()
    } finally {
      setSaving(false)
    }
  }
  const cancel = () => {
    editor?.commands.setContent(value, {
      contentType: "markdown",
      emitUpdate: false,
    })
    finish()
  }
  const latest = useRef({ save, cancel })
  useEffect(() => {
    latest.current = { save, cancel }
  })

  const openLinkForm = () => {
    if (!editor) return
    if (editor.isActive("link"))
      editor.chain().focus().extendMarkRange("link").run()
    const { from, to } = editor.state.selection
    const url = editor.isActive("link")
      ? (editor.getAttributes("link").href as string)
      : ""
    setLinkForm({
      title: editor.state.doc.textBetween(from, to, " "),
      url,
      existing: !!url,
    })
  }

  const empty = !value.trim()

  return (
    <section className="flex flex-col gap-2">
      <div className="flex min-h-10 items-center justify-between gap-2">
        <span
          id="notes-label"
          className="flex items-center gap-2 text-[15px] font-semibold"
        >
          <FileText size={16} strokeWidth={2.4} /> {t.task.notes}
        </span>
        {!editing && !readOnly && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()} // keep focus free for the editor
            onClick={() => startEditing()}
            className="btn-ghost inline-flex h-10 items-center gap-2 rounded-full px-4 text-[15px] font-semibold"
          >
            <Pencil size={15} strokeWidth={2.4} />{" "}
            {empty ? t.task.addNotes.replace("…", "") : t.task.editNotes}
          </button>
        )}
      </div>

      <div
        ref={frame}
        className={cn(
          "surface relative rounded-[24px]",
          editing && "ring-2 ring-[var(--ink)]",
          !editing &&
            !readOnly &&
            "cursor-text transition-colors hover:bg-[var(--surface-hover)]"
        )}
        // Preview: a click edits at that spot, except on a link, which opens it.
        onClick={(e) => {
          if (editing || (e.target as HTMLElement).closest("a")) return
          startEditing({ x: e.clientX, y: e.clientY })
        }}
        onKeyDown={(e) => {
          if (!editing) return
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
            e.preventDefault()
            void latest.current.save()
          }
        }}
      >
        {editing && editor && <Toolbar editor={editor} onLink={openLinkForm} />}
        <EditorContent
          editor={editor}
          className={cn(editing ? "min-h-32" : "max-h-72 overflow-y-auto")}
        />
        {editing && editor && (
          <LinkPopover
            editor={editor}
            frame={frame}
            form={linkForm}
            onEdit={openLinkForm}
            onCloseForm={() => setLinkForm(null)}
          />
        )}
        {editing && (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--hairline)] px-3 py-2.5">
            <button
              type="button"
              onClick={cancel}
              className="btn-ghost h-10 rounded-full px-4 text-[15px] font-semibold"
            >
              {t.settings.cancel}
            </button>
            <button
              type="button"
              onClick={() => void save()}
              disabled={saving}
              title={`${t.task.saveNotes} (⌘↩)`}
              className="btn-solid h-10 rounded-full px-5 text-[15px] font-semibold disabled:opacity-60"
            >
              {t.task.saveNotes}
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

/** The editor's Markdown, with trailing blank lines trimmed ("" when empty). */
const toMarkdown = (editor: Editor) => {
  const md = editor.getMarkdown()
  return md.trim() ? md.replace(/\s+$/, "") : ""
}

type LinkDraft = { title: string; url: string; existing: boolean }

// ---------- toolbar ----------

const STYLES = ["normal", "h1", "h2", "h3"] as const
type Style = (typeof STYLES)[number]

function Toolbar({ editor, onLink }: { editor: Editor; onLink: () => void }) {
  const t = useT()
  const e = t.task.editor
  const s = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      style: (ed.isActive("heading", { level: 1 })
        ? "h1"
        : ed.isActive("heading", { level: 2 })
          ? "h2"
          : ed.isActive("heading", { level: 3 })
            ? "h3"
            : "normal") as Style,
      bold: ed.isActive("bold"),
      italic: ed.isActive("italic"),
      strike: ed.isActive("strike"),
      code: ed.isActive("code"),
      bullet: ed.isActive("bulletList"),
      ordered: ed.isActive("orderedList"),
      task: ed.isActive("taskList"),
      quote: ed.isActive("blockquote"),
      link: ed.isActive("link"),
      undo: ed.can().undo(),
      redo: ed.can().redo(),
    }),
  })
  const run = () => editor.chain().focus()
  const setStyle = (style: Style) =>
    style === "normal"
      ? run().setParagraph().run()
      : run()
          .setHeading({ level: Number(style[1]) as 1 | 2 | 3 })
          .run()

  return (
    <div
      role="toolbar"
      aria-label={e.toolbar}
      className="flex flex-wrap items-center gap-0.5 border-b border-[var(--hairline)] px-2 py-1.5"
    >
      <Menu
        label={e.textStyle}
        trigger={
          <span className="min-w-[88px] text-left">{e.styles[s.style]}</span>
        }
        items={STYLES.map((st) => ({
          label: e.styles[st],
          active: s.style === st,
          onSelect: () => setStyle(st),
          className: {
            normal: "",
            h1: "text-[22px] font-semibold",
            h2: "text-[19px] font-semibold",
            h3: "font-semibold",
          }[st],
        }))}
      />
      <Divider />
      <Tool
        icon={Bold}
        label={e.bold}
        shortcut="⌘B"
        active={s.bold}
        onClick={() => run().toggleBold().run()}
      />
      <Tool
        icon={Italic}
        label={e.italic}
        shortcut="⌘I"
        active={s.italic}
        onClick={() => run().toggleItalic().run()}
      />
      <Menu
        label={e.moreFormats}
        compact
        items={[
          {
            icon: Strikethrough,
            label: e.strike,
            active: s.strike,
            onSelect: () => run().toggleStrike().run(),
          },
          {
            icon: Code,
            label: e.code,
            active: s.code,
            onSelect: () => run().toggleCode().run(),
          },
        ]}
      />
      <Divider />
      <Tool
        icon={List}
        label={e.bullets}
        active={s.bullet}
        onClick={() => run().toggleBulletList().run()}
      />
      <Tool
        icon={ListChecks}
        label={e.checklist}
        active={s.task}
        onClick={() => run().toggleTaskList().run()}
      />
      <Menu
        label={e.moreLists}
        compact
        items={[
          {
            icon: ListOrdered,
            label: e.numbers,
            active: s.ordered,
            onSelect: () => run().toggleOrderedList().run(),
          },
          {
            icon: Quote,
            label: e.quote,
            active: s.quote,
            onSelect: () => run().toggleBlockquote().run(),
          },
        ]}
      />
      <Divider />
      <Tool
        icon={Link2}
        label={t.task.addLink}
        shortcut="⌘K"
        active={s.link}
        onClick={onLink}
      />
      <span className="flex-1" />
      <Tool
        icon={Undo2}
        label={e.undo}
        shortcut="⌘Z"
        disabled={!s.undo}
        onClick={() => run().undo().run()}
      />
      <Tool
        icon={Redo2}
        label={e.redo}
        shortcut="⇧⌘Z"
        disabled={!s.redo}
        onClick={() => run().redo().run()}
      />
      <LinkShortcut editor={editor} onLink={onLink} />
    </div>
  )
}

/** ⌘K opens the link form while typing in the notes. */
function LinkShortcut({
  editor,
  onLink,
}: {
  editor: Editor
  onLink: () => void
}) {
  const open = useRef(onLink)
  useEffect(() => {
    open.current = onLink
  })
  useEffect(() => {
    const dom = editor.view.dom
    const onKey = (ev: KeyboardEvent) => {
      if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") {
        ev.preventDefault()
        open.current()
      }
    }
    dom.addEventListener("keydown", onKey)
    return () => dom.removeEventListener("keydown", onKey)
  }, [editor])
  return null
}

const Divider = () => (
  <span aria-hidden="true" className="mx-1 h-5 w-px bg-[var(--hairline)]" />
)

const toolClass = (active?: boolean) =>
  cn(
    "inline-flex h-9 items-center justify-center gap-1 rounded-full text-[15px] font-semibold transition-colors disabled:opacity-35",
    active
      ? "bg-[color-mix(in_srgb,var(--ink)_14%,transparent)]"
      : "hover:bg-[color-mix(in_srgb,var(--ink)_9%,transparent)]"
  )

function Tool({
  icon: Icon,
  label,
  shortcut,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon
  label: string
  shortcut?: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      disabled={disabled}
      onMouseDown={(ev) => ev.preventDefault()} // keep the editor's selection
      onClick={onClick}
      className={cn(toolClass(active), "w-9")}
    >
      <Icon size={17} strokeWidth={2.4} />
    </button>
  )
}

type MenuItem = {
  label: string
  icon?: LucideIcon
  active?: boolean
  onSelect: () => void
  className?: string
}

/** A small dropdown. Solid (no blur) because it sits on the dialog's pane. */
function Menu({
  label,
  trigger,
  items,
  compact,
}: {
  label: string
  trigger?: ReactNode
  items: MenuItem[]
  compact?: boolean
}) {
  // "keyboard" when opened with Enter/Space: only then does focus move into the menu. With
  // the mouse, focus (and the cursor) stay in the notes so typing carries on afterwards.
  const [open, setOpen] = useState<false | "mouse" | "keyboard">(false)
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (ev: MouseEvent) =>
      !box.current?.contains(ev.target as Node) && setOpen(false)
    // Escape closes the menu, not the dialog, wherever focus is (it stays in the notes when
    // the menu was opened with the mouse): catch it before the dialog's listener does.
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return
      ev.stopPropagation()
      setOpen(false)
    }
    window.addEventListener("keydown", onKey, true)
    document.addEventListener("mousedown", onDown)
    if (open === "keyboard")
      list.current
        ?.querySelector<HTMLElement>(
          '[aria-checked="true"], [role^="menuitem"]'
        )
        ?.focus()
    return () => {
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("mousedown", onDown)
    }
  }, [open])

  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(ev) => {
        if (open && (ev.key === "ArrowDown" || ev.key === "ArrowUp")) {
          ev.preventDefault()
          const all = Array.from(
            list.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ??
              []
          )
          const i = all.indexOf(document.activeElement as HTMLElement)
          all[
            (i + (ev.key === "ArrowDown" ? 1 : all.length - 1)) % all.length
          ]?.focus()
        }
      }}
    >
      <button
        type="button"
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        aria-expanded={!!open}
        onMouseDown={(ev) => ev.preventDefault()}
        onClick={(ev) =>
          setOpen((o) => (o ? false : ev.detail === 0 ? "keyboard" : "mouse"))
        }
        className={cn(toolClass(!!open), compact ? "w-7" : "px-3")}
      >
        {trigger}
        <ChevronDown
          size={15}
          strokeWidth={2.6}
          className={cn("transition-transform", open && "rotate-180")}
        />
      </button>
      {open && (
        <div
          ref={list}
          role="menu"
          aria-label={label}
          className="menu-solid absolute top-[calc(100%+6px)] left-0 z-20 flex min-w-48 flex-col gap-0.5 rounded-[20px] p-1.5"
        >
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              role="menuitemradio"
              aria-checked={!!it.active}
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={() => {
                setOpen(false)
                it.onSelect() // refocuses the editor, so focus never lands on a removed item
              }}
              className={cn(
                "flex min-h-10 items-center gap-2.5 rounded-full px-3 text-left text-[15px] font-medium",
                it.active
                  ? "bg-[color-mix(in_srgb,var(--ink)_12%,transparent)]"
                  : "hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]",
                it.className
              )}
            >
              {it.icon && <it.icon size={16} strokeWidth={2.4} />}
              {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * The link popup, right under the link (or the cursor while adding one): Open / Edit / Unlink,
 * and the title + address form in place. Solid, as it sits on the dialog's pane.
 */
function LinkPopover({
  editor,
  frame,
  form,
  onEdit,
  onCloseForm,
}: {
  editor: Editor
  frame: RefObject<HTMLDivElement | null>
  form: LinkDraft | null
  onEdit: () => void
  onCloseForm: () => void
}) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const at = useEditorState({
    editor,
    selector: ({ editor: ed }) => {
      const host = frame.current?.getBoundingClientRect()
      if (!host) return null
      const { $from, empty } = ed.state.selection
      const isLink = (
        n: { marks: readonly { type: { name: string } }[] } | null | undefined
      ) => !!n?.marks.some((m) => m.type.name === "link")
      // On the link (not just after it, where you'd carry on typing).
      const href =
        ed.isActive("link") && (!empty || isLink($from.nodeAfter))
          ? (ed.getAttributes("link").href as string)
          : null
      let from = $from.pos
      if (href) {
        // Anchor to the start of the link, not wherever the cursor is inside it.
        let start = $from.pos
        const parentStart = $from.start()
        $from.parent.forEach((node, offset) => {
          const a = parentStart + offset
          if (a <= $from.pos && $from.pos <= a + node.nodeSize && isLink(node))
            start = Math.min(start, a)
        })
        from = start
      }
      try {
        const c = ed.view.coordsAtPos(from)
        return {
          href,
          top: c.top - host.top,
          bottom: c.bottom - host.top,
          left: c.left - host.left,
          width: host.width,
          height: host.height,
        }
      } catch {
        return null
      }
    },
  })
  const close = useRef(onCloseForm)
  useEffect(() => {
    close.current = onCloseForm
  })
  // While the form is open: Escape and clicks elsewhere close it (not the dialog).
  useEffect(() => {
    if (!form) return
    const onKey = (ev: KeyboardEvent) => {
      if (ev.key !== "Escape") return
      ev.stopPropagation()
      close.current()
      editor.chain().focus().setTextSelection(editor.state.selection.to).run()
    }
    const onDown = (ev: MouseEvent) =>
      !box.current?.contains(ev.target as Node) && close.current()
    window.addEventListener("keydown", onKey, true)
    document.addEventListener("mousedown", onDown)
    return () => {
      window.removeEventListener("keydown", onKey, true)
      document.removeEventListener("mousedown", onDown)
    }
  }, [form, editor])

  if (!at || (!form && !at.href)) return null
  const width = Math.min(form ? 360 : 340, at.width - 16)
  const left = Math.max(8, Math.min(at.left - 12, at.width - width - 8))
  // Below the line if it fits above the Save/Cancel row (about 56px), otherwise above it.
  const height = form ? 250 : 48
  const below =
    at.bottom + 8 + height <= at.height - 56 || at.top - 8 - height < 0
  const top = below ? at.bottom + 8 : at.top - 8 - height

  return (
    <div
      ref={box}
      role={form ? "dialog" : "group"}
      aria-label={
        form
          ? form.existing
            ? t.task.editLink(form.title || form.url)
            : t.task.addLink
          : t.task.linkUrl
      }
      className="menu-solid absolute z-30 rounded-[22px] p-1.5"
      style={{ top, left, width, minHeight: form ? undefined : height }}
      onMouseDown={(ev) => {
        // Keep the editor's selection when clicking the popup's buttons (not its inputs).
        if (!(ev.target as HTMLElement).closest("input")) ev.preventDefault()
      }}
    >
      {form ? (
        <LinkForm
          key={`${form.url}-${form.title}`}
          initial={form}
          onCancel={() => {
            onCloseForm()
            // Opening the form selected the whole link; collapse it so typing can't replace it.
            editor
              .chain()
              .focus()
              .setTextSelection(editor.state.selection.to)
              .run()
          }}
          onSave={({ title, url }) => {
            const { from, to } = editor.state.selection
            const text =
              title.trim() ||
              (from === to
                ? url.replace(/^https?:\/\//, "").replace(/\/$/, "")
                : "")
            const chain = editor.chain().focus()
            if (text)
              chain.insertContentAt(
                { from, to },
                {
                  type: "text",
                  text,
                  marks: [{ type: "link", attrs: { href: url } }],
                }
              )
            else chain.setTextSelection({ from, to }).setLink({ href: url })
            chain.unsetMark("link").run()
            onCloseForm()
          }}
          onRemove={
            form.existing
              ? () => {
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .unsetLink()
                    .run()
                  onCloseForm()
                }
              : undefined
          }
        />
      ) : (
        <div className="flex items-center gap-1">
          <a
            href={at.href!}
            target="_blank"
            rel="noopener noreferrer"
            title={at.href!}
            aria-label={t.task.openLink(at.href!)}
            className="flex h-9 min-w-0 flex-1 items-center gap-1.5 rounded-full px-2.5 text-[15px] font-semibold hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          >
            <ExternalLink size={15} strokeWidth={2.4} className="shrink-0" />
            <span className="truncate">
              {at.href!.replace(/^https?:\/\//, "").replace(/\/$/, "")}
            </span>
          </a>
          <button
            type="button"
            onClick={onEdit}
            aria-label={t.task.editLink(at.href!)}
            title={t.task.editor.editLink}
            className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          >
            <Pencil size={15} strokeWidth={2.4} />
          </button>
          <button
            type="button"
            onClick={() =>
              editor.chain().focus().extendMarkRange("link").unsetLink().run()
            }
            aria-label={t.task.editor.unlink}
            title={t.task.editor.unlink}
            className="grid size-9 shrink-0 place-items-center rounded-full hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          >
            <Unlink size={15} strokeWidth={2.4} />
          </button>
        </div>
      )}
    </div>
  )
}

// ---------- link form ----------

function LinkForm({
  initial,
  onSave,
  onCancel,
  onRemove,
}: {
  initial: LinkDraft
  onSave: (link: { title: string; url: string }) => void
  onCancel: () => void
  onRemove?: () => void
}) {
  const t = useT()
  const [title, setTitle] = useState(initial.title)
  const [url, setUrl] = useState(initial.url)
  const [touched, setTouched] = useState(false)
  const normalised = normaliseUrl(url)
  const invalid = touched && !normalised

  const submit = () => {
    setTouched(true)
    if (normalised) onSave({ title, url: normalised })
  }

  return (
    <div
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.metaKey && !e.ctrlKey) {
          e.preventDefault()
          e.stopPropagation()
          submit()
        }
      }}
      className="flex flex-col gap-2.5 p-2"
    >
      <label className="flex flex-col gap-1">
        <span className="text-[15px] font-semibold">{t.task.linkTitle}</span>
        <input
          autoFocus={!!initial.url || !!initial.title}
          value={title}
          maxLength={200}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={t.task.linkTitlePlaceholder}
          className="field h-11 px-3.5 text-[16px] font-medium"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-[15px] font-semibold">{t.task.linkUrl}</span>
        <input
          autoFocus={!initial.url && !initial.title}
          value={url}
          type="url"
          inputMode="url"
          autoCapitalize="off"
          spellCheck={false}
          maxLength={2000}
          onChange={(e) => setUrl(e.target.value)}
          onBlur={() => url && setTouched(true)}
          placeholder="https://"
          aria-invalid={invalid}
          aria-describedby={invalid ? "link-url-error" : undefined}
          className={cn(
            "field h-11 px-3.5 text-[16px] font-medium",
            invalid && "outline-2 outline-accent-deep"
          )}
        />
        {invalid && (
          <span
            id="link-url-error"
            className="text-[15px] font-semibold text-accent-deep"
          >
            {t.task.linkInvalid}
          </span>
        )}
      </label>
      <div className="flex items-center gap-1.5 pt-0.5">
        {onRemove && (
          <button
            type="button"
            onClick={onRemove}
            aria-label={t.task.removeLink}
            title={t.task.removeLink}
            className="grid size-10 place-items-center rounded-full text-accent-deep hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
          >
            <Trash2 size={16} strokeWidth={2.4} />
          </button>
        )}
        <span className="flex-1" />
        <button
          type="button"
          onClick={onCancel}
          className="btn-ghost h-10 rounded-full px-4 text-[15px] font-semibold"
        >
          {t.settings.cancel}
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={!url.trim()}
          className="btn-solid h-10 rounded-full px-5 text-[15px] font-semibold disabled:opacity-50"
        >
          {initial.existing ? t.common.save : t.task.addLink}
        </button>
      </div>
    </div>
  )
}
