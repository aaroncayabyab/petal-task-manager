"use client"

import {
  CircleCheckBig,
  House,
  ListTodo,
  SquareKanban,
  Timer,
  type LucideIcon,
} from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"
import { Pane } from "./glass"
import { PetalMark } from "./petal-mark"
import { useTone } from "./scene/use-grade"

const LINKS: {
  href: string
  key: "home" | "todo" | "board" | "focus" | "completed"
  Icon: LucideIcon
}[] = [
  { href: "/", key: "home", Icon: House },
  { href: "/todo/", key: "todo", Icon: ListTodo },
  { href: "/board/", key: "board", Icon: SquareKanban },
  { href: "/focus/", key: "focus", Icon: Timer },
  { href: "/completed/", key: "completed", Icon: CircleCheckBig },
]

/** The floating capsule: the logo (chosen in Settings) and the pages. Settings live bottom-right. */
export function Nav() {
  const pathname = usePathname()
  const tone = useTone()
  const t = useT()
  const active = (href: string) =>
    href === "/"
      ? pathname === "/"
      : pathname.startsWith(href.replace(/\/$/, ""))

  return (
    <Pane
      as="nav"
      aria-label={t.nav.main}
      tint={tone === "night" ? 0.62 : 0.42}
      radius={28}
      className="fixed top-5 left-1/2 z-40 flex h-14 -translate-x-1/2 items-center gap-3 pr-2.5 pl-2 [--shade:24_34_64]"
    >
      <Link
        href="/"
        aria-label="Petal"
        title="Petal"
        className="logo grid size-10 place-items-center rounded-full transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]"
      >
        <PetalMark size={26} />
      </Link>
      <ul className="flex items-center gap-1">
        {LINKS.map((l) => (
          <li key={l.href}>
            <Link
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              title={t.nav[l.key]}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold whitespace-nowrap transition-colors duration-200",
                active(l.href)
                  ? "bg-[color-mix(in_srgb,var(--accent)_70%,transparent)] text-ink"
                  : "hover:bg-[color-mix(in_srgb,var(--ink)_10%,transparent)]"
              )}
            >
              <l.Icon
                size={16}
                strokeWidth={2.3}
                aria-hidden="true"
                className="shrink-0"
              />
              <span className="max-md:sr-only">{t.nav[l.key]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Pane>
  )
}
