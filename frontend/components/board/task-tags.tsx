"use client"

import { Check, Plus, Search } from "lucide-react"
import { useState } from "react"

import { api, type Tag, type Task } from "@/lib/api"
import { act } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { useMenu } from "@/lib/use-menu"
import { cn } from "@/lib/utils"
import { TagChip } from "./tag-chip"

/**
 * A task's tags, under its title: chips to take off, and a "+ Tag" capsule that opens a
 * small popup to find, tick and untick tags, or create one by typing its name. Saves straight
 * away, like subtasks.
 */
export function TaskTags({ task, tags }: { task: Task; tags: Tag[] }) {
  const t = useT()
  const [query, setQuery] = useState("")
  const [active, setActive] = useState(0)
  const { open, setOpen, ref, close } = useMenu(() => {
    setQuery("")
    setActive(0)
  })

  const mine = new Set(task.tags.map((tag) => tag.id))
  const q = query.trim()
  const lower = q.toLowerCase()
  const matches = tags.filter((tag) => tag.name.toLowerCase().includes(lower))
  const createName =
    q && !tags.some((tag) => tag.name.toLowerCase() === lower) ? q : null
  const count = matches.length + (createName ? 1 : 0)

  const setTags = (ids: number[]) => act(() => api.setTaskTags(task.id, ids))
  const toggle = (tag: Tag) =>
    setTags(
      mine.has(tag.id)
        ? [...mine].filter((id) => id !== tag.id)
        : [...mine, tag.id]
    )
  const create = async (name: string) => {
    setQuery("")
    setActive(0)
    const created = await act(() => api.addTag(name))
    if (created) await setTags([...mine, created.id])
  }
  // The highlighted row: a tag, or the Create row after them.
  const choose = (i: number) =>
    void (i < matches.length
      ? toggle(matches[i])
      : createName && create(createName))

  return (
    <div
      ref={ref}
      className="relative mt-2 flex flex-wrap items-center gap-1.5"
    >
      {task.tags.map((tag) => (
        <TagChip
          key={tag.id}
          tag={tag}
          removeLabel={t.task.removeTag(tag.name)}
          onRemove={() => void toggle(tag)}
        />
      ))}
      <button
        type="button"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => (open ? close() : setOpen(true))}
        className="btn-ghost inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-[color-mix(in_srgb,var(--ink)_35%,transparent)] px-2.5 text-[15px] font-semibold text-[var(--ink-2)]"
      >
        <Plus size={14} strokeWidth={2.6} /> {t.task.tag}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={t.task.tags}
          className="menu-solid absolute top-full left-0 z-30 mt-2 flex w-72 flex-col gap-1.5 rounded-[20px] p-1.5"
        >
          <label className="flex h-11 items-center gap-2 rounded-[14px] px-3 ring-[var(--ink)] focus-within:ring-2">
            <Search
              size={16}
              strokeWidth={2.4}
              className="text-[var(--ink-2)]"
            />
            <input
              autoFocus
              value={query}
              maxLength={30}
              role="combobox"
              aria-expanded={count > 0}
              aria-controls="tag-options"
              aria-autocomplete="list"
              aria-activedescendant={count ? `tag-option-${active}` : undefined}
              aria-label={t.task.findTag}
              placeholder={t.task.findTag}
              onChange={(e) => {
                setQuery(e.target.value)
                setActive(0)
              }}
              onKeyDown={(e) => {
                if ((e.key === "ArrowDown" || e.key === "ArrowUp") && count) {
                  e.preventDefault()
                  const step = e.key === "ArrowDown" ? 1 : -1
                  setActive((i) => (i + step + count) % count)
                } else if (e.key === "Enter" && count) {
                  e.preventDefault()
                  choose(active)
                } else if (e.key === "Escape") {
                  e.stopPropagation() // close the popup, not the task
                  close()
                }
              }}
              className="min-w-0 flex-1 bg-transparent text-[15px] font-medium outline-none placeholder:text-[var(--ink-2)]"
            />
          </label>
          {count > 0 && (
            <ul
              id="tag-options"
              role="listbox"
              aria-multiselectable="true"
              aria-label={t.task.tags}
              className="max-h-60 overflow-y-auto"
            >
              {matches.map((tag, i) => (
                <Option
                  key={tag.id}
                  i={i}
                  active={active}
                  selected={mine.has(tag.id)}
                  setActive={setActive}
                  onPick={choose}
                >
                  <span
                    className={cn(
                      "grid size-5 shrink-0 place-items-center rounded-[6px] border-2",
                      mine.has(tag.id)
                        ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--surface-hover)]"
                        : "border-[color-mix(in_srgb,var(--ink)_40%,transparent)]"
                    )}
                  >
                    {mine.has(tag.id) && <Check size={12} strokeWidth={3.4} />}
                  </span>
                  <TagChip tag={tag} />
                </Option>
              ))}
              {createName && (
                <Option
                  i={matches.length}
                  active={active}
                  setActive={setActive}
                  onPick={choose}
                >
                  <Plus size={16} strokeWidth={2.5} />
                  <span className="truncate">
                    {t.task.createTag(createName)}
                  </span>
                </Option>
              )}
            </ul>
          )}
          {tags.length === 0 && !q && (
            <p className="px-3 pb-2 text-[15px] font-medium text-[var(--ink-2)]">
              {t.task.noTagsYet}
            </p>
          )}
        </div>
      )}
    </div>
  )
}

function Option({
  i,
  active,
  selected,
  setActive,
  onPick,
  children,
}: {
  i: number
  active: number
  selected?: boolean
  setActive: (i: number) => void
  onPick: (i: number) => void
  children: React.ReactNode
}) {
  return (
    <li
      id={`tag-option-${i}`}
      role="option"
      aria-selected={selected ?? false}
      data-active={i === active || undefined}
      onMouseEnter={() => setActive(i)}
      onMouseDown={(e) => e.preventDefault()} // keep focus in the field
      onClick={() => onPick(i)}
      className="menu-item cursor-pointer"
    >
      {children}
    </li>
  )
}
