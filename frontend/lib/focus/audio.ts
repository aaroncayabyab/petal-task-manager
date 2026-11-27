"use client"

/**
 * Focus sounds, generated in the browser (no audio files): a soft two-note chime for when
 * time's up, and three ambient beds (rain, waves, soft brown noise).
 *
 * Browsers only allow audio after a user gesture, so `unlock()` is called from the Start
 * button; everything after that may play on its own.
 */

import type { FocusSound } from "../api"

let ctx: AudioContext | null = null
let ambient: { stop: () => void; gain: GainNode; sound: FocusSound } | null =
  null

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
  }
  return ctx
}

/** Call from a click/tap so later sounds are allowed. */
export function unlock() {
  void audio()?.resume()
}

/** A gentle bell: two soft sine notes with a slow fade. */
export function chime() {
  const ac = audio()
  if (!ac) return
  const now = ac.currentTime
  for (const [freq, delay] of [
    [1046.5, 0], // C6
    [1318.5, 0.18], // E6
  ] as const) {
    const osc = ac.createOscillator()
    const gain = ac.createGain()
    osc.type = "sine"
    osc.frequency.value = freq
    gain.gain.setValueAtTime(0, now + delay)
    gain.gain.linearRampToValueAtTime(0.18, now + delay + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 1.8)
    osc.connect(gain).connect(ac.destination)
    osc.start(now + delay)
    osc.stop(now + delay + 2)
  }
}

function noiseBuffer(ac: AudioContext, brown: boolean): AudioBuffer {
  const seconds = 4
  const buf = ac.createBuffer(1, ac.sampleRate * seconds, ac.sampleRate)
  const data = buf.getChannelData(0)
  let last = 0
  for (let i = 0; i < data.length; i++) {
    const white = Math.random() * 2 - 1
    if (brown) {
      last = (last + 0.02 * white) / 1.02
      data[i] = last * 3.5
    } else {
      data[i] = white
    }
  }
  return buf
}

/** Start (or switch) the ambient bed. "none" stops it. */
export function playAmbient(sound: FocusSound, volume: number) {
  const ac = audio()
  if (!ac) return
  if (ambient?.sound === sound) return setAmbientVolume(volume)
  stopAmbient()
  if (sound === "none") return

  const master = ac.createGain()
  master.gain.value = 0
  master.connect(ac.destination)
  const src = ac.createBufferSource()
  src.buffer = noiseBuffer(ac, sound !== "rain")
  src.loop = true
  const stops: (() => void)[] = [() => src.stop()]

  if (sound === "rain") {
    // Bright, airy hiss: band-limited white noise.
    const hp = ac.createBiquadFilter()
    hp.type = "highpass"
    hp.frequency.value = 900
    const lp = ac.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 7000
    const g = ac.createGain()
    g.gain.value = 0.25
    src.connect(hp).connect(lp).connect(g).connect(master)
  } else if (sound === "waves") {
    // Deep noise whose loudness swells and recedes like surf.
    const lp = ac.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 650
    const swell = ac.createGain()
    swell.gain.value = 0.55
    const lfo = ac.createOscillator()
    lfo.frequency.value = 0.09
    const depth = ac.createGain()
    depth.gain.value = 0.45
    lfo.connect(depth).connect(swell.gain)
    lfo.start()
    stops.push(() => lfo.stop())
    src.connect(lp).connect(swell).connect(master)
  } else {
    const lp = ac.createBiquadFilter()
    lp.type = "lowpass"
    lp.frequency.value = 1200
    const g = ac.createGain()
    g.gain.value = 0.7
    src.connect(lp).connect(g).connect(master)
  }
  src.start()
  master.gain.linearRampToValueAtTime(volume, ac.currentTime + 1.2) // fade in
  ambient = { stop: () => stops.forEach((s) => s()), gain: master, sound }
}

export function setAmbientVolume(volume: number) {
  const ac = audio()
  if (ac && ambient)
    ambient.gain.gain.linearRampToValueAtTime(volume, ac.currentTime + 0.2)
}

export function stopAmbient() {
  const ac = audio()
  if (!ac || !ambient) return
  const { stop, gain } = ambient
  ambient = null
  gain.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6) // fade out
  setTimeout(stop, 700)
}
