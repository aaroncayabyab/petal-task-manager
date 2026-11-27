"use client"

/**
 * Daily reminders: in the morning and the evening (Settings → Reminders; 9:00 and 18:00 by
 * default), a gentle notification if any to-dos or board tasks are open.
 *
 * Checked every 30 seconds while Petal is open. Once a reminder's time has passed (within a
 * 3-hour catch-up window, e.g. Petal opened at 9:40), the app claims it from the backend,
 * which hands it out at most once per day across all open windows, and only when something
 * is actually open.
 */

import { useEffect, useRef } from "react"

import { api } from "@/lib/api"
import { useSettings } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { notify } from "@/lib/notify"
import { localISODate } from "@/lib/time"

const CATCH_UP_MS = 3 * 60 * 60 * 1000
const SLOTS = ["morning", "evening"] as const

export function Reminders() {
  const { data } = useSettings()
  const t = useT()
  const claimed = useRef<Record<string, string>>({}) // slot → local date already claimed here
  const latest = useRef({ data, t })
  useEffect(() => {
    latest.current = { data, t }
  })

  useEffect(() => {
    const check = async () => {
      const { data, t } = latest.current
      if (!data?.reminders_enabled) return
      const now = new Date()
      const today = localISODate(now)
      for (const slot of SLOTS) {
        if (claimed.current[slot] === today) continue
        const [h, m] = (
          slot === "morning" ? data.reminder_morning : data.reminder_evening
        )
          .split(":")
          .map(Number)
        const at = new Date(now)
        at.setHours(h, m, 0, 0)
        const since = now.getTime() - at.getTime()
        if (since < 0 || since > CATCH_UP_MS) continue
        claimed.current[slot] = today
        try {
          const r = await api.claimReminder(slot, today)
          if (r.send)
            notify(
              slot === "morning"
                ? t.reminders.morningTitle
                : t.reminders.eveningTitle,
              t.reminders.body(r.todos, r.tasks)
            )
        } catch {
          delete claimed.current[slot] // try again on the next check
        }
      }
    }
    void check()
    const id = setInterval(() => void check(), 30_000)
    return () => clearInterval(id)
  }, [])

  return null
}
