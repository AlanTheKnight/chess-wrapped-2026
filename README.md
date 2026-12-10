# Chess Wrapped 2026

Type a **chess.com** or **Lichess** username and get your 2026 games as a story, in the style of Spotify Wrapped:
games and hours played, results, favourite openings on real boards, the openings that hurt, rating chart, streaks,
late-night habits, your nemesis, your fastest checkmate, and a shareable player card.

## Run it

```bash
bun install
bun run dev      # http://localhost:5173
bun run build    # type-checks, then builds to dist/
```

Pick a source on the first screen, or press **See a sample story** to see the whole story with generated games
(no network needed).

Live: https://chess-wrapped-2026.r3mgus.workers.dev

## Deploy to GitHub Pages

The app is static, so GitHub Pages hosts it. `.github/workflows/deploy.yml` builds and publishes on every push to `main`.

One-time: in the repo go to **Settings → Pages → Build and deployment → Source: GitHub Actions**. After the next push the site is
live at `https://<user>.github.io/<repo>/`. Preview locally with `bun run build && bun run preview`.

Firebase Hosting is still configured as an alternative (`firebase.json`, `.firebaserc`): `bun run deploy` builds and uploads
to https://chess-wrapped-2026-8fcca.web.app. The relative asset base works for both hosts.

Before making the site public, read the note on the background music below.

## Analytics (optional)

Visitor counts use Google Analytics 4 (free). It stays off until you set a measurement ID:

```bash
cp .env.example .env.production   # then put your G-XXXXXXXXXX id in it (local builds)
```

On GitHub the workflow reads the repo variable `VITE_GA_MEASUREMENT_ID` (Settings → Secrets and variables → Actions → Variables)
and falls back to the project's ID. A measurement ID is public by design.

Only page views and three anonymous events are sent (`story_ready` and `share` with the source, `demo_started`);
usernames are never sent. It is disabled in dev and when the browser sends Do Not Track.

## How it works

- **No backend.** The browser calls the public APIs directly and computes everything locally.
- **chess.com**: Published-Data API, one request per month of 2026, fetched one at a time.
- **Lichess**: `/api/games/user/…` streamed as NDJSON (anonymous access, so large accounts take a while).
- Both are mapped to one internal game shape (`src/lib/chesscom.ts`, `src/lib/lichess.ts`), so stats, charts and
  boards are shared. Source differences live in `src/lib/source.ts`.
- `src/lib/stats.ts` turns games into the numbers; `src/story/pages.tsx` turns numbers into pages.
- Boards replay the real moves with [chess.js](https://github.com/jhlywa/chess.js).
- Mobile screens are full-bleed; on desktop the story sits in a 450 px frame scaled to the window.

## Music

The background track is `src/assets/ambient-shogun.m4a`: "Shogun" by 1000 Handz ([Free Music Archive](https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-drum-bass-instrumentals/shogun/),
CC BY), re-encoded to 64 kbps AAC. The credit is shown on the first screen (`src/App.tsx`).
Check the track's page on freemusicarchive.org for its licence and adjust the credit if it asks for more. To swap it, drop a new file in `src/assets/` and change the import in `src/lib/music.ts`
(`afconvert in.mp3 out.m4a -f m4af -d aac -s 0 -b 64000` on macOS).

## Credits

The visual language follows [Wrapped ’26 Study](https://github.com/Dhaiwat10/spotify-wrapped-design-language),
an unofficial design study. Its token values are reused and its background-art math is ported with credit.
This project is unofficial and is **not affiliated with or endorsed by Spotify, chess.com or Lichess**. It uses none
of Spotify’s logo, typeface, artwork or copy (Archivo and Figtree stand in for the type).

## License

The code in this repository is released under the [MIT License](LICENSE). The license covers the code only. It does
not cover third-party material: the background music, and the design values taken from the Wrapped ’26 Study, which
has no license of its own.
