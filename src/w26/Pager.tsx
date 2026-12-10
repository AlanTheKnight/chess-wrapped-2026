import { useCallback, useEffect, useRef, useState, type PointerEvent, type ReactNode, type WheelEvent } from 'react'
import { Icon, PageShell, type PageDef } from './Page'

interface Props {
  pages: PageDef[]
  onExit: () => void
  /** Extra controls shown in the top bar, left of the close button (the mute button). */
  trailing?: ReactNode
}

interface Nav {
  index: number
  prev: number | null
  dir: 'next' | 'prev'
}

/**
 * Vertical story pager. Tap the right of the screen, swipe up or left, scroll or press → / space for the next page;
 * tap the left edge, swipe down or right, or press ← for the previous one. The top bar stays put during the push.
 */
export function Pager({ pages, onExit, trailing }: Props) {
  const [nav, setNav] = useState<Nav>({ index: 0, prev: null, dir: 'next' })
  const lock = useRef(0)

  const go = useCallback(
    (delta: 1 | -1) => {
      const now = performance.now()
      if (now - lock.current < 420) return
      setNav((n) => {
        const index = n.index + delta
        if (index < 0 || index >= pages.length) return n
        lock.current = now
        return { index, prev: n.index, dir: delta > 0 ? 'next' : 'prev' }
      })
    },
    [pages.length],
  )

  // Drop the outgoing page once the push has finished.
  useEffect(() => {
    if (nav.prev === null) return
    const id = setTimeout(() => setNav((n) => ({ ...n, prev: null })), 400)
    return () => clearTimeout(id)
  }, [nav.prev, nav.index])

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return
      if (['ArrowRight', 'ArrowDown', ' ', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        go(1)
      } else if (['ArrowLeft', 'ArrowUp', 'PageUp'].includes(e.key)) {
        e.preventDefault()
        go(-1)
      } else if (e.key === 'Escape') onExit()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [go, onExit])

  // Pointer: a tap on the left fifth goes back; a swipe up/left goes forward, down/right goes back.
  // `.pager { touch-action: none }` keeps the browser from claiming the drag as a scroll (which cancels it).
  const start = useRef<{ x: number; y: number } | null>(null)
  const onPointerDown = (e: PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY }
  }
  const onPointerCancel = () => {
    start.current = null
  }
  const onPointerUp = (e: PointerEvent) => {
    const s = start.current
    start.current = null
    if (!s) return
    if ((e.target as HTMLElement).closest('button, a, input')) return
    const dy = e.clientY - s.y
    const dx = e.clientX - s.x
    if (Math.abs(dy) > 40 && Math.abs(dy) >= Math.abs(dx)) return go(dy < 0 ? 1 : -1)
    if (Math.abs(dx) > 40) return go(dx < 0 ? 1 : -1)
    if (Math.abs(dx) > 10 || Math.abs(dy) > 10) return
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()
    go(e.clientX - rect.left < rect.width * 0.2 ? -1 : 1)
  }
  const wheel = useRef(0)
  const onWheel = (e: WheelEvent) => {
    wheel.current += e.deltaY
    if (Math.abs(wheel.current) > 60) {
      go(wheel.current > 0 ? 1 : -1)
      wheel.current = 0
    }
  }

  const { index, prev, dir } = nav
  const isLast = index === pages.length - 1

  return (
    <div className="pager" onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={onPointerCancel} onWheel={onWheel}>
      {prev !== null && (
        <PageShell
          key={`out-${prev}-${index}`}
          def={pages[prev]}
          className={`out-${dir}`}
          isLast={false}
          onNext={() => {}}
        />
      )}
      <PageShell
        key={`in-${index}`}
        def={pages[index]}
        className={prev !== null ? `in-${dir}` : ''}
        isLast={isLast}
        onNext={() => go(1)}
      />
      <div data-theme={pages[index].theme}>
        <div className="bar" onPointerUp={(e) => e.stopPropagation()}>
          <button className="iconbtn" onClick={() => go(-1)} disabled={index === 0} aria-label="Previous page">
            {Icon.back}
          </button>
          <span className="mark" aria-hidden="true">
            {Icon.knight}
          </span>
          <div className="bar__end">
            {trailing}
            <button className="iconbtn" onClick={onExit} aria-label="Close and start over">
              {Icon.close}
            </button>
          </div>
          <div className="dots" aria-label={`Page ${index + 1} of ${pages.length}`}>
            {pages.map((p, i) => (
              <i key={p.id} className={i <= index ? 'on' : ''} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
