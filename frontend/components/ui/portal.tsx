"use client"

import type { ReactNode } from "react"
import { createPortal } from "react-dom"

/**
 * Render overlays at <body> level so they stack above the fixed nav (page content lives in
 * a lower stacking context). Overlays only mount after user interaction, so `document` exists.
 */
export function Portal({ children }: { children: ReactNode }) {
  return createPortal(children, document.body)
}
