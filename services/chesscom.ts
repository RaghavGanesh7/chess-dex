import { getOpeningFromEco, openingFromChessComUrl } from "./openings";
import { countPlies, pgnHeader } from "./pgnLite";
import type {
  EndReason,
  GameSummary,
  Outcome,
  PlayerProfile,
  RatingInfo,
  TimeClass,
} from "./types";

/**
 * Chess.com Published Data API (read-only, public).
 * https://www.chess.com/news/view/published-data-api
 */
const API = "https://api.chess.com/pub";

interface RawSide {
  rating?: number;
  result: string;
  username: string;
}

export interface RawChessComGame {
  url: string;
  pgn?: string;
  end_time: number;
  rated?: boolean;
  time_class: string;
  rules: string;
  eco?: string;
  white: RawSide;
  black: RawSide;
}

interface RawRating {
  last?: { rating: number; rd?: number };
  best?: { rating: number };
  record?: { win: number; loss: number; draw: number };
}

export class PlayerNotFoundError extends Error {
  constructor(username: string) {
    super(`No player called "${username}" was found.`);
    this.name = "PlayerNotFoundError";
  }
}

const getJson = async <T>(url: string, username: string): Promise<T> => {
  const response = await fetch(url);
  if (response.status === 404) throw new PlayerNotFoundError(username);
  if (response.status === 429)
    throw new Error(
      "Chess.com is rate-limiting requests. Try again in a minute.",
    );
  if (!response.ok)
    throw new Error(`Chess.com returned an error (${response.status}).`);
  return (await response.json()) as T;
};

const DRAW_CODES = new Set([
  "agreed",
  "repetition",
  "stalemate",
  "insufficient",
  "50move",
  "timevsinsufficient",
]);

const toEndReason = (loserCode: string): EndReason => {
  switch (loserCode) {
    case "checkmated":
      return "checkmate";
    case "resigned":
      return "resign";
    case "timeout":
      return "timeout";
    case "abandoned":
      return "abandon";
    default:
      return "other";
  }
};

const TIME_CLASSES: TimeClass[] = ["bullet", "blitz", "rapid", "daily"];

export const normalizeChessComGame = (
  raw: RawChessComGame,
  username: string,
  keepPgn = false,
): GameSummary | null => {
  if (raw.rules !== "chess") return null;
  if (!TIME_CLASSES.includes(raw.time_class as TimeClass)) return null;
  const me = username.trim().toLowerCase();
  const isWhite = raw.white.username.toLowerCase() === me;
  if (!isWhite && raw.black.username.toLowerCase() !== me) return null;
  const mine = isWhite ? raw.white : raw.black;
  const theirs = isWhite ? raw.black : raw.white;

  let result: Outcome;
  let endReason: EndReason;
  if (mine.result === "win") {
    result = "win";
    endReason = toEndReason(theirs.result);
  } else if (DRAW_CODES.has(mine.result)) {
    result = "draw";
    endReason = "draw";
  } else {
    result = "loss";
    endReason = toEndReason(mine.result);
  }

  const pgn = raw.pgn ?? "";
  // The archive's `eco` field is the opening URL; the three-letter code is only in the PGN.
  const ecoCode = pgnHeader(pgn, "ECO");
  const fromUrl = openingFromChessComUrl(raw.eco ?? pgnHeader(pgn, "ECOUrl"));
  const fallbackName = getOpeningFromEco(ecoCode);
  const opening = fromUrl
    ? { name: fromUrl.name, url: fromUrl.url, eco: ecoCode }
    : fallbackName
      ? { name: fallbackName, eco: ecoCode }
      : null;

  return {
    id: raw.url.split("/").pop() ?? raw.url,
    url: raw.url,
    platform: "chesscom",
    endTime: raw.end_time * 1000,
    timeClass: raw.time_class as TimeClass,
    rated: raw.rated ?? true,
    color: isWhite ? "white" : "black",
    opponent: theirs.username,
    playerRating: mine.rating ?? null,
    opponentRating: theirs.rating ?? null,
    result,
    endReason,
    plies: countPlies(pgn),
    opening,
    pgn: keepPgn ? pgn : undefined,
  };
};

const countryCode = (countryUrl?: string): string | undefined => {
  const code = countryUrl?.split("/").pop();
  return code && /^[A-Z]{2}$/.test(code) ? code : undefined;
};

export const fetchChessComProfile = async (
  username: string,
): Promise<PlayerProfile> => {
  const name = encodeURIComponent(username.trim().toLowerCase());
  const [profile, stats] = await Promise.all([
    getJson<{
      username: string;
      url: string;
      avatar?: string;
      title?: string;
      country?: string;
      joined?: number;
      last_online?: number;
      status?: string;
    }>(`${API}/player/${name}`, username),
    getJson<Record<string, RawRating>>(`${API}/player/${name}/stats`, username),
  ]);

  const ratings: PlayerProfile["ratings"] = {};
  for (const timeClass of TIME_CLASSES) {
    const raw = stats[`chess_${timeClass}`];
    if (!raw?.last?.rating) continue;
    const record = raw.record;
    const info: RatingInfo = {
      current: raw.last.rating,
      best: raw.best?.rating,
      games: record ? record.win + record.loss + record.draw : undefined,
      provisional: (raw.last.rd ?? 0) > 110,
    };
    ratings[timeClass] = info;
  }

  return {
    platform: "chesscom",
    username: profile.username ?? username,
    url: profile.url ?? `https://www.chess.com/member/${name}`,
    avatar: profile.avatar,
    title: profile.title,
    country: countryCode(profile.country),
    joinedAt: profile.joined ? profile.joined * 1000 : undefined,
    lastOnlineAt: profile.last_online ? profile.last_online * 1000 : undefined,
    flaggedByPlatform: profile.status?.startsWith("closed:fair_play") ?? false,
    ratings,
  };
};

/**
 * Most recent finished games, newest first. Monthly archives are read newest
 * first and only as many as needed (at most three) to reach `limit`.
 */
export const fetchChessComGames = async (
  username: string,
  limit = 60,
  keepPgn = false,
): Promise<GameSummary[]> => {
  const name = encodeURIComponent(username.trim().toLowerCase());
  const { archives = [] } = await getJson<{ archives?: string[] }>(
    `${API}/player/${name}/games/archives`,
    username,
  );
  const games: GameSummary[] = [];
  for (const archiveUrl of [...archives].reverse().slice(0, 3)) {
    const { games: raw = [] } = await getJson<{ games?: RawChessComGame[] }>(
      archiveUrl,
      username,
    );
    for (let i = raw.length - 1; i >= 0; i--) {
      const game = normalizeChessComGame(
        raw[i],
        username,
        keepPgn && games.length < 5,
      );
      if (game) games.push(game);
    }
    if (games.length >= limit) break;
  }
  games.sort((a, b) => b.endTime - a.endTime);
  return games.slice(0, limit);
};
