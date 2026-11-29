/** Typed client for the FastAPI backend. Same origin in production; NEXT_PUBLIC_API_BASE in dev. */

export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? ""

/** Presets are blush, sage, navy and black; the rest come from older versions (lib/themes). */
export type Theme =
  "blush" | "lavender" | "sage" | "peach" | "navy" | "black" | "plum" | "forest"
export type Mode = "light" | "dark" | "system"
export type Language = "en" | "es" | "ko" | "tl" | "it" | "pt" | "zh"
export type FocusSound = "none" | "rain" | "drizzle" | "waves" | "brown"
export type FocusKind = "pomodoro" | "countup"
export type Logo = "flower" | "bunny" | "butterfly" | "bow"

export interface Settings {
  name: string
  theme: Theme
  /** A custom "#rrggbb" theme colour; overrides `theme` when set. */
  accent_color: string | null
  mode: Mode
  logo: Logo
  onboarded: boolean
  ui_language: Language
  cute: boolean
  dim_with_time: boolean
  greeting_rotate: boolean
  greeting_language: Language
  greeting_today: Language | null
  greeting_today_date: string | null
  focus_minutes: number
  break_minutes: number
  long_break_minutes: number
  long_break_every: number
  focus_auto_start: boolean
  focus_chime: boolean
  focus_notify: boolean
  focus_sound: FocusSound
  focus_volume: number
  reminders_enabled: boolean
  reminder_morning: string
  reminder_evening: string
}

export interface FocusToday {
  date: string
  seconds: number
  sessions: number
  pomodoros: number
}

export interface Todo {
  id: number
  text: string
  position: number
  created_at: string
  done_at: string | null
}

export interface Column {
  id: number
  name: string
  position: number
  is_done: boolean
  /** "#rrggbb" for the header dot; null follows the theme accent. */
  color: string | null
}

export interface Attachment {
  id: number
  filename: string
  content_type: string
  size: number
  created_at: string
}

export interface Task {
  id: number
  title: string
  description: string
  due_date: string | null
  column_id: number | null
  position: number
  created_at: string
  done_at: string | null
  archived_at: string | null
  attachments: Attachment[]
  subtasks: Subtask[]
  tags: Tag[]
}

export interface Subtask {
  id: number
  text: string
  done: boolean
  position: number
  items: SubtaskItem[]
}

/** A checklist line under a subtask. */
export interface SubtaskItem {
  id: number
  text: string
  done: boolean
  position: number
}

export interface Tag {
  id: number
  name: string
  color: string
  position: number
}

export interface Board {
  columns: Column[]
  tasks: Task[]
  tags: Tag[]
}

export interface Today {
  date: string
  todos: Todo[]
  due_today: Task[]
  overdue: Task[]
  upcoming: Task[]
}

export interface Archive {
  todos: Todo[]
  tasks: Task[]
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message)
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(API_BASE + path, init)
  if (!res.ok) {
    let message = res.statusText
    try {
      const body = await res.json()
      message = typeof body.detail === "string" ? body.detail : message
    } catch {}
    throw new ApiError(res.status, message)
  }
  return (res.status === 204 ? undefined : await res.json()) as T
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
})

export const fetcher = <T>(path: string) => request<T>(path)

export const attachmentUrl = (id: number) => `${API_BASE}/api/attachments/${id}`

export const api = {
  updateSettings: (patch: Partial<Settings>) =>
    request<Settings>("/api/settings", json("PATCH", patch)),
  reset: () => request<void>("/api/reset", { method: "POST" }),

  recordFocus: (body: {
    kind: FocusKind
    seconds: number
    completed: boolean
    local_date: string
    intention: string
    todo_id: number | null
    task_id: number | null
  }) => request<unknown>("/api/focus/sessions", json("POST", body)),
  notify: (title: string, body: string) =>
    request<void>("/api/notify", json("POST", { title, body })),
  claimReminder: (slot: "morning" | "evening", local_date: string) =>
    request<{ send: boolean; todos: number; tasks: number }>(
      "/api/reminders/claim",
      json("POST", { slot, local_date })
    ),

  addTodo: (text: string) =>
    request<Todo>("/api/todos", json("POST", { text })),
  updateTodo: (id: number, patch: { text?: string; done?: boolean }) =>
    request<Todo>(`/api/todos/${id}`, json("PATCH", patch)),
  deleteTodo: (id: number) =>
    request<void>(`/api/todos/${id}`, { method: "DELETE" }),
  reorderTodos: (ids: number[]) =>
    request<Todo[]>("/api/todos/order", json("PUT", { ids })),

  addColumn: (name: string) =>
    request<Column>("/api/columns", json("POST", { name })),
  updateColumn: (id: number, patch: { name?: string; color?: string | null }) =>
    request<Column>(`/api/columns/${id}`, json("PATCH", patch)),
  deleteColumn: (id: number) =>
    request<void>(`/api/columns/${id}`, { method: "DELETE" }),
  reorderColumns: (ids: number[]) =>
    request<Column[]>("/api/columns/order", json("PUT", { ids })),

  addTask: (body: {
    title: string
    column_id: number
    description?: string
    due_date?: string | null
  }) => request<Task>("/api/tasks", json("POST", body)),
  updateTask: (
    id: number,
    patch: { title?: string; description?: string; due_date?: string | null }
  ) => request<Task>(`/api/tasks/${id}`, json("PATCH", patch)),
  moveTask: (id: number, column_id: number, index: number) =>
    request<Task>(`/api/tasks/${id}/move`, json("POST", { column_id, index })),
  /** Skip the day in Done: archive a finished task now. */
  archiveTask: (id: number) =>
    request<Task>(`/api/tasks/${id}/archive`, { method: "POST" }),
  restoreTask: (id: number) =>
    request<Task>(`/api/tasks/${id}/restore`, { method: "POST" }),
  deleteTask: (id: number) =>
    request<void>(`/api/tasks/${id}`, { method: "DELETE" }),

  uploadAttachments: (taskId: number, files: File[]) => {
    const form = new FormData()
    files.forEach((f) => form.append("files", f))
    return request<Attachment[]>(`/api/tasks/${taskId}/attachments`, {
      method: "POST",
      body: form,
    })
  },
  deleteAttachment: (id: number) =>
    request<void>(`/api/attachments/${id}`, { method: "DELETE" }),

  addSubtask: (taskId: number, text: string) =>
    request<Subtask>(`/api/tasks/${taskId}/subtasks`, json("POST", { text })),
  updateSubtask: (id: number, patch: { text?: string; done?: boolean }) =>
    request<Subtask>(`/api/subtasks/${id}`, json("PATCH", patch)),
  deleteSubtask: (id: number) =>
    request<void>(`/api/subtasks/${id}`, { method: "DELETE" }),
  reorderSubtasks: (taskId: number, ids: number[]) =>
    request<Subtask[]>(
      `/api/tasks/${taskId}/subtasks/order`,
      json("PUT", { ids })
    ),

  addSubtaskItem: (subtaskId: number, text: string) =>
    request<SubtaskItem>(
      `/api/subtasks/${subtaskId}/items`,
      json("POST", { text })
    ),
  updateSubtaskItem: (id: number, patch: { text?: string; done?: boolean }) =>
    request<SubtaskItem>(`/api/subtask-items/${id}`, json("PATCH", patch)),
  deleteSubtaskItem: (id: number) =>
    request<void>(`/api/subtask-items/${id}`, { method: "DELETE" }),

  /** Creates a tag, or returns the existing one with that name (ignoring case). */
  addTag: (name: string, color?: string) =>
    request<Tag>("/api/tags", json("POST", { name, color })),
  updateTag: (id: number, patch: { name?: string; color?: string }) =>
    request<Tag>(`/api/tags/${id}`, json("PATCH", patch)),
  deleteTag: (id: number) =>
    request<void>(`/api/tags/${id}`, { method: "DELETE" }),
  setTaskTags: (taskId: number, ids: number[]) =>
    request<Task>(`/api/tasks/${taskId}/tags`, json("PUT", { ids })),
}
