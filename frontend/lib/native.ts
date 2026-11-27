"use client"

import type { Mode } from "./api"

type Bridge = { set_appearance?: (mode: Mode) => Promise<void> }
type WithBridge = Window & { pywebview?: { api?: Bridge } }

/**
 * In the Mac app, make the native window frame (title bar, scrollbars) follow Petal's
 * Light/Dark/System choice; otherwise it follows macOS and can disagree with the page.
 * No-op in a browser. pywebview's bridge may not be ready yet on first load.
 */
export function syncNativeAppearance(mode: Mode) {
  const w = window as WithBridge
  const call = () =>
    void w.pywebview?.api?.set_appearance?.(mode)?.catch?.(() => {})
  if (w.pywebview?.api?.set_appearance) call()
  else window.addEventListener("pywebviewready", call, { once: true })
}
