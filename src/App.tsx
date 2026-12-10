import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { ApiError, type FetchProgress } from './lib/chesscom'
import { track } from './lib/analytics'
import { renderCardImage } from './lib/shareImage'
import { DEMO_USER, demoGames, demoProfile } from './lib/demo'
import { finishLoginIfRedirected, getToken, logout, startLogin } from './lib/lichessAuth'
import { BRAND } from './lib/brand'
import { useMusic } from './lib/music'
import { SOURCE_ORDER, SOURCES, type Source } from './lib/source'
import { computeStats, type WrappedStats } from './lib/stats'
import { buildPages, shareText } from './story/pages'
import { Backdrop, at } from './w26/Page'
import { Pager } from './w26/Pager'
import { SoundButton } from './w26/SoundButton'

const YEAR = 2026
const SOURCE_KEY = 'chess-wrapped:source'
const nameKey = (s: Source) => `chess-wrapped:last:${s}`

type Phase = 'entry' | 'loading' | 'story'

function useScale() {
  const calc = () => Math.min(window.innerWidth / 450, window.innerHeight / 874)
  const [scale, setScale] = useState(calc)
  useEffect(() => {
    const on = () => setScale(calc())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return scale
}

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* private mode: skip */
  }
}

function savedSource(): Source {
  return read(SOURCE_KEY) === 'lichess' ? 'lichess' : 'chesscom'
}

export default function App() {
  const scale = useScale()
  const music = useMusic()
  const sound = <SoundButton muted={music.muted} onToggle={music.toggle} />
  const [phase, setPhase] = useState<Phase>('entry')
  const [source, setSource] = useState<Source>(savedSource)
  const [name, setName] = useState(() => read(nameKey(savedSource())) ?? '')
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState<FetchProgress>({ done: 0, total: 0, games: 0 })
  const [stats, setStats] = useState<WrappedStats | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const site = SOURCES[source]

  const [loggedIn, setLoggedIn] = useState(() => !!getToken())

  useEffect(() => () => abort.current?.abort(), [])


  const restart = useCallback(() => {
    abort.current?.abort()
    abort.current = null
    setStats(null)
    setError(null)
    setPhase('entry')
  }, [])

  const showToast = useCallback((text: string) => {
    setToast(text)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2000)
  }, [])

  // Returning from lichess.org/oauth: finish the optional login, then go back to the Lichess form.
  useEffect(() => {
    finishLoginIfRedirected().then((r) => {
      if (r === 'none') return
      write(SOURCE_KEY, 'lichess')
      setSource('lichess')
      setName(read(nameKey('lichess')) ?? '')
      if (r === 'ok') {
        setLoggedIn(true)
        showToast('Logged in with Lichess')
        track('lichess_login')
      } else showToast('Lichess login didn’t complete')
    })
  }, [showToast])

  const share = useCallback(async () => {
    if (!stats) return
    const text = shareText(stats)
    track('share', { source: stats.source })
    try {
      if (navigator.share) await navigator.share({ title: 'Chess Wrapped 2026', text })
      else {
        await navigator.clipboard.writeText(text)
        showToast('Copied to clipboard')
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      showToast('Couldn’t share')
    }
  }, [stats, showToast])

  const saveImage = useCallback(async () => {
    if (!stats) return
    track('save_image', { source: stats.source })
    showToast('Preparing your card…')
    try {
      const blob = await renderCardImage(stats)
      const file = new File([blob], `chess-wrapped-2026-${stats.username.replace(/[^\w-]+/g, '')}.png`, { type: 'image/png' })
      // On phones, hand the image to the share sheet (Instagram, Messages…); on desktop, download it.
      if (window.matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Chess Wrapped 2026' })
        return
      }
      const url = URL.createObjectURL(file)
      const a = document.createElement('a')
      a.href = url
      a.download = file.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      showToast('Image saved')
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return
      showToast('Couldn’t make the image')
    }
  }, [stats, showToast])

  const pages = useMemo(
    () => (stats ? buildPages(stats, { onShare: share, onSaveImage: saveImage, onRestart: restart }) : []),
    [stats, share, saveImage, restart],
  )

  function pickSource(next: Source) {
    if (next === source) return
    write(nameKey(source), name.trim())
    write(SOURCE_KEY, next)
    setSource(next)
    setName(read(nameKey(next)) ?? '')
    setError(null)
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const user = name.trim()
    if (!user) return
    if (!site.nameRe.test(user)) {
      setError(site.nameHint)
      return
    }
    write(nameKey(source), user)
    write(SOURCE_KEY, source)
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setError(null)
    setProgress({ done: 0, total: 0, games: 0 })
    setPhase('loading')
    try {
      const profile = await site.fetchProfile(user, ctl.signal)
      const games = await site.fetchGames(user, YEAR, setProgress, ctl.signal)
      if (ctl.signal.aborted) return
      if (!games.length) {
        setError(`${profile.username} hasn't finished a game on ${site.label} in ${YEAR} yet.`)
        setPhase('entry')
        return
      }
      setStats(computeStats(profile.username || user, profile, games, YEAR, source))
      setPhase('story')
      track('story_ready', { source })
    } catch (err) {
      if (ctl.signal.aborted) return
      setError(
        err instanceof ApiError && err.status === 404
          ? `We couldn’t find that player on ${site.label}.`
          : err instanceof ApiError && err.status === 429
            ? err.message
            : `Couldn’t reach ${site.label}. Check your connection or try the demo.`,
      )
      setPhase('entry')
    }
  }

  function demo() {
    setError(null)
    setStats(computeStats(DEMO_USER, demoProfile(), demoGames(YEAR), YEAR, source))
    setPhase('story')
    track('demo_started')
  }

  const streaming = progress.total === 0 && progress.games > 0
  const pct = progress.total ? (progress.done / progress.total) * 100 : 100

  return (
    <div className="stage">
      <div className="frame" style={{ '--scale': scale } as CSSProperties}>
        {phase === 'entry' && (
          <section className="page" data-theme="lilac">
            <Backdrop art="arcs" />
            <div className="story__body">
              <p className="eyebrow d rv" style={at(0)}>Chess Wrapped 2026</p>
              <h1 className="h d rv" style={at(100)}>Your year on the board.</h1>
              <p className="body rv--fade" style={at(800)}>Pick where you play, then enter your username.</p>
              <form className="entry rv--fade" style={at(1000)} onSubmit={submit}>
                <div className="seg" role="radiogroup" aria-label="Where do you play?">
                  {SOURCE_ORDER.map((s) => (
                    <button
                      key={s}
                      type="button"
                      role="radio"
                      aria-checked={s === source}
                      className={s === source ? 'is-on' : ''}
                      onClick={() => pickSource(s)}
                    >
                      {SOURCES[s].label}
                    </button>
                  ))}
                </div>
                <input
                  className="field"
                  autoFocus
                  autoComplete="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  placeholder={`${site.label} username`}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  aria-label={`${site.label} username`}
                />
                <button className="pill" type="submit">Unwrap</button>
                <p className="entry__err" role="alert">{error}</p>
                {source === 'lichess' &&
                  (loggedIn ? (
                    <button
                      type="button"
                      className="linkbtn"
                      onClick={() => {
                        logout()
                        setLoggedIn(false)
                      }}
                    >
                      Logged in with Lichess · Log out
                    </button>
                  ) : (
                    <button type="button" className="linkbtn" onClick={() => void startLogin()}>
                      Optional: log in with Lichess for faster loading
                    </button>
                  ))}
                <button type="button" className="linkbtn" onClick={demo}>See a sample story (Hikaru)</button>
              </form>
              <p className="credit rv--fade" style={at(1200)}>
                Music: <a href="https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-drum-bass-instrumentals/shogun/" target="_blank" rel="noreferrer">“Shogun”</a>{' '}
                by 1000 Handz, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY</a>, compressed
              </p>
              <p className="credit rv--fade" style={{ ...at(1300), marginTop: 6 }}>
                Made by {BRAND.author}
                {BRAND.links.map((l) => (
                  <span key={l.href}>
                    {' · '}
                    <a href={l.href} target="_blank" rel="noreferrer">{l.label}</a>
                  </span>
                ))}
              </p>
            </div>
          </section>
        )}

        {phase === 'loading' && (
          <section className="page" data-theme="lilac">
            <Backdrop art="rings" />
            <div className="story__body">
              <h1 className="h d rv" style={at(0)}>Unwrapping {name.trim()}…</h1>
              <p className="body rv--fade" style={at(600)}>
                {progress.total
                  ? `Fetched ${progress.done} of ${progress.total} months · ${progress.games.toLocaleString('en-US')} games`
                  : streaming
                    ? `${progress.games.toLocaleString('en-US')} games so far from ${site.label}`
                    : `Looking up the player on ${site.label}…`}
              </p>
              <div
                className={`progress${progress.total ? '' : ' progress--indet'}`}
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.total ? Math.round(pct) : undefined}
              >
                <i style={progress.total ? { width: `${pct}%` } : undefined} />
              </div>
              <button type="button" className="linkbtn" style={{ marginTop: 24 }} onClick={restart}>Cancel</button>
            </div>
          </section>
        )}

        {phase === 'story' && stats && (
          <Pager key={`${stats.source}:${stats.username}`} pages={pages} onExit={restart} trailing={sound} />
        )}

        {phase !== 'story' && <div className="bar bar--solo">{sound}</div>}

        {toast && <div className="toast" role="status">{toast}</div>}
      </div>
    </div>
  )
}
