/**
 * Shared types for ChessDex. Everything the background worker, the in-page card
 * and the extension pages exchange is described here.
 */

export type Platform = "chesscom" | "lichess";
export type Color = "white" | "black";
export type TimeClass = "bullet" | "blitz" | "rapid" | "daily" | "classical";
export type Outcome = "win" | "loss" | "draw";
/** How a game ended, from the point of view of whoever lost (or 'draw'). */
export type EndReason =
  | "checkmate"
  | "resign"
  | "timeout"
  | "abandon"
  | "draw"
  | "other";
export type Tone = "good" | "bad" | "warn" | "neutral";

export interface OpeningRef {
  /** Family name, e.g. "Sicilian Defense". */
  name: string;
  eco?: string;
  /** Link to theory on the game's own platform. */
  url?: string;
}

/** One finished game, normalised across platforms, seen from one player's side. */
export interface GameSummary {
  id: string;
  url: string;
  platform: Platform;
  /** Epoch milliseconds. */
  endTime: number;
  timeClass: TimeClass;
  rated: boolean;
  color: Color;
  opponent: string;
  playerRating: number | null;
  opponentRating: number | null;
  result: Outcome;
  endReason: EndReason;
  plies: number;
  opening: OpeningRef | null;
  /** Kept only where a later engine review needs it. */
  pgn?: string;
}

export interface RatingInfo {
  current: number;
  best?: number;
  games?: number;
  provisional?: boolean;
}

export interface PlayerProfile {
  platform: Platform;
  username: string;
  url: string;
  avatar?: string;
  title?: string;
  /** ISO 3166 alpha-2 country code. */
  country?: string;
  /** Epoch milliseconds. */
  joinedAt?: number;
  lastOnlineAt?: number;
  /** True when the platform itself has closed or flagged the account. */
  flaggedByPlatform?: boolean;
  ratings: Partial<Record<TimeClass, RatingInfo>>;
}

export interface OpeningStat extends OpeningRef {
  games: number;
  wins: number;
  winRate: number;
  /** Share of the player's games with that colour, 0-100. */
  share: number;
}

export interface EndingBreakdown {
  checkmate: number;
  resign: number;
  timeout: number;
  abandon: number;
  other: number;
}

export interface Signal {
  id:
    | "new-account"
    | "rating-jump"
    | "high-winrate"
    | "below-peak"
    | "few-games"
    | "platform-flag";
  label: string;
  detail: string;
}

export interface TypeBadge {
  id: string;
  label: string;
  /** Plain statement of the stat that earned the badge. */
  basis: string;
}

export interface ScoutReport {
  profile: PlayerProfile;
  /** Time control the report is centred on. */
  timeClass: TimeClass;
  /** How timeClass was chosen. */
  timeClassSource: "page" | "recent-games";
  rating: RatingInfo | null;
  /** Games behind the numbers below (same time class, most recent first). */
  sampleSize: number;
  /** True when too few games existed in that time control and all games were used. */
  sampleMixed: boolean;
  totalFetched: number;
  /** True when the platform did not return the player's recent games. */
  gamesUnavailable: boolean;
  form: Outcome[];
  streak: { type: Outcome; count: number } | null;
  record: { win: number; loss: number; draw: number };
  winRate: number;
  byColor: Record<Color, { games: number; winRate: number }>;
  wins: EndingBreakdown;
  losses: EndingBreakdown;
  avgMoves: number;
  openings: Record<Color, OpeningStat[]>;
  /** Rating change across the sample window, in points. */
  ratingChange: { points: number; days: number } | null;
  /** Games finished in the last three hours. */
  sessionGames: number;
  signals: Signal[];
  badges: TypeBadge[];
  verdict: string;
  /** Head-to-head found inside the fetched games (not the saved Dex). */
  recentVsMe: { win: number; loss: number; draw: number } | null;
  fetchedAt: number;
}

/* ---------------------------------------------------------------- card -- */

export interface CardChip {
  id: ChipId;
  label: string;
  value: string;
  tone?: Tone;
  title?: string;
  href?: string;
  /** Rendered as coloured dots instead of text (recent form). */
  dots?: Outcome[];
}

export type ChipId =
  | "rating"
  | "form"
  | "age"
  | "endings"
  | "opening"
  | "signals"
  | "h2h";

export interface CardView {
  key: string;
  username: string;
  platform: Platform;
  verdict: string;
  chips: CardChip[];
  /** Short text for the collapsed pill. */
  pill: string;
  pillDots: Outcome[];
  seenBefore: {
    entryNo: number;
    times: number;
    h2h: string;
    tags: string[];
    note: string;
  } | null;
  entryNo: number | null;
  sampleNote: string;
}

/* ------------------------------------------------------------ settings -- */

export type CardPosition =
  | "auto"
  | "top-right"
  | "bottom-right"
  | "bottom-left"
  | "custom";
export type ThemeChoice = "auto" | "light" | "dark";

export interface Settings {
  enabled: boolean;
  cardPosition: CardPosition;
  customPosition: { x: number; y: number } | null;
  collapsedByDefault: boolean;
  /** Hide the card while a game is in progress; show it once the game ends. */
  hideDuringGame: boolean;
  chips: Record<ChipId, boolean>;
  theme: ThemeChoice;
  autoReview: boolean;
  recordDex: boolean;
  welcomed: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  enabled: true,
  cardPosition: "auto",
  customPosition: null,
  collapsedByDefault: false,
  hideDuringGame: false,
  chips: {
    rating: true,
    form: true,
    age: true,
    endings: true,
    opening: true,
    signals: true,
    h2h: true,
  },
  theme: "auto",
  autoReview: true,
  recordDex: true,
  welcomed: false,
};

/* ----------------------------------------------------------------- dex -- */

export interface Encounter {
  gameId: string;
  url?: string;
  /** Epoch milliseconds when the game was first seen. */
  at: number;
  timeClass?: TimeClass;
  myColor?: Color;
  /** Result from the user's side; undefined until the game is finished and matched. */
  result?: Outcome;
  opponentRating?: number | null;
}

export interface DexEntry {
  /** `${platform}:${lowercased username}` */
  key: string;
  platform: Platform;
  username: string;
  entryNo: number;
  firstSeen: number;
  lastSeen: number;
  encounters: Encounter[];
  h2h: { win: number; loss: number; draw: number };
  note: string;
  tags: string[];
  snapshot: {
    avatar?: string;
    title?: string;
    country?: string;
    rating?: number;
    timeClass?: TimeClass;
    badges: TypeBadge[];
    joinedAt?: number;
  };
}

/* ------------------------------------------------------------ messages -- */

export interface ScoutRequest {
  type: "scout";
  platform: Platform;
  username: string;
  me?: string | null;
  gameId?: string | null;
  timeClass?: TimeClass | null;
  /** Rating printed next to the opponent's name; identifies the time control when the page does not say. */
  shownRating?: number | null;
  myColor?: Color | null;
  /** True while the game on the page is still being played. */
  inProgress?: boolean;
  /** True when the user is only watching the game or looked the player up by hand. */
  spectating?: boolean;
  force?: boolean;
}

export type RuntimeMessage =
  | ScoutRequest
  | { type: "gameOver"; platform: Platform; gameId: string | null }
  | { type: "openPanel" }
  | { type: "reconcile" }
  | { type: "getMe" };

export type ScoutResponse =
  | { ok: true; card: CardView }
  | { ok: false; error: string };

/** Sent from the background worker to a content script. */
export type TabMessage = { type: "urlChanged" } | { type: "toggleCard" };

export interface CurrentScout {
  request: ScoutRequest;
  report: ScoutReport | null;
  error?: string;
  at: number;
}

export const dexKey = (platform: Platform, username: string): string =>
  `${platform}:${username.trim().toLowerCase()}`;
