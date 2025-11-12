import axios from 'axios';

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
  avatar: string;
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
export const fetchChessComProfile = async (
  username: string
): Promise<ChessComProfile> => {
  try {
    const response = await axios.get(
      `https://api.chess.com/pub/player/${username}`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch player profile:', error);
    throw new Error('Failed to fetch player profile');
  }
};

/**
 * Fetch player stats from Chess.com API
 */
export const fetchChessComStats = async (
  username: string
): Promise<ChessComStats> => {
  try {
    const response = await axios.get(
      `https://api.chess.com/pub/player/${username}/stats`
    );
    return response.data;
  } catch (error) {
    console.error('Failed to fetch player stats:', error);
    throw new Error('Failed to fetch player stats');
  }
};

/**
 * Fetch complete player data (profile + stats)
 */
export const fetchChessComPlayer = async (
  username: string
): Promise<ChessComPlayerData> => {
  try {
    const [profile, stats] = await Promise.all([
      fetchChessComProfile(username),
      fetchChessComStats(username),
    ]);
    return { profile, stats };
  } catch (error) {
    console.error('Failed to fetch player data:', error);
    throw new Error('Failed to fetch player data');
  }
};
