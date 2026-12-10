import { useEffect, useRef, useState } from 'react'

export const reducedMotion =
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function bezier(x1: number, y1: number, x2: number, y2: number) {
  const A = (a: number, b: number) => 1 - 3 * b + 3 * a
  const B = (a: number, b: number) => 3 * b - 6 * a
  const C = (a: number) => 3 * a
  const calc = (t: number, a: number, b: number) => ((A(a, b) * t + B(a, b)) * t + C(a)) * t
  const slope = (t: number, a: number, b: number) => 3 * A(a, b) * t * t + 2 * B(a, b) * t + C(a)
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let t = x
    for (let i = 0; i < 8; i++) {
      const s = slope(t, x1, x2)
      if (!s) break
      t -= (calc(t, x1, x2) - x) / s
    }
    return calc(Math.min(1, Math.max(0, t)), y1, y2)
  }
}

export const ease = {
  out: bezier(0.3, 0.95, 0.85, 1),
  count: bezier(0.45, 0, 0.4, 1),
}

/** Calls fn(seconds since start) every frame (or at `fps`) while mounted. */
export function useFrame(fn: (t: number) => void, fps = 0, active = true) {
  const ref = useRef(fn)
  ref.current = fn
  useEffect(() => {
    if (!active) return
    let raf = 0
    let last = -1e9
    const t0 = performance.now()
    const gap = fps ? 1000 / fps - 2 : 0
    const tick = (now: number) => {
      if (now - last >= gap) {
        last = now
        ref.current((now - t0) / 1000)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [fps, active])
}

/** Whole-number count from 0 to `to` over `ms`, on the count curve, starting after `delay`. */
export function useCountUp(to: number, ms = 1950, delay = 0) {
  const [v, setV] = useState(reducedMotion ? to : 0)
  const [done, setDone] = useState(reducedMotion)
  useEffect(() => {
    if (reducedMotion) return
    let raf = 0
    const t0 = performance.now() + delay
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - t0) / ms))
      setV(Math.round(ease.count(p) * to))
      if (p < 1) raf = requestAnimationFrame(tick)
      else setDone(true)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [to, ms, delay])
  return [v, done] as const
}
