import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { FieldArt } from './FieldArt'
import type { FieldKind } from './field'
import { FloatingPieces } from './FloatingPieces'
import { Grain } from './Grain'
import { reducedMotion } from './motion'

export type Theme = 'lilac' | 'coral' | 'lime'
export type Art = FieldKind | 'glows' | 'edge' | 'none'

export interface PageDef {
  id: string
  theme: Theme
  art: Art
  /** Reading time in ms. The controls arrive when it ends. */
  timer: number
  /** Count pages hide the line: the count is the timer. */
  hideTimer?: boolean
  top?: boolean
  hint?: string
  actions?: ReactNode
  content: ReactNode
}

/** Inline style helper for staggered reveals. */
export const at = (ms: number) => ({ '--d': `${ms}ms` }) as CSSProperties

export const Icon = {
  down: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.2v17.4M5.2 13.9l6.8 6.8 6.8-6.8" />
    </svg>
  ),
  back: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.3 2.4 6.7 12l9.6 9.6" />
    </svg>
  ),
  download: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5v11M7 10l5 5 5-5M4.5 20h15" />
    </svg>
  ),
  close: (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 5l14 14M19 5 5 19" />
    </svg>
  ),
  knight: (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <path d="M9 27h14v-2.6c0-2.9-1.200-5-2.600-7.300 2 .5 3.500.1 4.300-1.300l-5.500-8.500C18.300 5.900 16 4.800 14 4.800l-.7 2.600-2.500 1.900-2.200 5.600 2 1.200 3.400-2.700 1.600.3c-2.200 2.600-3.700 5.400-4.900 8.400z" />
    </svg>
  ),
}

export function Backdrop({ art }: { art: Art }) {
  return (
    <>
      <BackdropArt art={art} />
      <FloatingPieces />
    </>
  )
}

function BackdropArt({ art }: { art: Art }) {
  if (art === 'none') return null
  if (art === 'glows') return <div className="story__glows" aria-hidden="true" />
  if (art === 'edge')
    return (
      <>
        <div className="story__glows" aria-hidden="true" style={{ opacity: 0.6 }} />
        <div className="story__edge" aria-hidden="true" />
      </>
    )
  return (
    <>
      <FieldArt kind={art} />
      <Grain />
    </>
  )
}

interface ShellProps {
  def: PageDef
  className?: string
  isLast: boolean
  onNext: () => void
}

export function PageShell({ def, className, isLast, onNext }: ShellProps) {
  const [done, setDone] = useState(reducedMotion)
  const [hint, setHint] = useState(false)

  useEffect(() => {
    if (reducedMotion) return
    const id = setTimeout(() => setDone(true), def.timer)
    return () => clearTimeout(id)
  }, [def.timer])

  useEffect(() => {
    if (!done || !def.hint) return
    const id = setTimeout(() => setHint(true), reducedMotion ? 0 : 1200)
    return () => clearTimeout(id)
  }, [done, def.hint])

  return (
    <section className={`page ${className ?? ''}`} data-theme={def.theme} aria-roledescription="story page">
      <Backdrop art={def.art} />
      <div className={`story__body${def.top ? ' story__body--top' : ''}`}>{def.content}</div>

      {!def.hideTimer && (
        <div className={`timer${done ? ' is-done' : ''}`} aria-hidden="true">
          <span className="timer__fill" style={{ animationDuration: `${def.timer}ms` }} />
        </div>
      )}

      {hint && def.hint && (
        <div className="hintline">
          <p className="hint">{def.hint}</p>
        </div>
      )}

      <div className={`controls${done ? ' is-in' : ''}`} onClick={(e) => e.stopPropagation()}>
        {!isLast && (
          <div className="next">
            <span className="next__label">Next</span>
            <button className="iconbtn" onClick={onNext} aria-label="Next page">
              {Icon.down}
            </button>
          </div>
        )}
        {def.actions}
      </div>
    </section>
  )
}
