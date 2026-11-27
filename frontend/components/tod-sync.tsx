"use client"

import { useEffect } from "react"

import { useTimeOfDay } from "@/lib/hooks"

/** Keep html[data-tod] current (the boot script sets it before first paint). */
export function TodSync() {
  const tod = useTimeOfDay()
  useEffect(() => {
    if (tod) document.documentElement.dataset.tod = tod
  }, [tod])
  return null
}
