import { fetchChessComGames, fetchChessComProfile } from "./chesscom";
import { fetchLichessGames, fetchLichessProfile } from "./lichess";
import { dexKey } from "./types";
import type { GameSummary, Platform, PlayerProfile, TimeClass } from "./types";

/**
 * Fetches a player's public profile and recent finished games, with a short
 * cache so one opponent costs one round of requests per game.
 */

export interface PlayerData {
  profile: PlayerProfile;
  games: GameSummary[];
  /** True when the profile loaded but the list of recent games did not. */
  gamesUnavailable?: boolean;
  at: number;
}

export const CACHE_TTL = 10 * 60_000;
const MAX_CACHED = 12;
const GAMES_LIMIT = 60;

const memory = new Map<string, PlayerData>();
const inflight = new Map<string, Promise<PlayerData>>();

const sessionArea = (): chrome.storage.StorageArea | null => {
  try {
    return chrome.storage.session ?? null;
  } catch {
    return null;
  }
};

const readCache = async (key: string): Promise<PlayerData | null> => {
  const hit = memory.get(key);
  if (hit) return hit;
  const area = sessionArea();
  if (!area) return null;
  const stored = await area.get(`cache:${key}`);
  const data = stored[`cache:${key}`] as PlayerData | undefined;
  if (data) memory.set(key, data);
  return data ?? null;
};

const writeCache = async (key: string, data: PlayerData): Promise<void> => {
  memory.set(key, data);
  if (memory.size > MAX_CACHED) {
    const oldest = [...memory.entries()].sort(
      (a, b) => a[1].at - b[1].at,
    )[0][0];
    memory.delete(oldest);
    void sessionArea()?.remove(`cache:${oldest}`);
  }
  try {
    await sessionArea()?.set({ [`cache:${key}`]: data });
  } catch {
    // Session storage is full; the in-memory copy still serves this worker.
  }
};

export const loadPlayer = async (
  platform: Platform,
  username: string,
  force = false,
): Promise<PlayerData> => {
  const key = dexKey(platform, username);
  if (!force) {
    const cached = await readCache(key);
    if (cached && Date.now() - cached.at < CACHE_TTL) return cached;
  }
  const pending = inflight.get(key);
  if (pending) return pending;

  const request = (async () => {
    const lichess = platform === "lichess";
    // The profile must load. Recent games are a bonus: without them the card still shows rating and account age.
    const [profile, games] = await Promise.allSettled([
      lichess ? fetchLichessProfile(username) : fetchChessComProfile(username),
      lichess
        ? fetchLichessGames(username, GAMES_LIMIT)
        : fetchChessComGames(username, GAMES_LIMIT),
    ]);
    if (profile.status === "rejected") throw profile.reason;
    const gamesFailed = games.status === "rejected";
    const data: PlayerData = {
      profile: profile.value,
      games: gamesFailed ? [] : games.value,
      gamesUnavailable: gamesFailed,
      // A failed games request is retried soon rather than cached for the full ten minutes.
      at: gamesFailed ? Date.now() - CACHE_TTL + 60_000 : Date.now(),
    };
    await writeCache(key, data);
    return data;
  })();
  inflight.set(key, request);
  try {
    return await request;
  } finally {
    inflight.delete(key);
  }
};

/** The user's own recent games, used to fill in results in the Dex. Not cached. */
export const loadMyGames = (
  platform: Platform,
  username: string,
  withPgn = false,
): Promise<GameSummary[]> =>
  platform === "lichess"
    ? fetchLichessGames(username, 40, withPgn)
    : fetchChessComGames(username, 40, withPgn);

/**
 * Works out which time control is being played. The page says so directly on
 * Lichess; on Chess.com the rating printed beside the opponent's name is
 * matched against their ratings.
 */
export const resolveTimeClass = (
  profile: PlayerProfile,
  fromPage: TimeClass | null | undefined,
  shownRating: number | null | undefined,
): TimeClass | null => {
  if (fromPage) return fromPage;
  if (!shownRating) return null;
  let best: TimeClass | null = null;
  let bestGap = 40;
  for (const [timeClass, rating] of Object.entries(profile.ratings) as Array<
    [TimeClass, { current: number }]
  >) {
    const gap = Math.abs(rating.current - shownRating);
    if (gap < bestGap) {
      best = timeClass;
      bestGap = gap;
    }
  }
  return best;
};
