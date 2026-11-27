"use client"

/**
 * Petal's mark, chosen in Settings → Logo: a five-petal flower (the default), a bunny, a
 * butterfly or a bow. Each is drawn in the theme accent with a cream detail, so every mark
 * follows the colour theme the way the flower always has.
 */

import type { Logo } from "@/lib/api"
import { useSettings } from "@/lib/hooks"

export const LOGOS: Logo[] = ["flower", "bunny", "butterfly", "bow"]

const FILL = "var(--accent)"
const LINE = "var(--accent-deep)"
const CREAM = "#ffe7a8"

/** The mark the person picked (the flower until settings load, and on the welcome). */
export function PetalMark({
  size = 22,
  className,
}: {
  size?: number
  className?: string
}) {
  const { data } = useSettings()
  return (
    <LogoMark logo={data?.logo ?? "flower"} size={size} className={className} />
  )
}

export function LogoMark({
  logo,
  size = 22,
  className,
}: {
  logo: Logo
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
    >
      {logo === "bunny" ? (
        <Bunny />
      ) : logo === "butterfly" ? (
        <Butterfly />
      ) : logo === "bow" ? (
        <Bow />
      ) : (
        <Flower />
      )}
    </svg>
  )
}

function Flower() {
  return (
    <>
      <g fill={FILL} stroke={LINE} strokeWidth="1.1">
        {[0, 72, 144, 216, 288].map((r) => (
          <ellipse
            key={r}
            cx="12"
            cy="6.6"
            rx="3.7"
            ry="5"
            transform={`rotate(${r} 12 12)`}
          />
        ))}
      </g>
      <circle
        cx="12"
        cy="12"
        r="2.6"
        fill={CREAM}
        stroke={LINE}
        strokeWidth="1"
      />
    </>
  )
}

function Bunny() {
  return (
    <>
      <g fill={FILL} stroke={LINE} strokeWidth="1.1">
        <ellipse
          cx="8.6"
          cy="7"
          rx="2.5"
          ry="5.4"
          transform="rotate(-12 8.6 7)"
        />
        <ellipse
          cx="15.4"
          cy="7"
          rx="2.5"
          ry="5.4"
          transform="rotate(12 15.4 7)"
        />
      </g>
      <g fill={CREAM}>
        <ellipse
          cx="8.6"
          cy="7.4"
          rx="1.05"
          ry="3.4"
          transform="rotate(-12 8.6 7.4)"
        />
        <ellipse
          cx="15.4"
          cy="7.4"
          rx="1.05"
          ry="3.4"
          transform="rotate(12 15.4 7.4)"
        />
      </g>
      <ellipse
        cx="12"
        cy="16.2"
        rx="6.6"
        ry="5.8"
        fill={FILL}
        stroke={LINE}
        strokeWidth="1.1"
      />
      <g fill={LINE}>
        <circle cx="9.5" cy="15.6" r="0.95" />
        <circle cx="14.5" cy="15.6" r="0.95" />
        <path d="M11.1 17.6h1.8l-.9 1z" />
      </g>
      <g fill={CREAM} opacity="0.9">
        <ellipse cx="8.1" cy="18" rx="1.1" ry="0.7" />
        <ellipse cx="15.9" cy="18" rx="1.1" ry="0.7" />
      </g>
    </>
  )
}

function Butterfly() {
  return (
    <>
      <g fill={FILL} stroke={LINE} strokeWidth="1.1">
        <ellipse
          cx="7.3"
          cy="9"
          rx="4.6"
          ry="4"
          transform="rotate(-24 7.3 9)"
        />
        <ellipse
          cx="16.7"
          cy="9"
          rx="4.6"
          ry="4"
          transform="rotate(24 16.7 9)"
        />
        <ellipse
          cx="8.3"
          cy="16.3"
          rx="3.3"
          ry="2.9"
          transform="rotate(24 8.3 16.3)"
        />
        <ellipse
          cx="15.7"
          cy="16.3"
          rx="3.3"
          ry="2.9"
          transform="rotate(-24 15.7 16.3)"
        />
      </g>
      <g fill={CREAM}>
        <circle cx="6.6" cy="8.8" r="1.3" />
        <circle cx="17.4" cy="8.8" r="1.3" />
      </g>
      <rect x="11.05" y="7" width="1.9" height="12.6" rx="0.95" fill={LINE} />
      <path
        d="M11.6 7.4C11 5.2 9.9 3.9 8.6 3.4M12.4 7.4c.6-2.2 1.7-3.5 3-4"
        fill="none"
        stroke={LINE}
        strokeWidth="1.1"
        strokeLinecap="round"
      />
    </>
  )
}

function Bow() {
  return (
    <>
      <g fill={FILL} stroke={LINE} strokeWidth="1.1" strokeLinejoin="round">
        <path d="M11 12.6 7.6 20.2l2.2-.5 1 1.9 2-8.4z" />
        <path d="m13 12.6 3.4 7.6-2.2-.5-1 1.9-2-8.4z" />
        <path d="M12 11C8.4 6 2.6 5.8 2.8 10.4 3 14.6 8.4 14.2 12 11z" />
        <path d="M12 11c3.6-5 9.4-5.2 9.2-.6-.2 4.2-5.6 3.8-9.2.6z" />
      </g>
      <g fill={CREAM} opacity="0.9">
        <ellipse
          cx="6.2"
          cy="9.6"
          rx="1.6"
          ry="0.9"
          transform="rotate(-18 6.2 9.6)"
        />
        <ellipse
          cx="17.8"
          cy="9.6"
          rx="1.6"
          ry="0.9"
          transform="rotate(18 17.8 9.6)"
        />
      </g>
      <rect
        x="10"
        y="8.9"
        width="4"
        height="4.4"
        rx="1.6"
        fill={FILL}
        stroke={LINE}
        strokeWidth="1.1"
      />
    </>
  )
}
