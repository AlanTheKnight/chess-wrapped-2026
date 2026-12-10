import { useEffect, useRef } from 'react'
import { buildLut, FIELDS, type FieldKind } from './field'
import { reducedMotion } from './motion'

const RES_W = 100
const RES_H = Math.round((RES_W * 874) / 402)

/** Low-resolution field canvas, blurred and stretched to fill the frame. Animates at 30 fps. */
export function FieldArt({ kind, time = 0 }: { kind: FieldKind; time?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    const img = ctx.createImageData(RES_W, RES_H)
    const lut = buildLut(canvas)
    const field = FIELDS[kind]()
    const sx = 402 / RES_W
    const sy = 874 / RES_H

    const draw = (t: number) => {
      const d = img.data
      let i = 0
      for (let y = 0; y < RES_H; y++)
        for (let x = 0; x < RES_W; x++) {
          const s = field((x + 0.5) * sx, (y + 0.5) * sy, t)
          const k = (s <= 0 ? 0 : s >= 1 ? 255 : (s * 255) | 0) * 3
          d[i++] = lut[k]
          d[i++] = lut[k + 1]
          d[i++] = lut[k + 2]
          d[i++] = 255
        }
      ctx.putImageData(img, 0, 0)
    }

    draw(time)
    if (reducedMotion) return
    let raf = 0
    let last = 0
    const t0 = performance.now()
    const tick = (now: number) => {
      if (now - last >= 31) {
        last = now
        draw(time + (now - t0) / 1000)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [kind, time])

  return <canvas ref={ref} className="story__art" width={RES_W} height={RES_H} aria-hidden="true" />
}
