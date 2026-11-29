"use client"

import { useTheme } from "next-themes"

import { useSettings, useTimeOfDay } from "@/lib/hooks"
import { isDeep, lookOf } from "@/lib/themes"

export type Tone = "day" | "night"

/**
 * Polarity of text set straight on the backdrop: white on the dark themes, and on the light
 * themes at night when "Darken with the time of day" has deepened the background; ink
 * otherwise (the light washes stay light enough for it in both Light and Dark).
 */
export function useSceneTone(): Tone {
  const { data } = useSettings()
  const tod = useTimeOfDay()
  if (data && isDeep(lookOf(data))) return "night"
  return data?.dim_with_time && tod === "night" ? "night" : "day"
}

/** Glass polarity (frosted-glass §8): dark glass in Dark mode. */
export function useTone(): Tone {
  const { resolvedTheme } = useTheme()
  return resolvedTheme === "dark" ? "night" : "day"
}
