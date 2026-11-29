"use client"

import { ThemeProvider, useTheme } from "next-themes"
import { useEffect, type ReactNode } from "react"
import { SWRConfig } from "swr"

import { fetcher } from "@/lib/api"
import { useSettings } from "@/lib/hooks"
import { rememberLanguage } from "@/lib/i18n"
import { syncNativeAppearance } from "@/lib/native"
import { applyDim, applyTheme, lookOf } from "@/lib/themes"
import { TodSync } from "./tod-sync"
import { ToastProvider } from "./toast"

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SWRConfig
      value={{ fetcher, revalidateOnFocus: true, keepPreviousData: true }}
    >
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <SettingsSync />
        <TodSync />
        <ToastProvider>{children}</ToastProvider>
      </ThemeProvider>
    </SWRConfig>
  )
}

/** The backend is the source of truth for theme and mode; mirror it onto <html>. */
function SettingsSync() {
  const { data } = useSettings()
  const { setTheme } = useTheme()
  useEffect(() => {
    if (!data) return
    applyTheme(lookOf(data))
    applyDim(data.dim_with_time)
    setTheme(data.mode)
    syncNativeAppearance(data.mode)
    rememberLanguage(data.ui_language)
    document.documentElement.dataset.cute = data.cute ? "on" : "off"
  }, [data, setTheme])
  return null
}
