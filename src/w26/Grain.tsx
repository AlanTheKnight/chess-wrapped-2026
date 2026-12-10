import { useEffect, useRef } from 'react'
import { reducedMotion } from './motion'

let grainUrl: string | null = null
function grainTile() {
  if (grainUrl) return grainUrl
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  const im = g.createImageData(128, 128)
  for (let i = 0; i < im.data.length; i += 4) {
    const v = 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 13
    im.data[i] = im.data[i + 1] = im.data[i + 2] = v
    im.data[i + 3] = 255
  }
  g.putImageData(im, 0, 0)
  return (grainUrl = c.toDataURL('image/png'))
}

/** Monochrome film grain over the art, re-rolled 12 times a second. */
export function Grain() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current!
    el.style.backgroundImage = `url(${grainTile()})`
    if (reducedMotion) return
    const id = setInterval(() => {
      el.style.backgroundPosition = `${(Math.random() * 90) | 0}px ${(Math.random() * 90) | 0}px`
    }, 83)
    return () => clearInterval(id)
  }, [])
  return <div ref={ref} className="story__grain" aria-hidden="true" />
}
