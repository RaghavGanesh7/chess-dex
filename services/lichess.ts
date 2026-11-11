import { getOpeningFromEco, openingFromLichessName } from "./openings";
import { pgnFromSanMoves } from "./pgnLite";
import { PlayerNotFoundError } from "./chesscom";
import type {
  EndReason,
  GameSummary,
  Outcome,
  PlayerProfile,
  TimeClass,
} from "./types";

/** Lichess public API (read-only, no token). https://lichess.org/api */
const API = "https://lichess.org/api";

export interface RawLichessGame {
  id: string;
  rated?: boolean;
  variant?: string;
  speed?: string;
  createdAt?: number;
  lastMoveAt?: number;
  status?: string;
  winner?: "white" | "black";
  players?: {
    white?: { user?: { name?: string }; rating?: number };
    black?: { user?: { name?: string }; rating?: number };
  };
  opening?: { eco?: string; name?: string };
  moves?: string;
}

const SPEEDS: Record<string, TimeClass> = {
  ultraBullet: "bullet",
  bullet: "bullet",
  blitz: "blitz",
  rapid: "rapid",
  classical: "classical",
  correspondence: "daily",
};

export const lichessTimeClass = (
  speed: string | undefined,
): TimeClass | null => (speed ? (SPEEDS[speed] ?? null) : null);

const FINISHED = new Set([
  "mate",
  "resign",
  "stalemate",
  "timeout",
  "draw",
  "outoftime",
  "cheat",
  "variantEnd",
]);

const toEndReason = (status: string): EndReason => {
  switch (status) {
    case "mate":
      return "checkmate";
    case "resign":
      return "resign";
    case "outoftime":
      return "timeout";
    case "timeout":
      return "abandon";
    default:
      return "other";
  }
};

export const normalizeLichessGame = (
  raw: RawLichessGame,
  username: string,
  keepPgn = false,
): GameSummary | null => {
  if (raw.variant && raw.variant !== "standard") return null;
  if (!raw.status || !FINISHED.has(raw.status)) return null;
  const timeClass = lichessTimeClass(raw.speed);
  if (!timeClass) return null;
  const me = username.trim().toLowerCase();
  const white = raw.players?.white;
  const black = raw.players?.black;
  const isWhite = white?.user?.name?.toLowerCase() === me;
  if (!isWhite && black?.user?.name?.toLowerCase() !== me) return null;
  const mine = isWhite ? white : black;
  const theirs = isWhite ? black : white;
  const color = isWhite ? "white" : "black";

  let result: Outcome;
  let endReason: EndReason;
  if (!raw.winner) {
    result = "draw";
    endReason = "draw";
  } else {
    result = raw.winner === color ? "win" : "loss";
    endReason = toEndReason(raw.status);
  }

  const family = openingFromLichessName(raw.opening?.name);
  const fallback = getOpeningFromEco(raw.opening?.eco);
  const opening = family
    ? { ...family, eco: raw.opening?.eco }
    : fallback
      ? { name: fallback, eco: raw.opening?.eco }
      : null;
  const moves = raw.moves ?? "";
  const whiteName = white?.user?.name ?? "Anonymous";
  const blackName = black?.user?.name ?? "Anonymous";

  return {
    id: raw.id,
    url: `https://lichess.org/${raw.id}`,
    platform: "lichess",
    endTime: raw.lastMoveAt ?? raw.createdAt ?? Date.now(),
    timeClass,
    rated: raw.rated ?? false,
    color,
    opponent: theirs?.user?.name ?? "Anonymous",
    playerRating: mine?.rating ?? null,
    opponentRating: theirs?.rating ?? null,
    result,
    endReason,
    plies: moves ? moves.trim().split(/\s+/).length : 0,
    opening,
    pgn: keepPgn
      ? pgnFromSanMoves(moves, {
          White: whiteName,
          Black: blackName,
          Result:
            raw.winner === "white"
              ? "1-0"
              : raw.winner === "black"
                ? "0-1"
                : "1/2-1/2",
        })
      : undefined,
  };
};

interface RawLichessUser {
  id: string;
  username: string;
  title?: string;
  createdAt?: number;
  seenAt?: number;
  disabled?: boolean;
  tosViolation?: boolean;
  profile?: { flag?: string };
  perfs?: Record<string, { rating?: number; games?: number; prov?: boolean }>;
}

export const fetchLichessProfile = async (
  username: string,
): Promise<PlayerProfile> => {
  const response = await fetch(
    `${API}/user/${encodeURIComponent(username.trim())}`,
  );
  if (response.status === 404) throw new PlayerNotFoundError(username);
  if (response.status === 429)
    throw new Error(
      "Lichess is rate-limiting requests. Try again in a minute.",
    );
  if (!response.ok)
    throw new Error(`Lichess returned an error (${response.status}).`);
  const user = (await response.json()) as RawLichessUser;
  if (user.disabled) throw new PlayerNotFoundError(username);

  const ratings: PlayerProfile["ratings"] = {};
  const perfs = user.perfs ?? {};
  for (const [perf, timeClass] of [
    ["bullet", "bullet"],
    ["blitz", "blitz"],
    ["rapid", "rapid"],
    ["classical", "classical"],
    ["correspondence", "daily"],
  ] as Array<[string, TimeClass]>) {
    const raw = perfs[perf];
    if (!raw?.rating || !raw.games) continue;
    ratings[timeClass] = {
      current: raw.rating,
      games: raw.games,
      provisional: raw.prov ?? false,
    };
  }

  const flag = user.profile?.flag;
  return {
    platform: "lichess",
    username: user.username,
    url: `https://lichess.org/@/${user.username}`,
    title: user.title,
    country: flag && /^[A-Z]{2}$/.test(flag) ? flag : undefined,
    joinedAt: user.createdAt,
    lastOnlineAt: user.seenAt,
    flaggedByPlatform: user.tosViolation ?? false,
    ratings,
  };
};

/** Most recent finished games, newest first. Games in progress are never requested. */
export const fetchLichessGames = async (
  username: string,
  limit = 60,
  keepPgn = false,
): Promise<GameSummary[]> => {
  const url = `${API}/games/user/${encodeURIComponent(username.trim())}?max=${limit}&opening=true&finished=true&ongoing=false&moves=true`;
  const response = await fetch(url, {
    headers: { Accept: "application/x-ndjson" },
  });
  if (response.status === 404) throw new PlayerNotFoundError(username);
  if (response.status === 429)
    throw new Error(
      "Lichess is rate-limiting requests. Try again in a minute.",
    );
  if (!response.ok)
    throw new Error(`Lichess returned an error (${response.status}).`);
  const text = await response.text();
  const games: GameSummary[] = [];
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const game = normalizeLichessGame(
        JSON.parse(line) as RawLichessGame,
        username,
        keepPgn && games.length < 5,
      );
      if (game) games.push(game);
    } catch {
      // A malformed line is skipped; the rest of the export is still usable.
    }
  }
  games.sort((a, b) => b.endTime - a.endTime);
  return games;
};
