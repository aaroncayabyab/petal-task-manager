"use client"

import {
  Check,
  ChevronLeft,
  ListFilter,
  Pencil,
  Plus,
  Search,
  X,
} from "lucide-react"
import { useState } from "react"

import { useSceneTone, useTone } from "@/components/scene/use-grade"
import { ColorPicker } from "@/components/ui/color-picker"
import { ConfirmButton } from "@/components/ui/confirm-button"
import { api, type Tag, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useMenu } from "@/lib/use-menu"
import { cn } from "@/lib/utils"
import { TagChip } from "./tag-chip"

/** The board's search text, chosen tags, and whether untagged tasks count as a match. */
export type BoardFilter = { query: string; tags: number[]; untagged: boolean }
export const NO_FILTER: BoardFilter = { query: "", tags: [], untagged: false }

/** How many filter choices are on (shown on the Filter button). */
const chosen = (f: BoardFilter) => f.tags.length + (f.untagged ? 1 : 0)

export const isFiltering = (f: BoardFilter) =>
  f.query.trim() !== "" || chosen(f) > 0

/**
 * Whether a task fits the filter: its title contains the search text, and (when any are
 * chosen) it has one of the chosen tags, or has none and "No tag" is chosen.
 */
export function taskMatches(task: Task, f: BoardFilter): boolean {
  const q = f.query.trim().toLowerCase()
  if (q && !task.title.toLowerCase().includes(q)) return false
  if (chosen(f) === 0) return true
  return (
    task.tags.some((tag) => f.tags.includes(tag.id)) ||
    (f.untagged && task.tags.length === 0)
  )
}

/**
 * Above the board: a search box for task titles, and a Filter button whose popup filters by
 * tags (and is where tags are renamed, recoloured and deleted).
 */
export function BoardFilterBar({
  filter,
  onChange,
  tags,
  shown,
  total,
}: {
  filter: BoardFilter
  onChange: (next: BoardFilter) => void
  tags: Tag[]
  shown: number
  total: number
}) {
  const t = useT()
  const tone = useSceneTone() // text straight on the backdrop
  const glass = useTone() // the controls follow Light/Dark like the panes
  const active = isFiltering(filter)
  return (
    <div
      role="search"
      // One row at any width: the search box gives way first.
      className="flex min-w-0 items-center gap-2.5"
      aria-label={t.board.filter}
    >
      <div
        className={cn(
          "flex min-w-0 shrink items-center gap-2.5",
          glass === "night" && "tone-night"
        )}
      >
        <label className="surface flex h-12 w-80 min-w-36 shrink items-center gap-2 rounded-full pr-1.5 pl-4 focus-within:ring-2 focus-within:ring-[var(--ink)]">
          <Search size={17} strokeWidth={2.4} className="text-[var(--ink-2)]" />
          <input
            type="search"
            value={filter.query}
            onChange={(e) => onChange({ ...filter, query: e.target.value })}
            onKeyDown={(e) =>
              e.key === "Escape" &&
              filter.query &&
              onChange({ ...filter, query: "" })
            }
            placeholder={t.board.searchPlaceholder}
            aria-label={t.board.search}
            className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-[var(--ink-2)] [&::-webkit-search-cancel-button]:hidden"
          />
          {filter.query && (
            <button
              type="button"
              aria-label={t.common.clear}
              onClick={() => onChange({ ...filter, query: "" })}
              className="btn-ghost grid size-9 place-items-center rounded-full"
            >
              <X size={16} strokeWidth={2.4} />
            </button>
          )}
        </label>
        <FilterMenu filter={filter} onChange={onChange} tags={tags} />
      </div>
      {active && (
        // Straight on the backdrop, so it takes the page's polarity (white on dark themes).
        <div
          className={cn(
            "flex shrink-0 items-center gap-1 whitespace-nowrap",
            tone === "night" ? "on-night" : "on-day"
          )}
        >
          <span className="px-1 text-[15px] font-semibold text-[var(--ink-2)]">
            {t.board.matching(shown, total)}
          </span>
          <button
            type="button"
            onClick={() => onChange(NO_FILTER)}
            className="btn-ghost h-10 rounded-full px-4 text-[15px] font-semibold"
          >
            {t.board.clearFilter}
          </button>
        </div>
      )}
    </div>
  )
}

/** A square tick for a multi-choice row. */
function Tick({ on }: { on: boolean }) {
  return (
    <span
      className={cn(
        "grid size-5 shrink-0 place-items-center rounded-[6px] border-2",
        on
          ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface-hover)]"
          : "border-[color-mix(in_srgb,var(--ink)_40%,transparent)]"
      )}
    >
      {on && <Check size={12} strokeWidth={3.4} />}
    </span>
  )
}

function FilterMenu({
  filter,
  onChange,
  tags,
}: {
  filter: BoardFilter
  onChange: (next: BoardFilter) => void
  tags: Tag[]
}) {
  const t = useT()
  const [editing, setEditing] = useState<number | null>(null)
  const [query, setQuery] = useState("")
  const { open, ref, toggle } = useMenu(() => {
    setEditing(null)
    setQuery("")
  })
  const editTag = tags.find((tag) => tag.id === editing)
  const count = chosen(filter)
  const q = query.trim().toLowerCase()
  const shownTags = tags.filter((tag) => tag.name.toLowerCase().includes(q))
  // Typing a name no tag has yet offers to create it, right here.
  const createName =
    q && !tags.some((tag) => tag.name.toLowerCase() === q) ? query.trim() : null
  const create = async (name: string) => {
    setQuery("")
    await act(() => api.addTag(name))
  }
  const toggleTag = (id: number) =>
    onChange({
      ...filter,
      tags: filter.tags.includes(id)
        ? filter.tags.filter((x) => x !== id)
        : [...filter.tags, id],
    })

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={toggle}
        className={cn(
          "surface inline-flex h-12 shrink-0 items-center gap-2 rounded-full pr-4 pl-4 text-[15px] font-semibold whitespace-nowrap",
          count > 0 && "ring-2 ring-[var(--ink)]"
        )}
      >
        <ListFilter size={17} strokeWidth={2.4} />
        {t.board.filterButton}
        {count > 0 && (
          <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--ink)] px-1.5 text-[15px] font-semibold text-[var(--surface-hover)] tabular-nums">
            {count}
          </span>
        )}
      </button>
      {open && (
        <div
          role="dialog"
          aria-label={t.board.filterButton}
          className="menu-solid absolute top-14 left-0 z-40 flex w-80 flex-col rounded-[22px] p-2"
        >
          {editTag ? (
            <TagEditor
              key={editTag.id}
              tag={editTag}
              onBack={() => setEditing(null)}
              onDeleted={() => {
                if (filter.tags.includes(editTag.id)) toggleTag(editTag.id)
                setEditing(null)
              }}
            />
          ) : (
            <>
              <p className="px-3 pt-2 pb-1 text-[15px] font-semibold text-[var(--ink-2)]">
                {t.board.filterTags}
              </p>
              <label className="mx-1 my-1 flex h-11 items-center gap-2 rounded-full px-3.5 ring-1 ring-[var(--hairline)] focus-within:ring-2 focus-within:ring-[var(--ink)]">
                <Search
                  size={16}
                  strokeWidth={2.4}
                  className="text-[var(--ink-2)]"
                />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.board.searchTags}
                  maxLength={30}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && createName) {
                      e.preventDefault()
                      void create(createName)
                    }
                  }}
                  aria-label={t.board.searchTags}
                  className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-[var(--ink-2)]"
                />
              </label>
              <ul
                role="group"
                aria-label={t.board.filterTags}
                className="max-h-72 overflow-y-auto"
              >
                {!q && (
                  <li>
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={filter.untagged}
                      onClick={() =>
                        onChange({ ...filter, untagged: !filter.untagged })
                      }
                      className="menu-item px-2.5"
                    >
                      <Tick on={filter.untagged} /> {t.board.noTag}
                    </button>
                  </li>
                )}
                {shownTags.map((tag) => {
                  const on = filter.tags.includes(tag.id)
                  return (
                    <li key={tag.id} className="group/tag flex items-center">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggleTag(tag.id)}
                        className="menu-item min-w-0 flex-1 px-2.5"
                      >
                        <Tick on={on} />
                        <TagChip tag={tag} />
                      </button>
                      <button
                        type="button"
                        aria-label={t.board.editTag(tag.name)}
                        onClick={() => setEditing(tag.id)}
                        className="btn-ghost grid size-9 shrink-0 place-items-center rounded-full opacity-60 group-hover/tag:opacity-100 focus-visible:opacity-100"
                      >
                        <Pencil size={15} strokeWidth={2.3} />
                      </button>
                    </li>
                  )
                })}
                {createName && (
                  <li>
                    <button
                      type="button"
                      onClick={() => void create(createName)}
                      className="menu-item px-2.5"
                    >
                      <Plus size={16} strokeWidth={2.5} />
                      <span className="truncate">
                        {t.task.createTag(createName)}
                      </span>
                    </button>
                  </li>
                )}
              </ul>
              {tags.length === 0 && !q && (
                <p className="px-3 py-2 text-[15px] font-medium text-[var(--ink-2)]">
                  {t.task.noTagsYet}
                </p>
              )}
              <div className="mt-1 flex items-center justify-between border-t border-[var(--hairline)] px-1 pt-2">
                <button
                  type="button"
                  disabled={count === 0}
                  onClick={() =>
                    onChange({ ...filter, tags: [], untagged: false })
                  }
                  className="btn-ghost h-10 rounded-full px-3 text-[15px] font-semibold disabled:opacity-45"
                >
                  {t.common.clear}
                </button>
                <span className="px-2 text-[15px] font-medium text-[var(--ink-2)] tabular-nums">
                  {t.board.chosenOf(count, tags.length + 1)}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

/** Rename, recolour or delete one tag (everywhere it's used). */
function TagEditor({
  tag,
  onBack,
  onDeleted,
}: {
  tag: Tag
  onBack: () => void
  onDeleted: () => void
}) {
  const t = useT()
  const [name, setName] = useState(tag.name)
  const saveName = () => {
    const next = name.trim()
    if (!next) return setName(tag.name)
    if (next !== tag.name) void act(() => api.updateTag(tag.id, { name: next }))
  }

  return (
    <div className="flex flex-col gap-3 p-2">
      <div className="flex items-center gap-2">
        <button
          type="button"
          aria-label={t.common.back}
          onClick={() => (saveName(), onBack())}
          className="btn-ghost grid size-9 place-items-center rounded-full"
        >
          <ChevronLeft size={18} strokeWidth={2.4} />
        </button>
        <TagChip tag={{ name: name.trim() || tag.name, color: tag.color }} />
      </div>
      <input
        value={name}
        maxLength={30}
        aria-label={t.board.tagName}
        onChange={(e) => setName(e.target.value)}
        onBlur={saveName}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        className="field h-11 px-4 text-[15px]"
      />
      <ColorPicker
        value={tag.color}
        onChange={(color) => void act(() => api.updateTag(tag.id, { color }))}
      />
      <ConfirmButton
        label={t.board.deleteTag}
        confirmLabel={t.task.confirmDelete}
        className="h-11 justify-center"
        onConfirm={async () => {
          await act(() => api.deleteTag(tag.id))
          onDeleted()
        }}
      />
    </div>
  )
}
