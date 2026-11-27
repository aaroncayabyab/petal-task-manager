"use client"

/**
 * Focus sounds, generated in the browser (no audio files): a soft two-note chime for when
 * time's up, and ambient beds (rain, gentle raindrops, waves, soft brown noise).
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
  if (sound === "drizzle") {
    const stop = raindrops(ac, master)
    master.gain.linearRampToValueAtTime(volume, ac.currentTime + 1.2) // fade in
    ambient = { stop, gain: master, sound }
    return
  }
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

/**
 * Light rain on a window: sparse, soft droplets (little filtered ticks and the odd rising
 * "plip"), spread left and right, over a barely-there airy hiss. Nothing low or rumbling, so
 * it never turns into a storm. Drops are scheduled a moment ahead at random intervals, so the
 * pattern never loops.
 */
function raindrops(ac: AudioContext, out: GainNode): () => void {
  // The air: very quiet, high, thin noise.
  const air = ac.createBufferSource()
  air.buffer = noiseBuffer(ac, false)
  air.loop = true
  const hp = ac.createBiquadFilter()
  hp.type = "highpass"
  hp.frequency.value = 2400
  const lp = ac.createBiquadFilter()
  lp.type = "lowpass"
  lp.frequency.value = 8000
  const airGain = ac.createGain()
  airGain.gain.value = 0.035
  air.connect(hp).connect(lp).connect(airGain).connect(out)
  air.start()

  // A tenth of a second of noise, reused for every tick.
  const tickBuf = ac.createBuffer(
    1,
    Math.round(ac.sampleRate * 0.1),
    ac.sampleRate
  )
  const data = tickBuf.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1

  const rand = (a: number, b: number) => a + Math.random() * (b - a)
  const pan = (at: number) => {
    const p = ac.createStereoPanner?.()
    if (!p) return out
    p.pan.setValueAtTime(rand(-0.8, 0.8), at)
    p.connect(out)
    return p as AudioNode
  }

  const tick = (at: number) => {
    const src = ac.createBufferSource()
    src.buffer = tickBuf
    const bp = ac.createBiquadFilter()
    bp.type = "bandpass"
    bp.frequency.value = rand(2200, 6500)
    bp.Q.value = rand(6, 14)
    const g = ac.createGain()
    const peak = rand(0.08, 0.35) ** 1.6 // mostly soft, a few closer drops
    const decay = rand(0.025, 0.07)
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(peak, at + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    src.connect(bp).connect(g).connect(pan(at))
    src.start(at)
    src.stop(at + decay + 0.02)
  }

  const plip = (at: number) => {
    // A water drop: a short sine that rises in pitch as it fades.
    const osc = ac.createOscillator()
    osc.type = "sine"
    const f = rand(1100, 2600)
    osc.frequency.setValueAtTime(f, at)
    osc.frequency.exponentialRampToValueAtTime(f * rand(1.6, 2.2), at + 0.03)
    const g = ac.createGain()
    g.gain.setValueAtTime(0, at)
    g.gain.linearRampToValueAtTime(rand(0.025, 0.06), at + 0.003)
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.06)
    osc.connect(g).connect(pan(at))
    osc.start(at)
    osc.stop(at + 0.08)
  }

  const perSecond = 9 // gentle: a drop roughly every 110 ms on average
  let next = ac.currentTime + 0.1
  const timer = setInterval(() => {
    while (next < ac.currentTime + 0.3) {
      if (Math.random() < 0.12) plip(next)
      else tick(next)
      next += -Math.log(1 - Math.random()) / perSecond
    }
  }, 100)
  return () => {
    clearInterval(timer)
    air.stop()
  }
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
