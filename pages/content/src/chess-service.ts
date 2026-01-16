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
  const url = `https://api.chess.com/pub/player/${username}`;
  console.log('[ChessDex] 🔍 Fetching profile from:', url);
  try {
    const response = await fetch(url);
    console.log('[ChessDex] 📥 Profile response status:', response.status);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[ChessDex] ❌ Failed to fetch player profile:', error);
    throw error;
  }
}

/**
 * Fetch player stats from Chess.com API
 */
export async function fetchChessComStats(
  username: string
): Promise<ChessComStats> {
  const url = `https://api.chess.com/pub/player/${username}/stats`;
  console.log('[ChessDex] 🔍 Fetching stats from:', url);
  try {
    const response = await fetch(url);
    console.log('[ChessDex] 📥 Stats response status:', response.status);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[ChessDex] ❌ Failed to fetch player stats:', error);
    throw error;
  }
}

/**
 * Fetch list of game archives for a player
 */
export async function fetchChessComArchives(
  username: string
): Promise<string[]> {
  const url = `https://api.chess.com/pub/player/${username}/games/archives`;
  console.log('[ChessDex] 🔍 Fetching archives from:', url);
  try {
    const response = await fetch(url);
    console.log('[ChessDex] 📥 Archives response status:', response.status);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    console.log('[ChessDex] 📦 Archives count:', data.archives?.length || 0);
    return data.archives || [];
  } catch (error) {
    console.error('[ChessDex] ❌ Failed to fetch game archives:', error);
    throw error;
  }
}

/**
 * Fetch games from a specific archive URL
 */
export async function fetchChessComArchiveGames(
  archiveUrl: string
): Promise<ChessComGame[]> {
  console.log('[ChessDex] 🔍 Fetching archive games from:', archiveUrl);
  try {
    const response = await fetch(archiveUrl);
    console.log('[ChessDex] 📥 Archive games response status:', response.status);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    console.log('[ChessDex] 🎮 Games in archive:', data.games?.length || 0);
    return data.games || [];
  } catch (error) {
    console.error('[ChessDex] ❌ Failed to fetch archive games:', error);
    throw error;
  }
}

/**
 * Fetch the last N games for a player
 */
export async function fetchChessComRecentGames(
  username: string,
  limit: number = 100
): Promise<ChessComGame[]> {
  try {
    // Get list of all archives
    const archives = await fetchChessComArchives(username);

    if (archives.length === 0) {
      return [];
    }

    // Start from most recent archives and fetch until we have enough games
    const games: ChessComGame[] = [];
    const sortedArchives = [...archives].reverse(); // Most recent first

    for (const archiveUrl of sortedArchives) {
      if (games.length >= limit) {
        break;
      }

      const archiveGames = await fetchChessComArchiveGames(archiveUrl);
      games.push(...archiveGames);
    }

    // Return only the requested number of most recent games
    return games.slice(-limit).reverse();
  } catch (error) {
    console.error('[ChessDex] Failed to fetch recent games:', error);
    throw error;
  }
}

/**
 * Fetch complete player data (profile + stats + recent games)
 */
export async function fetchChessComPlayer(
  username: string,
  includeGames: boolean = true,
  gamesLimit: number = 100
): Promise<ChessComPlayerData> {
  try {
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
  } catch (error) {
    console.error('[ChessDex] Failed to fetch player data:', error);
    throw error;
  }
}
