import { at } from './Page'

const fmt = (n: number) => n.toLocaleString('en-US')
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

/* ---------- rating line ----------
   One series, so no legend: the peak and the last point are labelled directly. A 2 px line, a faint
   area under it, and three recessive grid lines. The line draws itself once, then holds still. */
export function RatingChart({ series, peak, label }: { series: { t: number; r: number }[]; peak: number; label: string }) {
  const W = 354, H = 168, L = 0, R = 0, T = 26, B = 24
  const lo = Math.min(...series.map((p) => p.r))
  const hi = Math.max(...series.map((p) => p.r))
  const pad = Math.max(10, (hi - lo) * 0.1)
  const y0 = lo - pad, y1 = hi + pad
  const t0 = series[0].t, t1 = series[series.length - 1].t
  const X = (t: number) => L + ((t - t0) / Math.max(1, t1 - t0)) * (W - L - R)
  const Y = (r: number) => T + (1 - (r - y0) / (y1 - y0)) * (H - T - B)
  const pts = series.map((p) => [X(p.t), Y(p.r)] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  const area = `${line}L${pts[pts.length - 1][0].toFixed(1)} ${H - B}L${pts[0][0].toFixed(1)} ${H - B}Z`
  const peakPoint = series.find((p) => p.r === peak) ?? series[0]
  const last = series[series.length - 1]
  const px = X(peakPoint.t), py = Y(peakPoint.r)
  const lx = X(last.t), ly = Y(last.r)
  const month = (t: number) => new Date(t * 1000).toLocaleDateString('en-US', { month: 'short' })
  const grid = [0, 0.5, 1].map((f) => T + f * (H - T - B))

  return (
    <svg className="chart rv--fade" style={at(500)} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {grid.map((g) => <line key={g} x1={0} x2={W} y1={g} y2={g} className="chart__grid" />)}
      <path d={area} className="chart__area" />
      <path d={line} pathLength={1} className="chart__line" />
      <g className="chart__late">
        <circle cx={px} cy={py} r={4.5} className="chart__dot" />
        <text x={Math.min(Math.max(px, 22), W - 22)} y={py - 11} textAnchor="middle" className="chart__lbl chart__lbl--strong">
          {fmt(peak)}
        </text>
        {Math.abs(lx - px) > 36 && (
          <>
            <circle cx={lx} cy={ly} r={3.5} className="chart__dot chart__dot--soft" />
            <text x={lx} y={ly - 10} textAnchor="end" className="chart__lbl">{fmt(last.r)}</text>
          </>
        )}
      </g>
      <text x={0} y={H - 4} className="chart__lbl">{month(t0)}</text>
      <text x={W} y={H - 4} textAnchor="end" className="chart__lbl">{month(t1)}</text>
    </svg>
  )
}

/* ---------- games per month ----------
   Bars are 4 px rounded at the data end and anchored to the baseline. Only the busiest month is
   labelled, in full key; the rest are dimmed. */
export function MonthChart({ monthly }: { monthly: { games: number; wins: number }[] }) {
  const W = 354, H = 170, T = 26, B = 22
  const base = H - B
  const max = Math.max(1, ...monthly.map((m) => m.games))
  const best = monthly.findIndex((m) => m.games === max)
  const slot = W / 12
  const bw = 18
  return (
    <svg
      className="chart"
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`Games per month. Busiest: ${MONTH_NAMES[best]}, ${max} games.`}
    >
      <defs>
        <clipPath id="months-clip"><rect x={0} y={0} width={W} height={base} /></clipPath>
      </defs>
      <line x1={0} x2={W} y1={base} y2={base} className="chart__grid chart__grid--base" />
      <g clipPath="url(#months-clip)">
        {monthly.map((m, i) => {
          const h = m.games ? Math.max(4, (m.games / max) * (base - T)) : 0
          const x = i * slot + (slot - bw) / 2
          return (
            <rect
              key={i}
              x={x}
              y={base - h}
              width={bw}
              height={h + 4}
              rx={4}
              className={`chart__bar${i === best ? ' chart__bar--hot' : ''}`}
              style={{ ...at(300 + i * 60), transformOrigin: `${x + bw / 2}px ${base}px` }}
            >
              <title>{`${MONTH_NAMES[i]}: ${m.games} games`}</title>
            </rect>
          )
        })}
      </g>
      <text x={best * slot + slot / 2} y={base - (max / max) * (base - T) - 8} textAnchor="middle" className="chart__lbl chart__lbl--strong chart__late">
        {fmt(max)}
      </text>
      {monthly.map((_, i) => (
        <text key={i} x={i * slot + slot / 2} y={H - 5} textAnchor="middle" className="chart__lbl">{MONTHS[i]}</text>
      ))}
    </svg>
  )
}

/* ---------- win / draw / loss bar ---------- */
export function WldBar({ wins, draws, losses, delay = 0 }: { wins: number; draws: number; losses: number; delay?: number }) {
  const total = Math.max(1, wins + draws + losses)
  const seg = (n: number, cls: string) =>
    n > 0 && <i className={`wld__${cls}`} style={{ flexGrow: n / total }} />
  return (
    <div className="wld" style={at(delay)} role="img" aria-label={`${wins} won, ${draws} drawn, ${losses} lost`}>
      {seg(wins, 'w')}
      {seg(draws, 'd')}
      {seg(losses, 'l')}
    </div>
  )
}
