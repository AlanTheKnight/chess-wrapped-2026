# Handoff: Chess Wrapped 2026

You are picking up a half-built project. Read this whole file before you change anything.

## Goal

A web app where someone types a chess.com username and gets their 2026 games as a story, in the style of Spotify Wrapped 2026. Stack: **React 19 + Vite 8 + TypeScript, with bun as the package manager** (`bun install`, `bun run dev`). Do not switch to npm or yarn.

The visual language follows the unofficial study at https://github.com/Dhaiwat10/spotify-wrapped-design-language. Its rules are in that repo's `project/README.md`, `project/motion.md` and `project/backgrounds.md`. Read them if you change any visuals. The main rules:
- One dark ground (`--ground`).
- One key colour per chapter (`data-theme="lilac" | "coral" | "lime"`). All copy is set in `--key`.
- White is only for chrome, hints and the active list row.
- Background art stays at the top and bottom edges, never in the middle third.
- Text fades and rises once, then holds still.
- The frame is a fixed 402×874 px, scaled to fit the screen. It never reflows.

That repo has **no license file**, so do not copy its code wholesale. We only reuse its token values and port its field-art math, with a credit comment.

## What already exists (done, don't redo)

| File | Status |
|---|---|
| `package.json`, `bun.lock`, `node_modules` | Deps installed: react, react-dom, vite, @vitejs/plugin-react, typescript, @types/react(-dom) |
| `vite.config.ts`, `tsconfig.json`, `index.html`, `public/favicon.svg`, `.gitignore` | Done. `index.html` loads Archivo + Figtree from Google Fonts and `/src/main.tsx` |
| `src/styles/tokens.css` | Design tokens copied from the study (colours, themes, spacing, durations, easings) |
| `src/styles/app.css` | All component CSS: `.stage`/`.frame` scaling, type classes (`.d .h .eyebrow .body .stat .hero .year .date`), page, art, grain, top bar, timer, controls, pills, reveal animations (`.rv`, `.rv--fade`, `.rv--pop`, `.rv--side`, `.rv--title`), page-push, ranklist, statgrid, player card, entry form (`.entry .field .entry__err .linkbtn .progress`), `.toast` |
| `src/lib/chesscom.ts` | `fetchProfile(username)` and `fetchYearGames(username, year, onProgress, signal)`. Requests run one at a time, with a retry on 429 |
| `src/lib/pgn.ts` | Reads clocks, ply count and first move from a PGN. Also `secondsPlayed` |
| `src/lib/stats.ts` | `computeStats(username, profile, games, year): WrappedStats`, `openingFamily()`, persona rules |
| `src/lib/demo.ts` | `DEMO_USER`, `demoProfile()`, `demoGames(year)`: deterministic synthetic games, no network |
| `src/w26/field.ts`, `FieldArt.tsx`, `Grain.tsx`, `motion.ts` | Animated background fields (`arcs`, `rings`, `blobs`, `fan`), film grain, easing, `useCountUp` |
| `src/w26/Page.tsx` | `PageDef` type, `PageShell` (art, body, timer, Next control, actions), `Backdrop`, `at(ms)` stagger helper, `Icon` |
| `src/w26/Pager.tsx` | `<Pager pages onExit>`: vertical push, tap/swipe/wheel/keyboard navigation, fixed top bar with dots |
| `src/w26/Blocks.tsx` | `RankList`, `Count`, `TieredCount` + `tieredDuration`, `PlayerCard` |
| `src/story/pages.tsx` | `buildPages(stats, { onShare, onRestart }): PageDef[]` (about 22 pages in 7 chapters) and `shareText(stats)` |

## What you must do

### 1. Create `src/main.tsx`

```tsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/tokens.css'
import './styles/app.css'
import App from './App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
```

### 2. Create `src/App.tsx`

Requirements:

- **Scaling.** Render `<div className="stage"><div className="frame" style={{'--scale': scale}}>…</div></div>`. Compute `scale = Math.min(innerWidth / 402, innerHeight / 874)` and recompute it on `resize`.
- **State machine.** `phase: 'entry' | 'loading' | 'story'`, plus `error: string | null`, `progress: {done, total, games}`, `stats: WrappedStats | null` and `toast: string | null`. `YEAR = 2026`.
- **Entry screen.** Render it as a static page, not inside the Pager: `<section className="page" data-theme="lilac">` with `<Backdrop art="arcs" />` and a `.story__body`. It contains:
  - eyebrow "Chess Wrapped 2026"
  - `h1.h.d` "Your year on the board."
  - body line "Enter your chess.com username."
  - a `<form className="entry">` with `<input className="field" autoFocus autoComplete="off" spellCheck={false} placeholder="chess.com username">` and a submit `<button className="pill">Unwrap</button>`
  - `<p className="entry__err">{error}</p>`
  - `<button type="button" className="linkbtn">Try a demo instead</button>`

  Use the reveal classes with `at()` delays so the elements enter in sequence. Use the `rv` classes, the same way `pages.tsx` does.
- **Loading screen.** Same page shell, theme `lilac`, art `rings`. Headline "Unwrapping {username}…", body "Fetched {done} of {total} months · {games} games". Below them, `<div className="progress"><i style={{width: pct}} /></div>`.
- **Submit flow.**
  1. Trim the username. If it is empty, do nothing.
  2. Validate it against `/^[A-Za-z0-9_-]{3,25}$/`. If it fails, set an error and return.
  3. Set `phase = 'loading'`. Create an `AbortController`.
  4. Call `fetchProfile`. If it throws `ChessComError` with status 404, show "We couldn't find that player on chess.com." and go back to entry.
  5. Call `fetchYearGames(name, YEAR, setProgress, signal)`.
  6. If there are 0 games, show "{name} hasn't finished a game in 2026 yet." and go back to entry.
  7. Otherwise `setStats(computeStats(name, profile, games, YEAR))` and `phase = 'story'`.
  8. Any other error, including a `TypeError` from fetch (CORS or network), shows "Couldn't reach chess.com. Check your connection or try the demo." and goes back to entry.
  9. Abort the controller on unmount or restart.
- **Demo.** Use `computeStats(DEMO_USER, demoProfile(), demoGames(YEAR), YEAR)` and go straight to `story`.
- **Story.** `const pages = useMemo(() => buildPages(stats, { onShare, onRestart }), [stats])`. Render `<Pager key={stats.username} pages={pages} onExit={onRestart} />`.
- **onShare.** Let `text = shareText(stats)`.
  - If `navigator.share` exists, call it with `{ title: 'Chess Wrapped 2026', text }` and ignore an AbortError.
  - Otherwise call `navigator.clipboard.writeText(text)` and show the toast "Copied to clipboard".
  - Render the toast as `<div className="toast">` inside `.frame` and clear it after 2 s.
- **onRestart.** Abort any fetch, clear stats and error, and set `phase = 'entry'`.
- **Remember the last username.** Store it in `localStorage` under `chess-wrapped:last` and prefill the input with it.

### 3. Typecheck and fix

Run `bun run typecheck`. TypeScript is v7. If `tsc -b` complains about `noEmit` or the build mode, change the scripts to `"typecheck": "tsc --noEmit"` and `"build": "tsc --noEmit && vite build"`.

These spots are likely to cause errors:
- `src/w26/Pager.tsx` uses the `React.PointerEvent` and `React.WheelEvent` types without importing `React`. Import the types instead: `import type { PointerEvent, WheelEvent } from 'react'`.
- `src/story/pages.tsx` has conditional entries typed `PageDef | false`. The `!!x && {...}` pattern can widen to `boolean`, so cast or restructure where the compiler complains.
- In `src/w26/Blocks.tsx`, `useEffect` in `RankList` returns `setActive(0)` in the reduced-motion branch. That returns `void`, which is OK. If TypeScript objects, split it into two statements.

### 4. Run and verify visually

1. Run `bun run dev` and open the URL it prints.
2. Click **Try a demo instead** and step through every page using a click, the → key and a swipe.

Check each of these:
- The field art animates and stays out of the middle third.
- Text rises in once and then holds still.
- The timer line runs, then Next fades in.
- The page push goes upward on next and downward on back. The top bar does not move.
- Count-ups land on the right number.
- On the minutes page, the colour steps through the tiers.
- In ranked lists, the active row cycles in white.
- The player card slides in from the right.
- Share copies text.
- "Try another player" returns to the entry screen.
- With reduced motion turned on, everything renders in its final state.

Fix anything that overflows the 402 px width. Long opening names, long usernames on the card and the 82 px stat numbers are the likely suspects. If needed, reduce font sizes in `app.css`, but stay within the tokens.

Then test a real username in the browser, for example `hikaru` or `magnuscarlsen`. A large account can take 12 sequential requests and many thousands of games, so check that it stays responsive. **CORS for `api.chess.com` from the browser is unverified.** The API is documented as CORS-enabled, but our curl test from the shell hit a Cloudflare challenge.

If browser fetches fail, add a Vite dev proxy in `vite.config.ts`:

```ts
server: { proxy: { '/chesscom': { target: 'https://api.chess.com', changeOrigin: true, rewrite: (p) => p.replace(/^\/chesscom/, '') } } }
```

Then make the API base in `chesscom.ts` `import.meta.env.DEV ? '/chesscom/pub' : 'https://api.chess.com/pub'`. If it still fails because of Cloudflare, report that to the user.

**Do not** spoof User-Agent headers or otherwise try to get around Cloudflare's bot protection.

### 5. Sanity-check the stats against real data

With a real account loaded, log `computeStats` output once and check it:
- `openingFamily` produces sensible names from the `eco` URLs.
- `minutes` is plausible: `secondsPlayed` adds up both players' clock use and skips daily games.
- `firstMoveWhite` is a SAN move like `e4`.
- No stat is `NaN`.

If a section has too little data, `buildPages` already drops the page. Keep that behaviour.

### 6. Write `README.md`

Keep it short. Cover:
- what the app is
- `bun install` and `bun run dev` / `bun run build`
- how it works: chess.com PubAPI, no backend, everything computed in the browser
- the demo mode
- a credit line for the design study, stating that it is unofficial and not affiliated with Spotify or chess.com

### 7. Commit

The repo is on branch `master` with no commits yet. The main branch is `main`. Before you commit, ask the user whether to commit on `master` or create `main`. End the commit message with:

```
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
```

Don't commit `node_modules` or `dist`. `.gitignore` already excludes them.

## Constraints

- No Spotify logo, typeface, artwork or copy. The mark is our own knight glyph (`Icon.knight`).
- Copy voice: second person, short, sentence case, no exclamation marks in headlines.
- Keep the story client-only. There is no backend and no API keys.
- Don't add heavy dependencies. chess.js, charting libraries and animation libraries are not needed.
