# Chrome Web Store listing for 1.0.0

Copy for the store dashboard. The short description is already in the manifest (`packages/i18n/locales/en/messages.json`).

## Name

ChessDex: Opponent Scout for Chess.com & Lichess

(The manifest name is still "ChessDex". Change `extensionName` in the locale files if you want the longer name in the store.)

## Short description (132 characters maximum)

See who you're playing on Chess.com and Lichess: rating, form, account age and openings, plus a Dex of every opponent you face.

## Category

Fun, or Productivity > Tools. Same as the current listing unless you want to move it.

## Detailed description

Know who you are playing in two seconds.

ChessDex puts a small card next to the board on Chess.com and Lichess. One line tells you what matters about your opponent right now, and a few facts back it up.

ON THE GAME PAGE
• A verdict line, such as "On a 4-game losing streak · often loses on time"
• Rating and peak for the time control you are actually playing
• Their last ten results
• Account age
• How their losses end: on time, by resignation, by checkmate
• Their usual opening against your colour
• Plain account signals: new account, fast rating climb, unusually high win rate
• Your own record against them, and a "seen before" marker when you meet again

YOUR DEX
Every opponent you face is saved to your Dex, numbered in the order you met them. Keep your head-to-head record, add notes and tags ("plays the London", "rematch"), and see them again the next time you are paired.

THE FULL REPORT
Open the side panel for all ratings, results by colour, top openings for both colours, and player-type badges such as Flagger, Grinder or Specialist. Each badge states the statistic behind it, and none is shown without at least ten games.

AFTER THE GAME
ChessDex reviews your own finished game: where it turned, your key mistakes, and a link to the full analysis on Lichess.

FAIR PLAY
• The chess engine only ever looks at finished games. ChessDex never analyses a position from a game in progress.
• Everything shown during a game comes from public profiles and past games.
• Prefer to see nothing while you play? Turn on "Hide during the game, show after".
• ChessDex does not score or label anyone as a cheater.

PRIVATE AND LIGHT
• No account, no server, no tracking. Your Dex, notes and settings stay in your browser.
• Runs only on Chess.com and Lichess, using their official public data.
• The script added to the page is about 14 KB and does nothing outside game pages.

## What's new in 1.0.0

• Opponent stats now appear on the game page itself; no need to open the popup.
• New side panel with the full scouting report.
• The Dex: every opponent saved with your record, notes and tags.
• Rating now follows the time control being played.
• Lichess has the same features as Chess.com.
• Much lighter on the page, and the extension now asks for access to Chess.com and Lichess only.
• Calmer look, larger text, light and dark themes.

## Permission justifications (for the review form)

- storage: saves the user's settings and their Dex (opponents, notes, tags) locally.
- sidePanel: shows the full scouting report beside the game.
- Host access to www.chess.com and lichess.org: reads the two usernames shown on the game page and draws the card there.
- Host access to api.chess.com: requests public player profiles and finished games from Chess.com's Published Data API.
- Remote code: none. Stockfish is bundled as WebAssembly and runs locally on finished games.

## Data use disclosure

ChessDex does not collect or transmit user data. Usernames visible on the open game page are sent only to the public APIs of Chess.com and Lichess to fetch public profiles.

## Screenshots (1280×800)

In `docs/store/`. All player names and statistics in them are made-up example data.

1. `card-lichess.png`: the card and pill on a real Lichess board. Lead with this one.
2. `dex.png`: the Dex collection.
3. `report.png`: the full scouting report.
4. `welcome.png`: the welcome screen with the sample card.
5. `settings.png`: settings.

Still needed, taken by hand in a real game: the card on a Chess.com board. Chess.com blocks automated browsers, so it could not be generated.
