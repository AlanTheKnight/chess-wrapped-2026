// Background music. Browsers only allow sound after a user gesture, so playback starts on the first
// tap, click or key press, fades in, and loops. The mute choice is remembered.
import { useCallback, useEffect, useState } from 'react'
import trackUrl from '../assets/ambient-shogun.m4a'

const KEY = 'chess-wrapped:muted'
const VOLUME = 0.35
const FADE_MS = 1500

function readMuted() {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}

let audio: HTMLAudioElement | null = null
let muted = readMuted()
let started = false
let fade = 0

function track() {
  if (!audio) {
    audio = new Audio(trackUrl)
    audio.loop = true
    audio.preload = 'auto'
    audio.volume = 0
    audio.muted = muted
  }
  return audio
}

function fadeIn() {
  const a = track()
  cancelAnimationFrame(fade)
  const t0 = performance.now()
  const step = (now: number) => {
    // rAF timestamps can precede performance.now() taken above, so clamp to [0, 1] (volume rejects negatives).
    const p = Math.min(1, Math.max(0, (now - t0) / FADE_MS))
    a.volume = VOLUME * p
    if (p < 1) fade = requestAnimationFrame(step)
  }
  fade = requestAnimationFrame(step)
}

function start() {
  const a = track()
  if (!a.paused) return
  a.play()
    .then(() => {
      started = true
      fadeIn()
    })
    .catch(() => {
      /* still blocked: the next gesture tries again */
    })
}

/** Starts the music on the first gesture and returns the mute state and a toggle. */
export function useMusic() {
  const [isMuted, setIsMuted] = useState(muted)

  useEffect(() => {
    const go = () => start()
    window.addEventListener('pointerdown', go, { once: true })
    window.addEventListener('keydown', go, { once: true })
    // Don't keep playing in a hidden tab.
    const onVisibility = () => {
      if (!audio || !started) return
      if (document.hidden) audio.pause()
      else void audio.play().catch(() => {})
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pointerdown', go)
      window.removeEventListener('keydown', go)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  const toggle = useCallback(() => {
    muted = !muted
    try {
      localStorage.setItem(KEY, muted ? '1' : '0')
    } catch {
      /* private mode: skip */
    }
    track().muted = muted
    if (!muted) start()
    setIsMuted(muted)
  }, [])

  return { muted: isMuted, toggle }
}
