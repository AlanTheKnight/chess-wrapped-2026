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

Pick a source on the first screen, or press **Try a demo instead** to see the whole story with generated games
(no network needed).

## Deploy to Firebase Hosting

The app is static (no backend), so Firebase Hosting is all it needs. `firebase.json` is already set up: it serves
`dist/`, falls back to `index.html`, caches hashed files for a year and keeps the page itself uncached.

```bash
# one-time
bun run firebase login                 # opens a browser to sign in with Google
bun run firebase projects:create chess-wrapped-<something-unique>   # or create it in console.firebase.google.com
bun run firebase use --add             # pick the project; writes .firebaserc

# every deploy
bun run deploy                         # builds, then uploads to https://<project-id>.web.app
bun run deploy:preview                 # same, to a temporary preview URL that expires in 7 days
```

Test the production build locally first with `bun run build && bunx firebase-tools@latest emulators:start --only hosting`
(add `--project demo-chess-wrapped` if you are not logged in) and open http://127.0.0.1:5002.

Before making the site public, read the note on the background music below.

## Analytics (optional)

Visitor counts use Google Analytics 4 (free). It stays off until you set a measurement ID:

```bash
cp .env.example .env.production   # then put your G-XXXXXXXXXX id in it
bun run deploy
```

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

The background track is read from the MP3 in the repository root (imported in `src/lib/music.ts`). If it is
third-party music, uploading it to a public site distributes it, so use a track you have the rights to before you deploy.

## Credits

The visual language follows [Wrapped ’26 Study](https://github.com/Dhaiwat10/spotify-wrapped-design-language),
an unofficial design study. Its token values are reused and its background-art math is ported with credit.
This project is unofficial and is **not affiliated with or endorsed by Spotify, chess.com or Lichess**. It uses none
of Spotify’s logo, typeface, artwork or copy (Archivo and Figtree stand in for the type).

## License

The code in this repository is released under the [MIT License](LICENSE). The license covers the code only. It does
not cover third-party material: the background music, and the design values taken from the Wrapped ’26 Study, which
has no license of its own.
