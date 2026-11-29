"use client"

import { CalendarHeart, ChartColumnBig, Paperclip } from "lucide-react"
import Link from "next/link"

import { Pane } from "@/components/glass"
import { PetalMark } from "@/components/petal-mark"
import { QuickAdd } from "@/components/quick-add"
import { useSceneTone } from "@/components/scene/use-grade"
import { Checkbox } from "@/components/ui/checkbox"
import { InlineEdit } from "@/components/ui/inline-edit"
import { useCompletion } from "@/lib/actions"
import { api, type Task } from "@/lib/api"
import { languageFor, languageInfo } from "@/lib/greetings"
import { useI18n } from "@/lib/i18n"
import {
  act,
  useBoard,
  useLocalDate,
  useNow,
  useSettings,
  useTimeOfDay,
  useToday,
} from "@/lib/hooks"
import { dueLabel, localISODate, longToday, parseISODate } from "@/lib/time"
import { useStoredFlag } from "@/lib/use-stored-flag"
import { cn } from "@/lib/utils"

export default function Home() {
  const tod = useTimeOfDay()
  const sceneTone = useSceneTone()
  const now = useNow()
  const date = useLocalDate()
  const { data: settings } = useSettings()
  const { data: today } = useToday()
  const { data: board } = useBoard()
  const { leaving, completeTodo, completeTask } = useCompletion()
  const { t, locale, lang: uiLang } = useI18n()

  const doneColumn = board?.columns.find((c) => c.is_done)
  const columnName = (id: number | null) =>
    board?.columns.find((c) => c.id === id)?.name
  const tasks = today ? [...today.overdue, ...today.due_today] : []
  const left = today ? tasks.length + today.todos.length : 0
  const night = sceneTone === "night"
  const lang = settings && date ? languageFor(settings, date) : null
  const cjk = lang?.code === "zh" || lang?.code === "ko"
  // Chinese takes full-width punctuation; everyone else a comma and full stop.
  const [comma, stop] = lang?.code === "zh" ? ["，", "。"] : [",", "."]

  return (
    <section
      aria-labelledby="greeting"
      className="mx-auto flex min-h-svh max-w-[1248px] flex-col px-6 pt-[124px] pb-10 lg:grid lg:grid-cols-12 lg:content-start lg:gap-x-6"
    >
      <header
        className={cn("scrim lg:col-span-7", night ? "on-night" : "on-day")}
      >
        <h1
          id="greeting"
          lang={lang?.code}
          className={cn(
            "text-[length:var(--text-display)] leading-[0.98] font-semibold transition-opacity duration-500",
            cjk ? "tracking-[-0.01em]" : "tracking-[-0.045em]",
            tod && lang ? "opacity-100" : "opacity-0"
          )}
        >
          {tod && lang ? lang.greetings[tod] : t.home.hello}
          {comma}
          <br />
          <span lang="en">{settings?.name ?? "lovely"}</span>
          {stop}
        </h1>
        <p className="mt-4 text-[18px] leading-[1.45] font-medium text-[var(--ink-2)]">
          {now ? longToday(now, locale) : "\u00a0"}
          {today && ` · ${t.home.left(left)}`}
          {lang && tod && lang.code !== uiLang && (
            <span className="block">
              {t.home.greetingHint(
                t.languages[lang.code],
                languageInfo(uiLang).greetings[tod]
              )}
            </span>
          )}
        </p>
      </header>

      {today && (
        <Pane
          as="article"
          aria-label={t.home.today}
          reveal={80}
          tint={night ? 0.4 : 0.46}
          className="mt-8 flex max-h-[calc(100svh-420px)] min-h-[300px] flex-col p-8 lg:col-span-5 lg:col-start-1 lg:row-start-2"
        >
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">{t.home.today}</h2>
            {left > 0 && (
              <Link
                href="/board/"
                className="text-[15px] font-medium text-[var(--ink-2)] hover:underline"
              >
                {t.home.openBoard}
              </Link>
            )}
          </div>

          {/* Room on both sides for the rows' hover pills (as in Upcoming). */}
          <div className="pane-scroll -mx-4 mt-4 flex-1 overflow-y-auto px-4">
            {left === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 py-8 text-center">
                <PetalMark size={40} className="cute-sway" />
                <p className="text-[18px] font-semibold">
                  {t.home.nothingLeft}
                </p>
                <p className="text-[15px] font-medium text-[var(--ink-2)]">
                  {t.home.enjoy}
                </p>
              </div>
            ) : (
              <ul className="flex flex-col gap-1">
                {tasks.map((task) => (
                  <TaskRow
                    key={`task-${task.id}`}
                    task={task}
                    column={columnName(task.column_id)}
                    leaving={leaving.has(`task-${task.id}`)}
                    onDone={
                      doneColumn
                        ? () => completeTask(task, doneColumn.id)
                        : undefined
                    }
                  />
                ))}
                {today.todos.map((todo) => (
                  <li
                    key={`todo-${todo.id}`}
                    className={cn(
                      ROW,
                      leaving.has(`todo-${todo.id}`) && "leaving"
                    )}
                  >
                    <Checkbox
                      checked={leaving.has(`todo-${todo.id}`)}
                      onChange={() => completeTodo(todo)}
                      label={t.home.markDone(todo.text)}
                    />
                    {/* A to-do is just its text, so clicking it edits it in place. */}
                    <InlineEdit
                      value={todo.text}
                      label={todo.text}
                      onSave={(text) =>
                        void act(() => api.updateTodo(todo.id, { text }))
                      }
                      className="flex-1 truncate py-1 text-[18px] leading-snug font-medium"
                    />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <QuickAdd
            className="mt-4"
            placeholder={t.home.addTodo}
            onAdd={(text) => act(() => api.addTodo(text))}
          />
        </Pane>
      )}

      {today && (
        <Upcoming
          tasks={today.upcoming}
          today={today.date}
          columnName={columnName}
          tint={night ? 0.4 : 0.46}
        />
      )}
    </section>
  )
}

/** A Today row: the same soft hover pill as the Upcoming and To-do lists. */
const ROW =
  "-mx-4 flex min-h-12 items-center gap-3.5 rounded-[24px] px-4 py-1.5 transition-colors hover:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)] focus-within:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)]"

function TaskRow({
  task,
  column,
  leaving,
  onDone,
}: {
  task: Task
  column?: string
  leaving: boolean
  onDone?: () => void
}) {
  const { t, locale } = useI18n()
  const due = task.due_date ? dueLabel(task.due_date, t.dates, locale) : null
  return (
    <li className={cn(ROW, leaving && "leaving")}>
      {onDone && (
        <Checkbox
          checked={leaving}
          onChange={onDone}
          label={t.home.moveToDone(task.title)}
        />
      )}
      {/* Opens the task on the board, like the Upcoming list. */}
      <Link
        href={`/board/?task=${task.id}`}
        aria-label={t.board.open(task.title)}
        className="min-w-0 flex-1 rounded-[14px] py-0.5"
      >
        <p className="truncate text-[18px] leading-snug font-medium">
          {task.title}
        </p>
        <p className="flex items-center gap-2 text-[15px] font-medium text-[var(--ink-2)]">
          <CalendarHeart
            size={14}
            strokeWidth={2.4}
            className={due?.tone === "late" ? "text-accent-deep" : undefined}
          />
          <span
            className={
              due?.tone === "late"
                ? "font-semibold text-accent-deep"
                : undefined
            }
          >
            {due?.text}
          </span>
          {column && <span>· {column}</span>}
          {task.attachments.length > 0 && (
            <span className="inline-flex items-center gap-0.5">
              · <Paperclip size={13} strokeWidth={2.4} />{" "}
              {task.attachments.length}
            </span>
          )}
        </p>
      </Link>
    </li>
  )
}

/** Show at most this many upcoming tasks; the rest are a click away on the board. */
const UPCOMING_MAX = 6
const UPCOMING_DAYS = 7

/**
 * The week ahead, as a frosted-glass pane (header, answer, one sentence, one drawing): how
 * many board tasks are due in the next 7 days, a strip showing which days they fall on, then
 * the tasks themselves grouped by day. Everything is drawn in the pane's own ink; the accent
 * is kept for actions.
 */
function Upcoming({
  tasks,
  today,
  columnName,
  tint,
}: {
  tasks: Task[]
  today: string
  columnName: (id: number | null) => string | undefined
  tint: number
}) {
  const [showChart, setShowChart] = useStoredFlag("petal-upcoming-chart", true)
  const { t, locale } = useI18n()
  const days = Array.from({ length: UPCOMING_DAYS }, (_, i) => {
    const d = parseISODate(today)
    d.setDate(d.getDate() + i + 1)
    const iso = localISODate(d)
    return {
      iso,
      count: tasks.filter((x) => x.due_date === iso).length,
      short: d.toLocaleDateString(locale, { weekday: "short" }),
    }
  })
  const busiest = Math.max(1, ...days.map((d) => d.count))
  const dayLabel = (due: string) =>
    due === days[0].iso
      ? t.dates.tomorrow
      : parseISODate(due).toLocaleDateString(locale, {
          weekday: "long",
          month: "short",
          day: "numeric",
        })
  const groups = new Map<string, Task[]>()
  for (const task of tasks.slice(0, UPCOMING_MAX))
    groups.set(task.due_date!, [...(groups.get(task.due_date!) ?? []), task])

  return (
    <Pane
      as="article"
      aria-label={t.home.upcoming}
      reveal={140}
      tint={tint}
      className="mt-8 flex max-h-[calc(100svh-420px)] min-h-[300px] flex-col p-8 lg:col-span-5 lg:col-start-8 lg:row-start-2"
    >
      {/* Header: the question */}
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[15px] font-semibold">{t.home.upcoming}</h2>
        <div className="-my-2 -mr-2 flex items-center gap-1">
          <span className="text-[15px] font-medium text-[var(--ink-2)]">
            {t.home.nextDays(UPCOMING_DAYS)}
          </span>
          <button
            type="button"
            onClick={() => setShowChart(!showChart)}
            aria-expanded={showChart}
            aria-controls="upcoming-chart"
            aria-label={showChart ? t.home.hideChart : t.home.showChart}
            title={showChart ? t.home.hideChart : t.home.showChart}
            className="grid size-9 place-items-center rounded-full text-[var(--ink-2)] transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_9%,transparent)] hover:text-[var(--ink)]"
          >
            <ChartColumnBig
              size={17}
              strokeWidth={2.4}
              className={cn("transition-opacity", !showChart && "opacity-60")}
            />
          </button>
        </div>
      </div>

      {/* The answer, and one sentence */}
      <p className="mt-4 text-[length:var(--text-h2)] leading-none font-semibold tracking-[-0.04em] tabular-nums">
        {tasks.length}
      </p>
      <p className="mt-2 text-[18px] leading-[1.45] font-medium text-[var(--ink-2)]">
        {tasks.length
          ? t.home.upcomingSummary(tasks.length)
          : t.home.upcomingEmpty}
      </p>

      {/* One drawing: which days the week's tasks fall on. Collapsible, for those who
          just want the list; it folds away smoothly (grid rows 1fr → 0fr). */}
      <div
        id="upcoming-chart"
        className={cn(
          "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
          showChart
            ? "grid-rows-[1fr] opacity-100"
            : "grid-rows-[0fr] opacity-0"
        )}
        inert={!showChart}
      >
        <div className="min-h-0 overflow-hidden">
          <div
            role="img"
            aria-label={days.map((d) => `${d.short} ${d.count}`).join(", ")}
            className="mt-6 grid grid-cols-7 items-end gap-2"
          >
            {days.map((d) => (
              <div key={d.iso} className="flex flex-col items-center gap-1.5">
                <span
                  className={cn(
                    "h-5 text-[15px] leading-5 font-semibold tabular-nums",
                    !d.count && "invisible"
                  )}
                >
                  {d.count}
                </span>
                <span className="flex h-12 w-full items-end justify-center">
                  <span
                    className={cn(
                      "w-2.5 rounded-full",
                      d.count
                        ? "bg-[var(--ink)]"
                        : "bg-[color-mix(in_srgb,var(--ink)_16%,transparent)]"
                    )}
                    style={{
                      height: d.count
                        ? `${Math.max(28, (d.count / busiest) * 100)}%`
                        : "10px",
                    }}
                  />
                </span>
                <span className="text-[15px] font-medium text-[var(--ink-2)]">
                  {d.short}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* The tasks, grouped by day (the divider stays inside the pane's padding; the list's
          scroll area reaches into it only for the scrollbar) */}
      {tasks.length > 0 && (
        <div
          aria-hidden="true"
          className="mt-6 h-px shrink-0 bg-[var(--hairline)]"
        />
      )}
      {tasks.length > 0 && (
        <div className="pane-scroll -mx-4 flex-1 overflow-y-auto px-4 pt-4">
          <div className="flex flex-col gap-3">
            {[...groups].map(([due, items]) => (
              <section key={due}>
                <h3 className="text-[15px] font-semibold text-[var(--ink-2)]">
                  {dayLabel(due)}
                </h3>
                <ul>
                  {items.map((task) => (
                    <li key={task.id}>
                      <Link
                        href={`/board/?task=${task.id}`}
                        aria-label={t.board.open(task.title)}
                        className="-mx-4 flex min-h-11 items-center gap-3 rounded-full px-4 py-1 transition-colors hover:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)]"
                      >
                        <span className="min-w-0 flex-1 truncate text-[18px] leading-snug font-medium">
                          {task.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-[15px] font-medium text-[var(--ink-2)]">
                          {columnName(task.column_id)}
                          {task.attachments.length > 0 && (
                            <>
                              ·{" "}
                              <Paperclip
                                size={14}
                                strokeWidth={2.4}
                                aria-hidden="true"
                              />{" "}
                              {task.attachments.length}
                            </>
                          )}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
          {tasks.length > UPCOMING_MAX && (
            <Link
              href="/board/"
              className="mt-3 inline-block text-[15px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
            >
              {t.home.seeAll}
            </Link>
          )}
        </div>
      )}
    </Pane>
  )
}
