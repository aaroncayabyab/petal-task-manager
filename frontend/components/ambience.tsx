"use client"

/**
 * Cute touches: a few small, slow things that follow the time of day, drawn between the
 * backdrop and the content and never clickable. Morning brings a sleepy sun and drifting
 * petals; afternoon a brighter sun, petals and the odd butterfly; evening a warm glow and
 * fireflies; night a dozing moon and twinkling stars.
 *
 * Off when Settings → Cute touches is off, or when the system asks for reduced motion.
 * Preview any time of day with ?tod=night.
 */

import { useSyncExternalStore, type CSSProperties } from "react"

import { useSettings, useTimeOfDay } from "@/lib/hooks"
import type { TimeOfDay } from "@/lib/time"
import "./ambience.css"

export function Ambience() {
  const { data } = useSettings()
  const tod = useTimeOfDay()
  const reducedMotion = useReducedMotion()
  if (!data?.cute || !tod || reducedMotion) return null
  return (
    <div aria-hidden="true" className="ambience" data-tod={tod}>
      <Sky tod={tod} />
    </div>
  )
}

function Sky({ tod }: { tod: TimeOfDay }) {
  switch (tod) {
    case "morning":
      return (
        <>
          <Sun sleepy />
          <Petals count={5} />
        </>
      )
    case "afternoon":
      return (
        <>
          <Sun />
          <Petals count={5} />
          <Butterfly />
        </>
      )
    case "evening":
      return (
        <>
          <div className="amb-dusk" />
          <Fireflies count={9} />
        </>
      )
    case "night":
      return (
        <>
          <Stars count={26} />
          <Moon />
        </>
      )
  }
}

/** A small round sun with a face: ^ ^ by day, softly smiling eyes in the morning. */
function Sun({ sleepy = false }: { sleepy?: boolean }) {
  return (
    <div className="amb-sun">
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <g
          className="amb-rays"
          stroke="#ffd36e"
          strokeWidth="5"
          strokeLinecap="round"
          opacity="0.85"
        >
          {Array.from({ length: 10 }, (_, i) => (
            <line
              key={i}
              x1="50"
              y1="6"
              x2="50"
              y2="15"
              transform={`rotate(${i * 36} 50 50)`}
            />
          ))}
        </g>
        <circle cx="50" cy="50" r="26" fill="url(#ambSun)" />
        <defs>
          <radialGradient id="ambSun" cx="0.4" cy="0.35">
            <stop offset="0" stopColor="#fffbe6" />
            <stop offset="1" stopColor="#ffd66b" />
          </radialGradient>
        </defs>
        <Face cx={50} cy={50} closed={sleepy} />
      </svg>
    </div>
  )
}

function Moon() {
  return (
    <div className="amb-moon">
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        <defs>
          <mask id="ambCrescent">
            <rect width="100" height="100" fill="white" />
            <circle cx="62" cy="40" r="28" fill="black" />
          </mask>
        </defs>
        <circle
          cx="50"
          cy="50"
          r="30"
          fill="#fff4d6"
          mask="url(#ambCrescent)"
        />
        <g
          stroke="#8a7656"
          strokeWidth="2.6"
          strokeLinecap="round"
          fill="none"
          opacity="0.8"
        >
          <path d="M30 56 q4 4 8 0" />
        </g>
        <ellipse
          cx="31"
          cy="64"
          rx="4.5"
          ry="2.8"
          fill="#ffb3bd"
          opacity="0.75"
        />
      </svg>
      <span className="amb-z">z</span>
      <span className="amb-z amb-z2">z</span>
    </div>
  )
}

/** Two eyes (^ ^ open, u u closed), a small smile and rosy cheeks. */
function Face({ cx, cy, closed }: { cx: number; cy: number; closed: boolean }) {
  const eye = (x: number) =>
    closed ? `M${x - 4} ${cy - 3} q4 4 8 0` : `M${x - 4} ${cy - 1} q4 -5 8 0`
  return (
    <g
      stroke="#6b4a36"
      strokeWidth="2.6"
      strokeLinecap="round"
      fill="none"
      opacity="0.85"
    >
      <path d={eye(cx - 9)} />
      <path d={eye(cx + 9)} />
      <path d={`M${cx - 4} ${cy + 7} q4 4 8 0`} strokeWidth="2.2" />
      <ellipse
        cx={cx - 14}
        cy={cy + 5}
        rx="4.5"
        ry="2.8"
        fill="#ff9aa8"
        stroke="none"
        opacity="0.7"
      />
      <ellipse
        cx={cx + 14}
        cy={cy + 5}
        rx="4.5"
        ry="2.8"
        fill="#ff9aa8"
        stroke="none"
        opacity="0.7"
      />
    </g>
  )
}

/** Deterministic pseudo-random numbers, so layouts are stable between renders. */
function seeded(seed: number) {
  let s = seed
  return () => (s = (s * 9301 + 49297) % 233280) / 233280
}

function Petals({ count }: { count: number }) {
  const rand = seeded(11)
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const style = {
          left: `${8 + rand() * 84}%`,
          "--dur": `${24 + rand() * 14}s`,
          "--delay": `${-rand() * 30}s`,
          "--sway": `${18 + rand() * 30}px`,
          "--size": `${9 + rand() * 6}px`,
        } as CSSProperties
        return (
          <span key={i} className="amb-petal" style={style}>
            <i />
          </span>
        )
      })}
    </>
  )
}

function Butterfly() {
  return (
    <div className="amb-butterfly">
      <svg viewBox="0 0 40 30" width="34" height="26">
        <g className="amb-wing amb-wing-l">
          <ellipse cx="13" cy="11" rx="9" ry="8" />
          <ellipse cx="14" cy="21" rx="6" ry="5" />
        </g>
        <g className="amb-wing amb-wing-r">
          <ellipse cx="27" cy="11" rx="9" ry="8" />
          <ellipse cx="26" cy="21" rx="6" ry="5" />
        </g>
        <rect x="19" y="8" width="2" height="16" rx="1" fill="#5b4636" />
      </svg>
    </div>
  )
}

function Fireflies({ count }: { count: number }) {
  const rand = seeded(5)
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const style = {
          left: `${10 + rand() * 80}%`,
          top: `${45 + rand() * 45}%`,
          "--dur": `${7 + rand() * 6}s`,
          "--delay": `${-rand() * 8}s`,
          "--dx": `${(rand() - 0.5) * 70}px`,
          "--dy": `${(rand() - 0.5) * 50}px`,
        } as CSSProperties
        return <span key={i} className="amb-firefly" style={style} />
      })}
    </>
  )
}

function Stars({ count }: { count: number }) {
  const rand = seeded(7)
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const size = 2 + rand() * 3
        const style = {
          left: `${4 + rand() * 92}%`,
          top: `${3 + rand() * 42}%`,
          width: `${size}px`,
          height: `${size}px`,
          "--dur": `${2.6 + rand() * 3}s`,
          "--delay": `${-rand() * 4}s`,
        } as CSSProperties
        return <span key={i} className="amb-star" style={style} />
      })}
    </>
  )
}

const REDUCED = "(prefers-reduced-motion: reduce)"
function useReducedMotion() {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia(REDUCED)
      mq.addEventListener("change", cb)
      return () => mq.removeEventListener("change", cb)
    },
    () => window.matchMedia(REDUCED).matches,
    () => false
  )
}
