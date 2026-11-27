"use client"

/**
 * The backdrop: a soft wash of the theme colour, airy in Light and a little richer in Dark.
 * Time-of-day touches (sun, petals, fireflies, stars) live in <Ambience />.
 */

import "./scene.css"

export function Scene() {
  return (
    <div aria-hidden="true" className="scene">
      <div className="scene-theme" />
      <div className="scene-dim" />
    </div>
  )
}
