"use client"

import { Plus } from "lucide-react"
import { Suspense, useEffect, useRef, useState } from "react"
import { useSearchParams } from "next/navigation"

import { Board } from "@/components/board/board"
import {
  BoardFilterBar,
  isFiltering,
  NO_FILTER,
  taskMatches,
  type BoardFilter,
} from "@/components/board/board-filter"
import { TaskDialog } from "@/components/board/task-dialog"
import { PageHeader } from "@/components/page-header"
import { InlineAdd } from "@/components/ui/inline-add"
import { api, type Task } from "@/lib/api"
import { act, useBoard } from "@/lib/hooks"
import { useT } from "@/lib/i18n"

export default function BoardPage() {
  const { data: board } = useBoard()
  const [openId, setOpenId] = useState<number | null>(null)
  const [adding, setAdding] = useState(false)
  // The search/tag filter lives here, so it clears when you leave the board.
  const [filter, setFilter] = useState<BoardFilter>(NO_FILTER)
  const matches = isFiltering(filter)
    ? (task: Task) => taskMatches(task, filter)
    : undefined
  const t = useT()
  const openTask = board?.tasks.find((task) => task.id === openId)
  const scroller = useRef<HTMLDivElement>(null)

  /** Bring a column into view (new columns can land off-screen on a wide board). */
  const reveal = (name: string) =>
    setTimeout(() => {
      const columns =
        scroller.current?.querySelectorAll<HTMLElement>(
          "section[aria-label]"
        ) ?? []
      const el = [...columns]
        .reverse()
        .find((c) => c.getAttribute("aria-label") === name)
      el?.scrollIntoView({
        behavior: "smooth",
        inline: "nearest",
        block: "nearest",
      })
    }, 60)

  return (
    <section className="pt-[124px] pb-10">
      <Suspense fallback={null}>
        <OpenFromQuery onOpen={setOpenId} />
      </Suspense>
      <div className="mx-auto flex max-w-[1248px] flex-wrap items-end justify-between gap-6 px-6">
        <PageHeader title={t.board.title} lead={t.board.lead} />
        {adding ? (
          <InlineAdd
            label={t.board.newColumn}
            placeholder={t.board.columnName}
            maxLength={60}
            className="h-13 w-60 rounded-full px-5"
            onSubmit={async (name) => {
              await act(() => api.addColumn(name))
              setAdding(false)
              reveal(name)
            }}
            onClose={() => setAdding(false)}
          />
        ) : (
          <button
            onClick={() => setAdding(true)}
            className="btn-solid inline-flex h-13 items-center gap-2 rounded-full pr-6 pl-5 text-[16px] font-semibold"
          >
            <Plus size={18} strokeWidth={2.6} /> {t.board.addColumn}
          </button>
        )}
      </div>

      {board && (
        <div className="mx-auto mt-6 max-w-[1248px] px-6">
          <BoardFilterBar
            filter={filter}
            onChange={setFilter}
            tags={board.tags}
            shown={
              matches ? board.tasks.filter(matches).length : board.tasks.length
            }
            total={board.tasks.length}
          />
        </div>
      )}

      {/* Full window width so columns scroll to the window edge instead of being sliced at
          the content width; the padding lines the first column up with the header. No
          mask/opacity here: it would become the panes' backdrop root and flatten their blur. */}
      <div
        ref={scroller}
        className="board-scroll pane-scroll mt-4 -mb-20 overflow-x-auto pt-4 pb-36"
      >
        {board && (
          <Board board={board} onOpenTask={setOpenId} matches={matches} />
        )}
      </div>

      {openTask && board && (
        <TaskDialog
          key={openTask.id}
          task={openTask}
          columns={board.columns}
          tags={board.tags}
          onClose={() => setOpenId(null)}
        />
      )}
    </section>
  )
}

/** ?task=ID (from the homepage's Upcoming panel) opens that task once. */
function OpenFromQuery({ onOpen }: { onOpen: (id: number) => void }) {
  const params = useSearchParams()
  const id = Number(params.get("task"))
  useEffect(() => {
    if (id) onOpen(id)
  }, [id, onOpen])
  return null
}
