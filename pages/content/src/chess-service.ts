// Chess.com API service
// Documentation: https://www.chess.com/news/view/published-data-api

interface ChessComProfile {
  player_id: number;
  '@id': string;
  url: string;
  username: string;
  followers: number;
  country: string;
  location?: string;
  last_online: number;
  joined: number;
  status: string;
  is_streamer: boolean;
  verified: boolean;
  league?: string;
  avatar?: string;
}

interface ChessComStats {
  chess_daily?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_rapid?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_bullet?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
  chess_blitz?: {
    last: {
      rating: number;
      date: number;
      rd: number;
    };
    best: {
      rating: number;
      date: number;
      game: string;
    };
    record: {
      win: number;
      loss: number;
      draw: number;
    };
  };
}

export interface ChessComGame {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  tcn: string;
  uuid: string;
  initial_setup: string;
  fen: string;
  time_class: string;
  rules: string;
  white: {
    rating: number;
    result: string;
    '@id': string;
    username: string;
    uuid: string;
  };
  black: {
    rating: number;
    result: string;
    '@id': string;
    username: string;
    uuid: string;
  };
}

export interface ChessComArchive {
  games: ChessComGame[];
}

export interface ChessComPlayerData {
  profile: ChessComProfile;
  stats: ChessComStats;
  recentGames?: ChessComGame[];
}

/**
 * Fetch player profile from Chess.com API
 */
export async function fetchChessComProfile(
  username: string
): Promise<ChessComProfile> {
  const url = `https://api.chess.com/pub/player/${encodeURIComponent(username)}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return await response.json();
}

/**
 * Fetch player stats from Chess.com API
 */
export async function fetchChessComStats(
  username: string
): Promise<ChessComStats> {
  const url = `https://api.chess.com/pub/player/${encodeURIComponent(username)}/stats`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  return await response.json();
}

/**
 * Fetch list of game archives for a player
 */
export async function fetchChessComArchives(
  username: string
): Promise<string[]> {
  const url = `https://api.chess.com/pub/player/${encodeURIComponent(username)}/games/archives`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  return data.archives || [];
}

/**
 * Fetch games from a specific archive URL
 */
export async function fetchChessComArchiveGames(
  archiveUrl: string
): Promise<ChessComGame[]> {
  if (new URL(archiveUrl).origin !== 'https://api.chess.com') {
    throw new Error(`Refusing to fetch non-chess.com archive URL: ${archiveUrl}`);
  }
  const response = await fetch(archiveUrl);

  if (!response.ok) {
    throw new Error(`HTTP error! status: ${response.status}`);
  }
  const data = await response.json();
  return data.games || [];
}

/**
 * Fetch the last N games for a player
 */
export async function fetchChessComRecentGames(
  username: string,
  limit: number = 100
): Promise<ChessComGame[]> {
  const archives = await fetchChessComArchives(username);

  if (archives.length === 0) {
    return [];
  }

  const games: ChessComGame[] = [];
  const sortedArchives = [...archives].reverse();

  for (const archiveUrl of sortedArchives) {
    if (games.length >= limit) {
      break;
    }

    const archiveGames = await fetchChessComArchiveGames(archiveUrl);
    games.push(...archiveGames);
  }

  return games.slice(-limit).reverse();
}

/**
 * Fetch complete player data (profile + stats + recent games)
 */
export async function fetchChessComPlayer(
  username: string,
  includeGames: boolean = true,
  gamesLimit: number = 100
): Promise<ChessComPlayerData> {
  const promises: [
    Promise<ChessComProfile>,
    Promise<ChessComStats>,
    Promise<ChessComGame[]>?,
  ] = [fetchChessComProfile(username), fetchChessComStats(username)];

  if (includeGames) {
    promises.push(fetchChessComRecentGames(username, gamesLimit));
  }

  const results = await Promise.all(promises);
  const [profile, stats, recentGames] = results;

  return { profile, stats, recentGames };
}
