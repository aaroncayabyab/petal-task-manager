"use client"

import { CloudDrizzle, CloudRain, VolumeX, Waves, Wind } from "lucide-react"
import { mutate } from "swr"

import { Pane } from "@/components/glass"
import { api, type FocusSound, type Settings } from "@/lib/api"
import { act, useSettings } from "@/lib/hooks"
import { useT } from "@/lib/i18n"
import { cn } from "@/lib/utils"

const SOUNDS: { id: FocusSound; Icon: typeof Wind }[] = [
  { id: "none", Icon: VolumeX },
  { id: "rain", Icon: CloudRain },
  { id: "drizzle", Icon: CloudDrizzle },
  { id: "waves", Icon: Waves },
  { id: "brown", Icon: Wind },
]

/** Ambient sound while focusing: off, rain, raindrops, waves or soft noise, and its volume. */
export function SoundControl() {
  const { data } = useSettings()
  const t = useT()
  if (!data) return null
  const save = (patch: Partial<Settings>) => {
    void mutate("/api/settings", { ...data, ...patch }, { revalidate: false })
    void act(() => api.updateSettings(patch))
  }
  return (
    <Pane radius={28} className="flex h-14 items-center gap-1 pr-4 pl-1.5">
      <div
        role="radiogroup"
        aria-label={t.focus.sound}
        className="flex gap-0.5"
      >
        {SOUNDS.map(({ id, Icon }) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={data.focus_sound === id}
            aria-label={t.focus.sounds[id]}
            title={t.focus.sounds[id]}
            onClick={() => save({ focus_sound: id })}
            className={cn(
              "grid size-11 place-items-center rounded-full transition-colors",
              data.focus_sound === id
                ? "btn-solid"
                : "hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)]"
            )}
          >
            <Icon size={18} strokeWidth={2.3} />
          </button>
        ))}
      </div>
      {data.focus_sound !== "none" && (
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={data.focus_volume}
          aria-label={t.focus.volume}
          onChange={(e) =>
            void mutate(
              "/api/settings",
              { ...data, focus_volume: Number(e.target.value) },
              { revalidate: false }
            )
          }
          onPointerUp={(e) =>
            void act(() =>
              api.updateSettings({
                focus_volume: Number((e.target as HTMLInputElement).value),
              })
            )
          }
          onKeyUp={(e) =>
            void act(() =>
              api.updateSettings({
                focus_volume: Number((e.target as HTMLInputElement).value),
              })
            )
          }
          className="ml-2 w-24 accent-[var(--accent-deep)]"
        />
      )}
    </Pane>
  )
}
