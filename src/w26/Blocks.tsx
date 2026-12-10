import { useEffect, useState } from 'react'
import { LOGO_KNIGHT, personaPiece } from '../story/card'
import { at, Icon } from './Page'
import { ease, reducedMotion, useCountUp } from './motion'

const fmt = (n: number) => n.toLocaleString('en-US')

/* ---------- ranked list: rows enter with a stagger, then the active row walks down ---------- */
export interface Row {
  name: string
  value: string
  hint?: string
  /** Makes the name a link that opens in a new tab. */
  href?: string
}

export function RankList({ rows, long, delay = 300 }: { rows: Row[]; long?: boolean; delay?: number }) {
  const [active, setActive] = useState(-1)
  useEffect(() => {
    if (reducedMotion) return setActive(0)
    let i = -1
    let id: ReturnType<typeof setTimeout>
    const step = () => {
      i = (i + 1) % rows.length
      setActive(i)
      id = setTimeout(step, 1300)
    }
    id = setTimeout(step, delay + rows.length * 100 + 700)
    return () => clearTimeout(id)
  }, [rows.length, delay])

  return (
    <ol className={`ranklist${long ? ' ranklist--long' : ''}`}>
      {rows.map((r, i) => (
        <li key={r.name} className={`rv${i === active ? ' is-active' : ''}`} style={at(delay + i * 100)}>
          <span className="ranklist__n">{i + 1}</span>
          <span className="ranklist__t d">
            {r.href ? (
              <a href={r.href} target="_blank" rel="noreferrer">
                {r.name}
                <span aria-hidden="true">↗</span>
              </a>
            ) : (
              r.name
            )}
          </span>
          <span className="ranklist__c">{r.value}</span>
          <span className="eq" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          {r.hint && <span className="ranklist__hint">{r.hint}</span>}
        </li>
      ))}
    </ol>
  )
}

/* ---------- a number that counts up from zero ---------- */
export function Count({ to, className, delay = 0, ms = 1950, suffix = '' }: {
  to: number; className: string; delay?: number; ms?: number; suffix?: string
}) {
  const [v] = useCountUp(to, ms, delay)
  return (
    <p className={`${className} d`} aria-label={`${fmt(to)}${suffix}`}>
      {fmt(v)}
      {suffix}
    </p>
  )
}

/* ---------- the four-stage minutes count with tier colours ---------- */
const STAGES = [
  { at: 0, from: 0, to: 500, ms: 1690 },
  { at: 2000, from: 500, to: 2000, ms: 700 },
  { at: 3000, from: 2000, to: 10000, ms: 680 },
  { at: 4000, from: 10000, to: Infinity, ms: 2000 },
]
const TIERS = [
  { at: 0, label: 'Warming up', color: 'var(--tier-1)' },
  { at: 1000, label: 'Finding your rhythm', color: 'var(--tier-2)' },
  { at: 2000, label: 'Deep in the zone', color: 'var(--lilac)' },
  { at: 3000, label: 'Absolutely hooked', color: 'var(--lime)' },
]

/** How long the tiered count runs for a total, in ms. */
export function tieredDuration(total: number) {
  if (total <= 500) return 1690
  if (total <= 2000) return 2700
  if (total <= 10000) return 3680
  return 6000
}

export function TieredCount({ total }: { total: number }) {
  const [t, setT] = useState(reducedMotion ? 1e9 : 0)
  useEffect(() => {
    if (reducedMotion) return
    let raf = 0
    const t0 = performance.now()
    const end = tieredDuration(total)
    const tick = (now: number) => {
      // rAF timestamps can precede performance.now() taken in the effect; never go negative.
      const e = Math.max(0, now - t0)
      setT(e)
      if (e < end + 50) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [total])

  let value = 0
  for (const s of STAGES) {
    if (t < s.at || s.from >= total) break
    const target = Math.min(s.to, total)
    const p = Math.min(1, (t - s.at) / s.ms)
    value = Math.round(s.from + (target - s.from) * ease.count(p))
  }
  // A tier only shows once the count can actually get there.
  const maxTier = total > 2000 ? 3 : total > 500 ? 2 : 1
  const tier = TIERS[Math.min(maxTier, TIERS.filter((x) => t >= x.at).length - 1)]

  return (
    <div className="tiered" style={{ color: tier.color, transition: 'color 350ms var(--ease-out)' }}>
      <p key={tier.label} className="eyebrow d rv--pop" style={{ animationDuration: '300ms' }}>
        {tier.label}
      </p>
      <p className="stat d" aria-label={`${fmt(total)} minutes`}>
        {fmt(value)}
      </p>
      <p className="h h--light d" style={{ marginTop: 4 }}>
        minutes
      </p>
    </div>
  )
}

/* ---------- the recap card ---------- */
export interface CardStat {
  label: string
  value: string
}

export function PlayerCard({ name, persona, avatar, stats }: {
  name: string; persona: string; avatar?: string; stats: CardStat[]
}) {
  const piece = personaPiece(persona)
  return (
    <div className="card rv--side" style={at(100)}>
      <div className="card__board" aria-hidden="true" />
      <div className="card__photo">
        {avatar ? <img src={avatar} alt="" referrerPolicy="no-referrer" /> : <span>{Icon.knight}</span>}
      </div>
      <span className="card__piece" role="img" aria-label={`${piece.name} piece`}>{piece.glyph}</span>
      <div className="card__spine" aria-hidden="true">
        <svg className="card__logo" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="16" />
          <path d={LOGO_KNIGHT} />
        </svg>
        <span className="card__lockup">
          WRAPPED <em>26</em>
        </span>
        <span className="card__role d">{persona}</span>
      </div>
      <p className="card__name">{name}</p>
      <p className="card__persona d">{persona}</p>
      <div className="card__rule" />
      <dl className="card__stats">
        {stats.map((s) => (
          <div key={s.label}>
            <dt className="d">{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
      <div className="card__glitter" />
    </div>
  )
}
