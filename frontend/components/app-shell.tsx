"use client"

import type { ReactNode } from "react"

import { useSettings } from "@/lib/hooks"
import { Ambience } from "./ambience"
import { FocusProvider } from "./focus/focus-context"
import { MiniTimer } from "./focus/mini-timer"
import { Reminders } from "./reminders"
import { Nav } from "./nav"
import { SettingsButton } from "./settings-button"
import { Welcome } from "./welcome"

/**
 * Until the welcome is finished, it is the whole app: only the scene and the welcome
 * render, with no nav or page behind them. Nothing but the scene shows while settings load.
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { data } = useSettings()
  if (!data) return null
  if (!data.onboarded) return <Welcome settings={data} />
  return (
    <FocusProvider>
      <Ambience />
      <Nav />
      <MiniTimer />
      <main className="relative z-10">{children}</main>
      <SettingsButton />
      <Reminders />
    </FocusProvider>
  )
}
