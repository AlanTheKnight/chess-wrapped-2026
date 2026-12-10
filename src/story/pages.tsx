import { positionAfter } from '../lib/board'
import { BRAND } from '../lib/brand'
import { DEMO_USER } from '../lib/demo'
import { SOURCES } from '../lib/source'
import type { WrappedStats } from '../lib/stats'
import { Board } from '../w26/Board'
import { Count, PlayerCard, RankList, TieredCount, tieredDuration } from '../w26/Blocks'
import { MonthChart, RatingChart, WldBar } from '../w26/Charts'
import { at, Icon, type PageDef } from '../w26/Page'
import { cardStats } from './card'

const fmt = (n: number) => n.toLocaleString('en-US')
const pct = (x: number) => `${Math.round(x * 100)}%`
const day = (ts: number) => new Date(ts * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`
/** Shrinks stat-grid numbers so four- and five-digit counts still fit a third of the frame. */
const gridSize = (max: number) => (max >= 10000 ? ' statgrid__v--xs' : max >= 1000 ? ' statgrid__v--md' : '')
const MONTH_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const GameLink = ({ href, children = 'View game' }: { href: string; children?: string }) => (
  <a className="pill pill--key pill--sm" href={href} target="_blank" rel="noreferrer">{children}</a>
)
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

interface Handlers {
  onShare: () => void
  onSaveImage: () => void
  onRestart: () => void
}

/**
 * The story, chapter by chapter. Each chapter keeps one key colour; adjacent chapters never share one.
 * Pages whose data is missing are left out.
 */
export function buildPages(s: WrappedStats, h: Handlers): PageDef[] {
  const site = SOURCES[s.source]
  const profileUrl = site.profileUrl
  const pages: (PageDef | false)[] = []
  const hours = Math.round(s.minutes / 60)

  /* ---- chapter 1 · lilac · the year in volume ---- */
  pages.push(
    {
      id: 'hello',
      theme: 'lilac',
      art: 'arcs',
      timer: 2800,
      hint: 'Tap or swipe up to continue',
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Chess Wrapped</p>
          <h1 className="h h--light d rv" style={at(100)}>
            <b>{s.displayName}</b>, your <b>2026</b> on the board is ready.
          </h1>
          <p className="body rv--fade" style={at(900)}>
            {s.username === DEMO_USER ? 'Sample data for illustration, not real games.' : "Let's replay it."}
          </p>
        </>
      ),
    },
    {
      id: 'games',
      theme: 'lilac',
      art: 'rings',
      timer: 2900,
      hideTimer: true,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>This year you played</p>
          <Count to={s.games} className="stat" delay={200} />
          <p className="h h--light d rv" style={at(100)}>games of chess</p>
          <p className="body rv--fade" style={at(1600)}>
            That's <b>{fmt(s.moves)} moves</b> across <b>{s.activeDays} days</b>.
          </p>
        </>
      ),
    },
    s.minutes > 0 && {
      id: 'minutes',
      theme: 'lilac',
      art: 'edge',
      timer: tieredDuration(s.minutes) + 1200,
      hideTimer: true,
      content: (
        <>
          <TieredCount total={s.minutes} />
          <p className="body rv--fade" style={at(tieredDuration(s.minutes) - 300)}>
            {hours >= 48 ? (
              <>That's <b>{fmt(hours)} hours</b>, or <b>{(hours / 24).toFixed(1)} full days</b> on the clock.</>
            ) : (
              <>That's <b>{fmt(hours)} hours</b> on the clock.</>
            )}
          </p>
        </>
      ),
    },
  )

  const busyMonth = s.monthly.reduce((b, m, i) => (m.games > s.monthly[b].games ? i : b), 0)
  if (s.monthly.filter((m) => m.games > 0).length >= 2)
    pages.push({
      id: 'months',
      theme: 'lilac',
      art: 'glows',
      timer: 3600,
      content: (
        <>
          <h2 className="h h--light d rv" style={at(0)}>
            <b>{MONTH_FULL[busyMonth]}</b> was your busiest month.
          </h2>
          <MonthChart monthly={s.monthly} />
          <p className="body rv--fade" style={at(1400)}>
            <b>{fmt(s.monthly[busyMonth].games)} games</b>, and you won {pct(s.monthly[busyMonth].wins / Math.max(1, s.monthly[busyMonth].games))} of them.
          </p>
        </>
      ),
    })

  /* ---- chapter 2 · coral · results ---- */
  pages.push(
    {
      id: 'results-teaser',
      theme: 'coral',
      art: 'blobs',
      timer: 2400,
      content: (
        <>
          <h2 className="h d rv" style={at(0)}>Not every game went your way.</h2>
          <p className="body rv--fade" style={at(800)}>But plenty of them did.</p>
        </>
      ),
    },
    {
      id: 'results',
      theme: 'coral',
      art: 'glows',
      timer: 3800,
      content: (
        <>
          <h2 className="h h--light d rv" style={at(0)}>
            You won <b>{pct(s.winRate)}</b> of your games.
          </h2>
          <div className="statgrid rv" style={at(200)}>
            {[
              ['Wins', s.wins],
              ['Draws', s.draws],
              ['Losses', s.losses],
            ].map(([label, v], i) => (
              <div key={label}>
                <Count to={v as number} className={`statgrid__v${gridSize(Math.max(s.wins, s.draws, s.losses))}`} delay={300 + i * 100} ms={1400} />
                <p className="statgrid__l d">{label}</p>
              </div>
            ))}
          </div>
          <p className="body rv--fade" style={at(1000)}>
            {s.winRate >= 0.5 ? 'More wins than losses. That is the whole game.' : 'Every loss is a lesson. You took a lot of classes.'}
          </p>
        </>
      ),
    },
    s.winMethods.length > 1 && {
      id: 'win-methods',
      theme: 'coral',
      art: 'none',
      timer: 4200,
      top: true,
      content: (
        <>
          <h2 className="h d rv rv--title" style={at(0)}>How you won</h2>
          <RankList
            rows={s.winMethods.map((m) => ({
              name: m.name,
              value: fmt(m.count),
              hint: `${fmt(m.count)} games, ${pct(m.count / Math.max(1, s.wins))} of your wins`,
            }))}
          />
        </>
      ),
    },
  )

  /* ---- chapter 3 · lime · openings ---- */
  if (s.openings.length >= 2)
    pages.push(
      {
        id: 'openings-teaser',
        theme: 'lime',
        art: 'fan',
        timer: 2400,
        content: (
          <>
            <h2 className="h d rv" style={at(0)}>You have a type.</h2>
            <p className="body rv--fade" style={at(800)}>It shows from move one.</p>
          </>
        ),
      },
      {
        id: 'openings',
        theme: 'lime',
        art: 'none',
        timer: 5500,
        top: true,
        content: (
          <>
            <h2 className="h d rv rv--title" style={at(0)}>Your top openings</h2>
            <RankList
              long
              rows={s.openings.map((o) => ({
                name: o.name,
                value: fmt(o.count),
                hint: `${fmt(o.count)} games · ${o.detail}`,
              }))}
            />
          </>
        ),
      },
      !!s.firstMoveWhite && {
        id: 'first-move',
        theme: 'lime',
        art: 'arcs',
        timer: 3000,
        content: (
          <>
            <p className="eyebrow d rv" style={at(0)}>With the white pieces, you opened</p>
            <p className="stat d rv--pop" style={at(150)}>1. {s.firstMoveWhite!.move}</p>
            <p className="body rv--fade" style={at(900)}>
              in <b>{pct(s.firstMoveWhite!.share)}</b> of your games.{' '}
              {s.firstMoveWhite!.share > 0.75 ? 'Why fix what works.' : 'You like to keep them guessing.'}
            </p>
          </>
        ),
      },
    )

  /* ---- chapter 3 (cont.) · lime · setups and weak spots ---- */
  const setups = s.openingBoards
    .map((b) => ({ b, pos: positionAfter(b.moves) }))
    .filter((x): x is { b: typeof x.b; pos: NonNullable<typeof x.pos> } => !!x.pos)
  const wr = (w: { wins: number; games: number }) => w.wins / Math.max(1, w.games)
  const both = s.byColor.white.games >= 10 && s.byColor.black.games >= 10
  const colorGap = wr(s.byColor.white) - wr(s.byColor.black)
  pages.push(
    setups.length > 0 && {
      id: 'setups',
      theme: 'lime',
      art: 'none',
      timer: 4200,
      content: (
        <>
          <h2 className="h h--light d rv" style={at(0)}>
            Your <b>favorite setups</b>, four moves in.
          </h2>
          <div className="boards">
            {setups.map(({ b, pos }, i) => (
              <figure key={b.color} className="rv--pop" style={{ ...at(250 + i * 150), flexBasis: setups.length === 1 ? 260 : undefined }}>
                <Board position={pos} size={190} flip={b.color === 'black'} label={`${b.name} as ${b.color}, after four moves`} />
                <figcaption>
                  <span className="boards__name d">{b.name}</span>
                  <span className="boards__sub">as {cap(b.color)} · {fmt(b.games)} games</span>
                </figcaption>
              </figure>
            ))}
          </div>
          <p className="body rv--fade" style={at(1200)}>This is where you usually find yourself.</p>
        </>
      ),
    },
    s.weakOpenings.length > 0 && {
      id: 'weak-openings',
      theme: 'lime',
      art: 'none',
      timer: 5200,
      top: true,
      content: (
        <>
          <h2 className="h d rv rv--title" style={at(0)}>Openings that gave you trouble</h2>
          <ul className="weak">
            {s.weakOpenings.map((o, i) => (
              <li key={o.name} className="rv" style={at(250 + i * 120)}>
                <span className="weak__name d">{o.name}</span>
                <span className="weak__txt">
                  <span>{o.wins} won · {o.draws} drawn · {o.losses} lost</span>
                  <b>{pct((o.wins + o.draws / 2) / o.games)} score</b>
                </span>
                <WldBar wins={o.wins} draws={o.draws} losses={o.losses} delay={500 + i * 120} />
              </li>
            ))}
          </ul>
          <p className="body rv--fade" style={at(1200)}>
            <b>{s.weakOpenings[0].name}</b> is the one to study before 2027.
          </p>
        </>
      ),
    },
    both && {
      id: 'colors',
      theme: 'lime',
      art: 'glows',
      timer: 3600,
      content: (
        <>
          <h2 className="h h--light d rv" style={at(0)}>
            {Math.abs(colorGap) < 0.03 ? (
              <>You are equally strong with <b>both colors</b>.</>
            ) : (
              <>You score better with <b>{colorGap > 0 ? 'White' : 'Black'}</b>.</>
            )}
          </h2>
          <div className="split rv" style={at(250)}>
            {[s.byColor.white, s.byColor.black].map((c, i) => (
              <div key={c.name}>
                <p className="split__l d">{c.name}</p>
                <p className="split__v d">{pct(wr(c))}</p>
                <WldBar wins={c.wins} draws={c.draws} losses={c.losses} delay={600 + i * 150} />
                <p className="split__t">{fmt(c.games)} games · {c.wins} won</p>
              </div>
            ))}
          </div>
          <p className="body rv--fade" style={at(1300)}>
            {Math.abs(colorGap) < 0.03 ? 'No favorite side. Respect.' : `A ${Math.round(Math.abs(colorGap) * 100)}-point gap. Time to practice the other side.`}
          </p>
        </>
      ),
    },
  )

  /* ---- chapter 4 · lilac · rating and streaks ---- */
  const r = s.ratings
  if (r) {
    const diff = r.end - r.start
    pages.push(
      {
        id: 'rating-teaser',
        theme: 'lilac',
        art: 'rings',
        timer: 2400,
        content: (
          <>
            <h2 className="h d rv" style={at(0)}>Your rating had a year too.</h2>
            <p className="body rv--fade" style={at(800)}>
              Let's look at <b>{r.timeClass}</b>, where you played <b>{fmt(r.games)}</b> rated games.
            </p>
          </>
        ),
      },
      {
        id: 'rating-peak',
        theme: 'lilac',
        art: 'edge',
        timer: 4400,
        hideTimer: true,
        content: (
          <>
            <p className="eyebrow d rv" style={at(0)}>Your peak {r.timeClass} rating</p>
            <Count to={r.peak} className="stat" delay={150} />
            <p className="body rv--fade" style={at(1500)}>
              Reached on <b>{day(r.peakDate)}</b>.
            </p>
            {s.ratingSeries.length >= 2 && (
              <RatingChart
                series={s.ratingSeries}
                peak={r.peak}
                label={`${r.timeClass} rating over the year, from ${r.start} to ${r.end}, peaking at ${r.peak}`}
              />
            )}
            <div className="statgrid rv" style={at(1700)}>
              <div>
                <p className="statgrid__v statgrid__v--sm d">{fmt(r.start)}</p>
                <p className="statgrid__l d">First game</p>
              </div>
              <div>
                <p className="statgrid__v statgrid__v--sm d">{fmt(r.end)}</p>
                <p className="statgrid__l d">Now</p>
              </div>
              <div>
                <p className="statgrid__v statgrid__v--sm d">{diff >= 0 ? `+${fmt(diff)}` : fmt(diff)}</p>
                <p className="statgrid__l d">Net</p>
              </div>
            </div>
          </>
        ),
      },
    )
  }
  if (s.longestStreak >= 2)
    pages.push({
      id: 'streak',
      theme: 'lilac',
      art: 'blobs',
      timer: 3200,
      hideTimer: true,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your longest winning streak</p>
          <Count to={s.longestStreak} className={s.longestStreak < 100 ? 'hero' : 'stat'} delay={150} />
          <p className="body rv--fade" style={at(1600)}>
            <b>{s.longestStreak} wins</b> in a row. Nobody could stop you.
          </p>
        </>
      ),
    })

  /* ---- chapter 5 · coral · habits and people ---- */
  pages.push(
    {
      id: 'habits-teaser',
      theme: 'coral',
      art: 'blobs',
      timer: 2400,
      content: (
        <>
          <h2 className="h d rv" style={at(0)}>You kept some interesting hours.</h2>
          <p className="body rv--fade" style={at(800)}>We noticed.</p>
        </>
      ),
    },
    !!s.topHour && {
      id: 'hour',
      theme: 'coral',
      art: 'arcs',
      timer: 3000,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your favorite hour at the board</p>
          <p className="year d rv--pop" style={at(150)}>{hourLabel(s.topHour!.hour)}</p>
          <p className="body rv--fade" style={at(900)}>
            <b>{pct(s.topHour!.share)}</b> of your games ended in that hour.
            {s.nightShare >= 0.15 && <> And <b>{pct(s.nightShare)}</b> ended after 10 PM.</>}
          </p>
        </>
      ),
    },
    !!s.busiestDay && {
      id: 'busiest',
      theme: 'coral',
      art: 'glows',
      timer: 3000,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your busiest day</p>
          <p className="date d rv" style={at(100)}>{day(s.busiestDay!.date)}</p>
          <p className="body rv--fade" style={at(900)}>
            <b>{s.busiestDay!.games} games</b> in one day.{' '}
            {s.busiestDay!.games >= 25 ? 'Were you okay?' : 'A proper session.'}
          </p>
        </>
      ),
    },
    s.rivals.length >= 3 && {
      id: 'rivals',
      theme: 'coral',
      art: 'none',
      timer: 5500,
      top: true,
      content: (
        <>
          <h2 className="h d rv rv--title" style={at(0)}>Your most-played opponents</h2>
          <RankList
            long
            rows={s.rivals.map((o) => ({ name: o.name, value: `${o.count}×`, hint: `Your record: ${o.detail}`, href: profileUrl(o.name) }))}
          />
        </>
      ),
    },
  )

  if (s.nemesis)
    pages.push({
      id: 'nemesis',
      theme: 'coral',
      art: 'rings',
      timer: 3200,
      actions: <GameLink href={profileUrl(s.nemesis.name)}>View profile</GameLink>,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your nemesis</p>
          <p className="h h--lg d rv" style={at(100)}>{s.nemesis.name}</p>
          <Count to={s.nemesis.losses} className="stat" delay={300} ms={1200} />
          <p className="h h--light d rv" style={at(200)}>losses</p>
          <p className="body rv--fade" style={at(1500)}>
            In <b>{s.nemesis.games} games</b> against them. Revenge is always one click away.
          </p>
        </>
      ),
    })

  /* ---- chapter 6 · lime · highlights ---- */
  const matePos = s.fastestMate ? positionAfter(s.fastestMate.moves) : null
  const highlight: (PageDef | false)[] = [
    !!s.bestWin && {
      id: 'best-win',
      theme: 'lime',
      art: 'rings',
      timer: 3200,
      actions: (
        <a className="pill pill--key pill--sm" href={s.bestWin!.url} target="_blank" rel="noreferrer">
          View game
        </a>
      ),
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your biggest scalp</p>
          <p className="h h--lg d rv" style={at(100)}>{s.bestWin!.opponent}</p>
          <Count to={s.bestWin!.rating} className="stat" delay={300} ms={1400} />
          <p className="body rv--fade" style={at(1200)}>
            Beaten in <b>{s.bestWin!.timeClass}</b> on <b>{day(s.bestWin!.date)}</b>.
          </p>
        </>
      ),
    },
    !!s.bestAccuracy && {
      id: 'accuracy',
      theme: 'lime',
      art: 'fan',
      timer: 3000,
      actions: <GameLink href={s.bestAccuracy!.url} />,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your sharpest game</p>
          <p className="stat d rv--pop" style={at(150)}>{s.bestAccuracy!.value.toFixed(1)}%</p>
          <p className="body rv--fade" style={at(900)}>
            accuracy against <b>{s.bestAccuracy!.opponent}</b> on <b>{day(s.bestAccuracy!.date)}</b>.
            {s.avgAccuracy && <> Your average in reviewed games: <b>{s.avgAccuracy.toFixed(1)}%</b>.</>}
          </p>
        </>
      ),
    },
    (!!s.fastestMate || !!s.longestGame) && {
      id: 'extremes',
      theme: 'lime',
      art: 'blobs',
      timer: 3400,
      actions: s.longestGame ? <GameLink href={s.longestGame.url}>Longest game</GameLink> : undefined,
      content: (
        <>
          <h2 className="h d rv" style={at(0)}>Some games were short. Some were not.</h2>
          <div className={`statgrid${s.fastestMate && s.longestGame ? ' statgrid--2' : ''} rv`} style={at(200)}>
            {s.fastestMate && (
              <div>
                <p className="statgrid__v d">{Math.ceil(s.fastestMate.plies / 2)}</p>
                <p className="statgrid__l d">moves to your fastest checkmate</p>
              </div>
            )}
            {s.longestGame && (
              <div>
                <p className="statgrid__v d">{Math.ceil(s.longestGame.plies / 2)}</p>
                <p className="statgrid__l d">moves in your longest game</p>
              </div>
            )}
          </div>
          <p className="body rv--fade" style={at(1000)}>
            {s.fastestMate ? <>The quick one was against <b>{s.fastestMate.opponent}</b>.</> : 'Patience is a skill.'}
          </p>
        </>
      ),
    },
    !!s.fastestMate && !!matePos?.mate && {
      id: 'mate',
      theme: 'lime',
      art: 'arcs',
      timer: 3400,
      actions: <GameLink href={s.fastestMate!.url} />,
      content: (
        <>
          <p className="eyebrow d rv" style={at(0)}>Your fastest checkmate</p>
          <div className="boardwrap rv--pop" style={{ ...at(200), width: 'min(300px, calc(100% - 48px))' }}>
            <Board position={matePos!} size={300} label={`Final position of your checkmate in ${Math.ceil(s.fastestMate!.plies / 2)} moves`} />
          </div>
          <p className="body rv--fade" style={at(1000)}>
            Mate in <b>{Math.ceil(s.fastestMate!.plies / 2)}</b> against <b>{s.fastestMate!.opponent}</b> on {day(s.fastestMate!.date)}.
          </p>
        </>
      ),
    },
  ]
  pages.push(...highlight)

  /* ---- chapter 7 · lilac · recap ---- */
  const card = cardStats(s)
  pages.push(
    {
      id: 'persona-teaser',
      theme: 'lilac',
      art: 'arcs',
      timer: 2600,
      content: (
        <>
          <h2 className="h d rv" style={at(0)}>If your year were a player…</h2>
          <p className="body rv--fade" style={at(800)}>it would be this one.</p>
        </>
      ),
    },
    {
      id: 'card',
      theme: 'lilac',
      art: 'glows',
      timer: 2600,
      actions: (
        <>
          <button className="pill pill--ghost" onClick={h.onSaveImage} aria-label="Save your card as an image">
            {Icon.download}
            Save
          </button>
          <button className="pill" onClick={h.onShare}>
            Share
          </button>
        </>
      ),
      content: (
        <>
          <PlayerCard name={s.username} persona={s.persona.name} avatar={s.avatar} stats={card} />
          <p className="body rv--fade" style={{ ...at(1000), marginTop: 22 }}>
            <b>{s.persona.name}.</b> {s.persona.line}
          </p>
        </>
      ),
    },
    {
      id: 'bye',
      theme: 'lilac',
      art: 'arcs',
      timer: 2400,
      actions: (
        <>
          {s.username !== DEMO_USER && (
            <a className="pill pill--ghost pill--sm" href={site.archiveUrl(s.username)} target="_blank" rel="noreferrer">
              Your games
            </a>
          )}
          <button className="pill pill--ghost" onClick={h.onRestart}>
            Try another player
          </button>
          <button className="pill" onClick={h.onShare}>
            Share
          </button>
        </>
      ),
      content: (
        <>
          <h2 className="h d rv" style={at(0)}>That's your 2026.</h2>
          <p className="body rv--fade" style={at(800)}>See you on the board in 2027.</p>
          <p className="credit rv--fade" style={{ ...at(1400), marginTop: 28, lineHeight: '22px' }}>
            Built by {BRAND.author}
            {BRAND.links.map((l) => (
              <span key={l.href}>
                {' · '}
                <a href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
              </span>
            ))}
            <br />
            <a href={BRAND.repo} target="_blank" rel="noreferrer">★ Star the project on GitHub</a>
          </p>
        </>
      ),
    },
  )

  return pages.filter((p): p is PageDef => !!p)
}

/** Plain-text summary for the share sheet or clipboard. */
export function shareText(s: WrappedStats): string {
  const lines = [
    `My Chess Wrapped ${s.year} — ${s.persona.name}`,
    `${fmt(s.games)} games · ${pct(s.winRate)} won · ${fmt(Math.round(s.minutes / 60))} hours`,
  ]
  if (s.ratings) lines.push(`Peak ${s.ratings.timeClass}: ${s.ratings.peak}`)
  if (s.openings[0]) lines.push(`Go-to opening: ${s.openings[0].name}`)
  if (s.longestStreak > 1) lines.push(`Longest win streak: ${s.longestStreak}`)
  return lines.join('\n')
}
