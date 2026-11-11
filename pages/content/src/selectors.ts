import type { Color, Platform, TimeClass } from "../../../services/types";

/**
 * Every assumption ChessDex makes about the markup of Chess.com and Lichess
 * lives in this file. When a site changes its page, this is the only place to
 * fix, and tests/selectors.test.ts checks it against saved page snapshots.
 */

interface SiteAdapter {
  platform: Platform;
  /** True for URLs where a human-vs-human game is shown. */
  isGamePage(pathname: string): boolean;
  /** True for URLs that name one specific game (not a lobby or matchmaking page). */
  isConcreteGame(pathname: string): boolean;
  gameId(pathname: string): string | null;
  /** Container of the opponent's name; the pill is placed inside its right edge. */
  playerBar(root: ParentNode): Element | null;
  /** Element the pill must stay to the left of (the opponent's clock). */
  pillLimit(root: ParentNode): Element | null;
  /** Element the card is placed under when there is room on screen. */
  cardAnchor(root: ParentNode): Element | null;
  /** Element the card may briefly sit on top of when there is no free space (never the board). */
  overlayAnchor(root: ParentNode): Element | null;
  /** Small set of elements whose changes mean "look at the page again". */
  watched(root: ParentNode): Element[];
  opponent(root: ParentNode): string | null;
  bottomPlayer(root: ParentNode): string | null;
  /** True when the page shows that nobody is logged in, so the game on screen cannot be the user's own. */
  isLoggedOut(root: ParentNode): boolean;
  /** True when the page itself says who is logged in (so a missing name means "logged out"). */
  statesLoggedInUser: boolean;
  /** Logged-in user if the page states it, otherwise null. */
  loggedInUser(root: ParentNode): string | null;
  timeClass(root: ParentNode, pathname: string): TimeClass | null;
  /** Rating printed next to the opponent's name. */
  shownRating(root: ParentNode): number | null;
  myColor(root: ParentNode): Color | null;
  isGameOver(root: ParentNode): boolean;
}

const text = (element: Element | null | undefined): string =>
  element?.textContent?.trim() ?? "";

const first = (root: ParentNode, selectors: string[]): Element | null => {
  for (const selector of selectors) {
    const found = root.querySelector(selector);
    if (found) return found;
  }
  return null;
};

/* --------------------------------------------------------------- Chess.com */

const CC_TOP = "#board-layout-player-top";
const CC_BOTTOM = "#board-layout-player-bottom";
const CC_USERNAME = [
  '[data-test-element="user-tagline-username"]',
  ".cc-user-username-component",
  ".user-username-component",
  ".user-tagline-username",
];
/** Names Chess.com shows before a game has loaded or an opponent is found. */
const CC_PLACEHOLDERS = new Set([
  "",
  "opponent",
  "player",
  "white",
  "black",
  "searching...",
  "searching…",
]);
const CC_GAME_OVER = [
  ".player-game-over-component",
  ".game-over-modal-content",
  ".game-over-header-component",
  ".game-over-message-component",
  ".game-over-review-button-component",
  ".modal-game-over-component",
  ".game-review-buttons-component",
  '[data-cy="game-over-modal-content"]',
  ".game-result",
];
/** Where the rating beside a name has lived across Chess.com redesigns. */
const CC_RATING = [
  '[data-user-block-part="rating"]',
  '[data-cy="user-tagline-rating"]',
  '[data-test-element="user-tagline-rating"]',
  ".user-tagline-rating",
  '[class*="cc-user-rating"]',
  // Shown in place of the rating once the game is over.
  ".rating-score-rating",
];
/** Class on the clock of the side to move; the older /live#g= pages use the camel-case form. */
const CC_RUNNING_CLOCK = ".clock-player-turn, .clock-playerTurn";
const CC_GAME_URL = /^\/game\/(?:(live|daily)\/)?(\d+)/;
const CC_LOBBY_URL = /^\/(play\/online|live)(\/|$)/;

const ccName = (root: ParentNode, bar: string): string | null => {
  const container = root.querySelector(bar);
  if (!container) return null;
  const name = text(first(container, CC_USERNAME));
  return CC_PLACEHOLDERS.has(name.toLowerCase()) ? null : name;
};

const chessCom: SiteAdapter = {
  platform: "chesscom",
  isGamePage: (pathname) =>
    CC_GAME_URL.test(pathname) || CC_LOBBY_URL.test(pathname),
  isConcreteGame: (pathname) => CC_GAME_URL.test(pathname),
  gameId: (pathname) => pathname.match(CC_GAME_URL)?.[2] ?? null,
  playerBar: (root) => root.querySelector(CC_TOP),
  pillLimit: (root) => root.querySelector(`${CC_TOP} .clock-component`),
  cardAnchor: (root) => root.querySelector(CC_BOTTOM),
  overlayAnchor: (root) => root.querySelector("#board-layout-sidebar"),
  watched: (root) =>
    [root.querySelector(CC_TOP), root.querySelector(CC_BOTTOM)].filter(
      (el): el is Element => !!el,
    ),
  opponent: (root) => ccName(root, CC_TOP),
  bottomPlayer: (root) => ccName(root, CC_BOTTOM),
  // Chess.com game pages do not state the logged-in user in the markup.
  statesLoggedInUser: false,
  loggedInUser: () => null,
  isLoggedOut: (root) =>
    !!root.querySelector('a[href*="/login_and_go"], a.login[href*="/login"]'),
  timeClass: (root, pathname) => {
    if (pathname.startsWith("/game/daily/")) return "daily";
    // Once the game has loaded, the opponent's name block says which rating it is showing.
    if (!ccName(root, CC_TOP)) return null;
    const type =
      root
        .querySelector(`${CC_TOP} [rating-type]`)
        ?.getAttribute("rating-type") ?? "";
    return (
      (["bullet", "blitz", "rapid", "daily"] as const).find(
        (timeClass) => timeClass === type,
      ) ?? null
    );
  },
  shownRating: (root) => {
    const bar = root.querySelector(CC_TOP);
    if (!bar) return null;
    const direct = text(first(bar, CC_RATING)).match(/\d{3,4}/);
    if (direct) return Number(direct[0]);
    const inTagline = text(bar.querySelector(".player-tagline") ?? bar).match(
      /\((\d{3,4})\)/,
    );
    return inTagline ? Number(inTagline[1]) : null;
  },
  myColor: (root) => {
    const clock = root.querySelector(`${CC_BOTTOM} .clock-component`);
    if (clock?.classList.contains("clock-white")) return "white";
    if (clock?.classList.contains("clock-black")) return "black";
    return null;
  },
  isGameOver: (root) => {
    if (first(root, CC_GAME_OVER)) return true;
    // While a game runs, exactly one clock is marked as the side to move.
    const clocks = root.querySelectorAll(".clock-component");
    return (
      clocks.length >= 2 &&
      !root.querySelector(CC_RUNNING_CLOCK) &&
      !!ccName(root, CC_TOP)
    );
  },
};

/* ----------------------------------------------------------------- Lichess */

const LI_GAME_URL =
  /^\/([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/(?:white|black))?\/?$/;
const LI_TV_URL = /^\/tv(\/|$)/;
const LI_RESERVED = new Set([
  "training",
  "analysis",
  "learning",
  "practice",
  "features",
  "timeline",
  "settings",
  "streamer",
  "insights",
]);
const LI_SPEEDS: Array<[RegExp, TimeClass]> = [
  [/ultrabullet|bullet/i, "bullet"],
  [/blitz/i, "blitz"],
  [/rapid/i, "rapid"],
  [/classical/i, "classical"],
  [/correspondence/i, "daily"],
];

const liName = (root: ParentNode, bar: string): string | null => {
  const link =
    root.querySelector(`${bar} a.user-link`) ??
    root.querySelector(`${bar} a[href^="/@/"]`);
  const fromHref = link
    ?.getAttribute("href")
    ?.match(/\/@\/([A-Za-z0-9_-]+)/)?.[1];
  return fromHref ?? null;
};

const lichess: SiteAdapter = {
  platform: "lichess",
  isGamePage: (pathname) => {
    if (LI_TV_URL.test(pathname)) return true;
    const match = pathname.match(LI_GAME_URL);
    return !!match && !LI_RESERVED.has(match[1].toLowerCase());
  },
  isConcreteGame: (pathname) => {
    const match = pathname.match(LI_GAME_URL);
    return !!match && !LI_RESERVED.has(match[1].toLowerCase());
  },
  gameId: (pathname) => {
    const match = pathname.match(LI_GAME_URL);
    return match && !LI_RESERVED.has(match[1].toLowerCase()) ? match[1] : null;
  },
  playerBar: (root) => root.querySelector(".ruser-top"),
  // Keep the pill clear of the rating printed at the right end of the name row.
  pillLimit: (root) => root.querySelector(".ruser-top rating"),
  cardAnchor: (root) =>
    root.querySelector(".round__app__board") ??
    root.querySelector(".main-board"),
  overlayAnchor: (root) => root.querySelector(".rmoves"),
  watched: (root) =>
    [root.querySelector(".ruser-top"), root.querySelector(".rcontrols")].filter(
      (el): el is Element => !!el,
    ),
  opponent: (root) => liName(root, ".ruser-top"),
  bottomPlayer: (root) => liName(root, ".ruser-bottom"),
  statesLoggedInUser: true,
  isLoggedOut: (root) =>
    !((root as Document).body ?? root.querySelector("body"))?.getAttribute(
      "data-user",
    ),
  loggedInUser: (root) => {
    const body = (root as Document).body ?? root.querySelector("body");
    return (
      body?.getAttribute("data-user") ||
      text(root.querySelector("#user_tag")) ||
      null
    );
  },
  timeClass: (root) => {
    const setup = text(root.querySelector(".game__meta .setup"));
    for (const [pattern, timeClass] of LI_SPEEDS)
      if (pattern.test(setup)) return timeClass;
    return null;
  },
  shownRating: (root) => {
    const rating = parseInt(text(root.querySelector(".ruser-top rating")), 10);
    return Number.isFinite(rating) ? rating : null;
  },
  myColor: (root) => {
    const board = root.querySelector(".cg-wrap");
    if (board?.classList.contains("orientation-white")) return "white";
    if (board?.classList.contains("orientation-black")) return "black";
    return null;
  },
  isGameOver: (root) =>
    !!root.querySelector(".result-wrap, .rcontrols .follow-up"),
};

export { chessCom, lichess };
export type { SiteAdapter };
