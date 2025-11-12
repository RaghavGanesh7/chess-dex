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

export interface ChessComPlayerData {
  profile: ChessComProfile;
  stats: ChessComStats;
}

/**
 * Fetch player profile from Chess.com API
 */
export async function fetchChessComProfile(
  username: string
): Promise<ChessComProfile> {
  try {
    const response = await fetch(
      `https://api.chess.com/pub/player/${username}`
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[ChessDex] Failed to fetch player profile:', error);
    throw error;
  }
}

/**
 * Fetch player stats from Chess.com API
 */
export async function fetchChessComStats(
  username: string
): Promise<ChessComStats> {
  try {
    const response = await fetch(
      `https://api.chess.com/pub/player/${username}/stats`
    );
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    return await response.json();
  } catch (error) {
    console.error('[ChessDex] Failed to fetch player stats:', error);
    throw error;
  }
}

/**
 * Fetch complete player data (profile + stats)
 */
export async function fetchChessComPlayer(
  username: string
): Promise<ChessComPlayerData> {
  try {
    const [profile, stats] = await Promise.all([
      fetchChessComProfile(username),
      fetchChessComStats(username),
    ]);
    return { profile, stats };
  } catch (error) {
    console.error('[ChessDex] Failed to fetch player data:', error);
    throw error;
  }
}

