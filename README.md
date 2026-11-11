# ChessDex

ChessDex is a Chrome extension that tells you who you are playing on Chess.com and Lichess. A small card on the game page gives a one-line verdict on your opponent and a few facts; the side panel has the full report; and every opponent you face is saved to your own Dex with your record, notes and tags.

It is free, has no account and no server. It reads public data only, and everything it stores stays in your browser.

## What it does

**On the game page**
- A pill beside the opponent's name (rating and last five results) and a card with:
  - a verdict line, for example "On a 4-game losing streak · often loses on time";
  - rating and peak for the time control being played;
  - last ten results;
  - account age;
  - how their losses end (on time, resignation, checkmate, abandonment);
  - their most-played opening against your colour;
  - neutral account signals (new account, fast rating climb, unusually high win rate);
  - your record against them, and a "seen before" marker with your notes on a rematch.
- The card sits in free space under the board when there is room. Otherwise it appears over the move list for a few seconds and folds back into the pill. Drag it by its top edge to move it; the spot is remembered.
- `Alt+Shift+D` shows or hides it.
- If the opponent cannot be detected, the card asks for a username instead of failing silently.

**In the side panel**
- The full scouting report: all ratings, form, results by colour, how games end, top openings for each colour, account signals and player-type badges with the statistic behind each one.
- Look up any username on either site.
- A review of your own last finished game: where it turned, your key mistakes, and a link to the full analysis on Lichess.

**The Dex**
- Every opponent you face, numbered in the order you met them, with head-to-head record, games, notes and tags.
- Search, filter by site or tag, sort; export and import as JSON.

## Fair play

- The chess engine (Stockfish 17.1, bundled) only ever runs on games that are already finished. ChessDex never evaluates a position from a game in progress.
- Everything shown during a game comes from the opponent's public profile and past games.
- "Hide during the game, show after" in the settings keeps the card closed until the game is over, for players who would rather see nothing while playing.
- Account signals are plain facts (account age, rating change, win rate). ChessDex does not score or label anyone as a cheater.

Check the fair-play rules of the site you play on and use the settings to match them.

## Privacy and permissions

| Permission | Why |
| --- | --- |
| `storage` | Settings and the Dex, kept in the browser |
| `sidePanel` | The full report beside the game |
| `https://www.chess.com/*`, `https://lichess.org/*` | Read the usernames on the game page and draw the card |
| `https://api.chess.com/*` | Chess.com's public data API |

ChessDex makes requests only to the [Chess.com Published Data API](https://www.chess.com/news/view/published-data-api) and the [Lichess API](https://lichess.org/api), without credentials. It does not run on any other website.

## How it is built

```text
chess-dex/
├── chrome-extension/        Manifest and background service worker
│   └── src/background/      Fetching, analysis, caching, Dex recording
├── pages/
│   ├── content/             Scripts injected into Chess.com and Lichess
│   │   └── src/
│   │       ├── selectors.ts Every assumption about the two sites' markup
│   │       ├── card.ts      The pill and card (plain DOM in a shadow root)
│   │       └── core.ts      Lifecycle: detect the game, ask the worker, draw
│   └── app/                 React pages: popup, side panel, Dex, welcome
├── services/                Shared logic
│   ├── chesscom.ts, lichess.ts   Public API clients, normalised to one game shape
│   ├── scout.ts             Report, signals, badges, verdict, card view (pure)
│   ├── scoutService.ts      Fetch with a 10-minute cache
│   ├── dex.ts               The Dex (IndexedDB)
│   ├── review.ts            Post-game review summary
│   └── engineAnalysisService.ts  Stockfish over a finished game
├── tests/                   Unit tests and saved page snapshots
└── packages/                Build tooling (Vite, Tailwind, HMR, i18n, zip)
```

The content scripts are about 14 KB each, load at `document_idle`, do nothing on pages that are not games, and never poll. All network requests and analysis run in the background worker.

### When a site changes its page

`pages/content/src/selectors.ts` is the only file that knows the markup of Chess.com and Lichess. `tests/selectors.test.ts` runs it against saved snapshots in `tests/fixtures/`. To fix a breakage: save a fresh snapshot, watch the test fail, update the selectors.

The fixtures:

| File | Source |
| --- | --- |
| `lichess-live.html` | Captured from a Lichess game in progress |
| `chesscom-finished.html` | Captured from a finished Chess.com game, logged out |
| `chesscom-skeleton.html` | Captured from a Chess.com game page before its data had loaded |
| `chesscom-live.html` | The finished-game capture with the end-of-game parts removed by hand. Chess.com asks visitors to sign up before showing a game in progress, so this one is not a direct capture; replace it with one when you can. |

## Development

Requirements: Node.js 22.15.1 or later, pnpm 10.11.0 or later.

```bash
pnpm install
```

```bash
pnpm dev
```

Then open `chrome://extensions`, enable Developer mode, choose **Load unpacked** and select the `dist` directory.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Build in watch mode with reload |
| `pnpm build` | Production build into `dist/` |
| `pnpm zip` | Production build and a zip in `dist-zip/` |
| `pnpm test` | Unit tests |
| `pnpm type-check` | TypeScript across the workspace |
| `pnpm lint` | ESLint across the workspace |

## License

MIT. See [LICENSE](LICENSE).
