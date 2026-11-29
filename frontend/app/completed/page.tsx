"use client"

import { useRouter } from "next/navigation"
import { useEffect } from "react"

/** Completed was renamed Archived; old links (and bookmarks) land on the new page. */
export default function CompletedRedirect() {
  const router = useRouter()
  useEffect(() => router.replace("/archived/"), [router])
  return null
}
