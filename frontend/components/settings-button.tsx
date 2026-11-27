"use client"

import { Settings2 } from "lucide-react"
import { useState } from "react"

import { useT } from "@/lib/i18n"
import { SettingsSheet } from "./settings-sheet"

/**
 * Settings sit in the bottom-right corner, the quietest spot (content starts on the left),
 * and the sheet slides in from that same edge.
 */
export function SettingsButton() {
  const t = useT()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={t.nav.openSettings}
        title={t.nav.settings}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="settings-fab btn-solid fixed right-6 bottom-6 z-40 grid size-14 place-items-center rounded-full"
      >
        <Settings2 size={22} strokeWidth={2.3} />
      </button>
      <SettingsSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
