"use client"

import { CalendarHeart, Paperclip } from "lucide-react"
import Link from "next/link"

import { Pane } from "@/components/glass"
import { PetalMark } from "@/components/petal-mark"
import { QuickAdd } from "@/components/quick-add"
import { useSceneTone } from "@/components/scene/use-grade"
import { Checkbox } from "@/components/ui/checkbox"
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
          className="mt-8 flex max-h-[calc(100svh-360px)] min-h-[280px] flex-col p-7 lg:col-span-5 lg:col-start-1 lg:row-start-2"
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

          <div className="pane-scroll mt-4 -mr-3 flex-1 overflow-y-auto pr-3">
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
                      "flex min-h-12 items-center gap-3.5 py-1.5",
                      leaving.has(`todo-${todo.id}`) && "leaving"
                    )}
                  >
                    <Checkbox
                      checked={leaving.has(`todo-${todo.id}`)}
                      onChange={() => completeTodo(todo)}
                      label={t.home.markDone(todo.text)}
                    />
                    <span className="text-[17px] leading-snug font-medium">
                      {todo.text}
                    </span>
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
    <li
      className={cn(
        "flex min-h-12 items-center gap-3.5 py-1.5",
        leaving && "leaving"
      )}
    >
      {onDone && (
        <Checkbox
          checked={leaving}
          onChange={onDone}
          label={t.home.moveToDone(task.title)}
        />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[17px] leading-snug font-medium">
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
      </div>
    </li>
  )
}

/** Show at most this many upcoming tasks; the rest are a click away on the board. */
const UPCOMING_MAX = 6

/** The week ahead: board tasks due after today, grouped by day. Opens each on the board. */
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
  const { t, locale } = useI18n()
  const shown = tasks.slice(0, UPCOMING_MAX)
  const tomorrow = parseISODate(today)
  tomorrow.setDate(tomorrow.getDate() + 1)
  const dayLabel = (due: string) =>
    due === localISODate(tomorrow)
      ? t.dates.tomorrow
      : parseISODate(due).toLocaleDateString(locale, {
          weekday: "short",
          month: "short",
          day: "numeric",
        })
  const groups = new Map<string, Task[]>()
  for (const task of shown)
    groups.set(task.due_date!, [...(groups.get(task.due_date!) ?? []), task])

  return (
    <Pane
      as="article"
      aria-label={t.home.upcoming}
      reveal={140}
      tint={tint}
      className="mt-8 flex max-h-[calc(100svh-360px)] min-h-[280px] flex-col p-7 lg:col-span-5 lg:col-start-8 lg:row-start-2"
    >
      <div className="flex items-baseline justify-between">
        <h2 className="text-[15px] font-semibold">{t.home.upcoming}</h2>
        <span className="text-[15px] font-medium text-[var(--ink-2)]">
          {tasks.length || ""}
        </span>
      </div>
      <div className="pane-scroll mt-4 -mr-3 flex-1 overflow-y-auto pr-3">
        {tasks.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-3 py-8 text-center">
            <CalendarHeart
              size={30}
              strokeWidth={2}
              className="text-[var(--ink-2)]"
            />
            <p className="text-[15px] font-medium text-[var(--ink-2)]">
              {t.home.upcomingEmpty}
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {[...groups].map(([due, items]) => (
              <section key={due}>
                <h3 className="mb-1 text-[15px] font-semibold text-[var(--ink-2)]">
                  {dayLabel(due)}
                </h3>
                <ul className="flex flex-col">
                  {items.map((task) => (
                    <li key={task.id}>
                      <Link
                        href={`/board/?task=${task.id}`}
                        aria-label={t.board.open(task.title)}
                        className="-mx-2 flex min-h-11 items-center gap-3 rounded-[14px] px-2 py-1.5 transition-colors hover:bg-[color-mix(in_srgb,var(--surface)_60%,transparent)]"
                      >
                        <span
                          className="size-2 shrink-0 rounded-full bg-accent-deep"
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate text-[17px] leading-snug font-medium">
                          {task.title}
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5 text-[15px] font-medium text-[var(--ink-2)]">
                          {columnName(task.column_id)}
                          {task.attachments.length > 0 && (
                            <>
                              · <Paperclip size={13} strokeWidth={2.4} />{" "}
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
        )}
      </div>
      {tasks.length > UPCOMING_MAX && (
        <Link
          href="/board/"
          className="mt-3 text-[15px] font-semibold text-[var(--ink-2)] hover:text-[var(--ink)] hover:underline"
        >
          {t.home.seeAll}
        </Link>
      )}
    </Pane>
  )
}
